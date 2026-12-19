import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  Matrix4,
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  InstancedMesh,
} from 'three'
import {
  requireFacilityIdentity,
  spatialIdentities,
  resolveSpatialIdentity,
  spaceIdentities,
} from '../src/core/identities.js'
import {
  exteriorContext,
  exteriorRecords,
  interiorContext,
  interiorGraph,
  resolveNavigationEndpoint,
} from '../src/navigation/register.js'
import {
  viewDistanceToleranceM,
  defaultStart,
  bearing,
  cameraProjection,
  cuttingPlane,
  displayOffset,
  explodedLevels,
  isometricInclinationDeg,
  type Environment,
  type View,
  type Walkthrough,
} from '../src/view/index.js'
import { viewSchemas, viewSchemaSet } from '../src/view/schemas.js'
import { campus } from '../src/campus.js'
import { domePlan } from '../src/architecture/buildings/B07/index.js'
import { site } from '../src/core/site.js'
import { destinationSession } from '../src/destination/session.js'
import { components, crosses, evidence } from './view-review/geometry.js'
import { placeModel } from '../src/destination/model.js'
import { probeForum } from './view-review/forum.js'
import { scan, tolerancesM } from './view-review/model.js'
import { validator, checks } from './view-review/validator.js'

const fixture = JSON.parse(
  readFileSync(new URL('./view-review/revision-3.json', import.meta.url), 'utf8'),
) as {
  views: View[]
  visibility: View['visibility']
}
const [reception, plan, exploded, dome] = fixture.views
const id = (code: string) => resolveSpatialIdentity(code)!.identifier
const tree = exploded.entityIdentifier
const origin = { frame: 'EC-LOCAL', unit: 'm', x: 0, y: 0, z: 0 } as const
const perspective = {
  kind: 'perspective',
  viewpoint: origin,
  focus: { ...origin, y: 1 },
  verticalFieldOfViewDeg: 65,
} as const
const section = { kind: 'section', normalAzimuthDeg: 90, point: origin } as const
const surface = { kind: 'plan', form: 'surface', upAzimuthDeg: 0 } as const
const elevation = { kind: 'elevationDrawing', observerAzimuthDeg: 180 } as const
const iso = {
  kind: 'axonometric',
  observerAzimuthDeg: 135,
  observerInclinationDeg: isometricInclinationDeg,
} as const
const motion = dome.representation as Walkthrough
const inner = interiorContext
const atSide = (transitionKey: string, side: string) => ({ kind: 'side', transitionKey, side })
const check = (input: unknown, env?: Environment) => validator.validate(input, env)
const point = (subjectIdentifier: string) =>
  ({ kind: 'point', reference: { role: 'activity', subjectIdentifier } }) as const
const room = point(reception.entityIdentifier)
// Isolate the four validation stages. The D15 cases below use real mesh evidence.
const available: Environment = {
  geometry: () => ({
    nonempty: true,
    footprint: true,
    silhouette: () => true,
    crosses: () => true,
    openings: true,
    removableShell: true,
  }),
  supports: () => true,
  movement: () => ({ available: true }),
}
function walk(entityIdentifier: string, start: unknown, navigationContext: unknown = inner) {
  return {
    entityIdentifier,
    representation: { kind: 'walkthrough', navigationContext, start, movementMethod: 'free' },
  }
}

test('Representation and View v1 · frozen URNs, schema bytes and D15 distance', () => {
  const expected = JSON.parse(
    readFileSync(new URL('./view-review/v1-digests.json', import.meta.url), 'utf8'),
  )
  assert.deepEqual(viewSchemas.map((s) => s.$id).sort(), Object.keys(expected).sort())
  for (const schema of viewSchemas) {
    const urn = schema.$id
    assert.match(urn, /^urn:aesircodeworks:eco-campus:[a-z-]+:1$/)
    const name = urn.split(':').at(-2)
    const raw = readFileSync(
      new URL('../assets/view/' + name + '.schema.json', import.meta.url),
      'utf8',
    ).replaceAll('\r\n', '\n')
    assert.equal(createHash('sha256').update(raw).digest('hex'), expected[urn], urn)
  }
  assert.equal(viewDistanceToleranceM, 1e-6)
  for (const representation of [section, plan.representation]) {
    const result = check(
      { ...plan, representation },
      { ...available, geometry: () => ({ nonempty: true, crosses: (_, tol) => tol === 1e-6 }) },
    )
    assert.equal(result.status, 'valid')
  }
})

test('RV-01–06, 24, 30 · five frozen v1 schemas, seven Kinds, real Revision 3 values and serialization', () => {
  assert.equal(viewSchemas.length, 5)
  assert.equal(new Set(viewSchemaSet.map((s) => s.$id)).size, 23)
  for (const s of viewSchemaSet) assert(Object.isFrozen(s))
  const values = [
    ...fixture.views,
    ...[perspective, surface, elevation, section].map((representation) => ({
      ...plan,
      representation,
    })),
    { ...plan, visibility: fixture.visibility },
  ]
  const kinds = new Set<string>()
  for (const value of values) {
    const rep = value.representation
    kinds.add(rep.kind)
    assert(validator.validateRepresentation(rep), rep.kind)
    const result = check(value)
    assert.equal(result.status, 'unverified', result.reason)
    assert.equal(result.stage, 'geometry')
    assert.deepEqual(JSON.parse(JSON.stringify(result.view)), value)
    assert.equal(
      cameraProjection(rep.kind),
      ['perspective', 'walkthrough'].includes(rep.kind) ? 'perspective' : 'orthographic',
    )
  }
  assert.equal(kinds.size, 7)
  assert.equal(plan.entityIdentifier, id('ECO-LVL-000003'))
  assert.equal(dome.entityIdentifier, requireFacilityIdentity('B07').identifier)
  assert.deepEqual(
    check(JSON.parse(JSON.stringify(dome).replace(/[0-9a-f-]{36}/g, (m) => m.toUpperCase()))).view,
    dome,
  )
  assert.equal(
    check({ ...plan, entityIdentifier: '00000000-0000-7000-8000-000000000000' }).stage,
    'register',
  )
})

const invalid: [string, unknown][] = [
  ['missing subject', { representation: iso }],
  ['missing Representation', { entityIdentifier: tree }],
  ['rank code in place of UUID', { ...plan, entityIdentifier: 'ECO-LVL-000003' }],
  ['legacy key', { ...plan, entityIdentifier: 'B01' }],
  ['unsupported visual style', { ...plan, visualStyle: 'photoreal' }],
  ['derived field', { ...plan, cameraProjection: 'orthographic' }],
  ['unresolved preset', { ...plan, preset: 'SE' }],
  ['unknown Framing', { ...plan, framing: { mode: 'orbit' } }],
  ...[
    'inside',
    'interior',
    'orbit',
    'isometric',
    'elevation',
    'assembly',
    'walk',
    'cutaway',
    'services',
  ].map((kind): [string, unknown] => ['legacy ' + kind, { ...plan, representation: { kind } }]),
  ...[
    { ...iso, observerAzimuthDeg: 360 },
    { ...iso, observerAzimuthDeg: -1 },
    { ...iso, observerInclinationDeg: 90 },
    { ...iso, observerInclinationDeg: 0 },
    { ...iso, observerInclinationDeg: NaN },
    { ...iso, observerInclinationDeg: Infinity },
    { ...iso, observerAzimuthDeg: '45' },
    { ...perspective, verticalFieldOfViewDeg: 0 },
    { ...perspective, verticalFieldOfViewDeg: 180 },
    { ...perspective, focus: { ...origin, unit: 'cm' } },
    { ...perspective, viewpoint: { ...origin, frame: 'WGS84' } },
    { ...section, side: 'near' },
    { ...section, normalAzimuthDeg: 360 },
    { ...elevation, focus: origin },
    { ...surface, cutElevationM: 0 },
    { ...surface, form: 'cut' },
    { ...surface, form: 'horizontal' },
    { ...surface, upAzimuthDeg: -1 },
    { ...exploded.representation, separationM: 0 },
    { ...exploded.representation, separationM: -1 },
    { ...motion, navigationContext: { graph: 'exterior' } },
    { ...motion, navigationContext: { graph: 'interior' } },
    { ...motion, start: 'B07.inside' },
    { ...motion, initialHeadingDeg: 360 },
    { ...motion, initialPitchDeg: 91 },
    { ...motion, movementMethod: 'fly' },
    { ...motion, start: undefined },
    { ...motion, start: { kind: 'side', transitionKey: 'E01', side: 'south' } },
    ...[
      'actor',
      'actorRole',
      'profile',
      'movementProfile',
      'mesh',
      'approach',
      'context',
      'route',
      'grant',
      'weather',
      'cameraProjection',
    ].map((key) => ({ ...motion, [key]: {} })),
  ].map((representation, i): [string, unknown] => [
    'invalid parameters ' + i + ' ' + representation.kind,
    { ...plan, representation },
  ]),
  ...[
    { scope: 'context' },
    { scope: 'viewSubject', ancestorIdentifier: tree },
    { scope: 'ancestor' },
    { scope: 'viewSubject', treatments: ['cutaway'] },
    { scope: 'viewSubject', treatments: ['assembly'] },
    { scope: 'viewSubject', treatments: ['lookThroughOpenings'] },
    { scope: 'ancestor', ancestorIdentifier: tree, treatments: ['lookThroughOpenings'] },
    { scope: 'viewSubject', treatments: ['isolateLevel', 'isolateLevel'] },
    { scope: 'viewSubject', annotations: ['labels', 'labels'] },
    { scope: 'viewSubject', hiddenGroups: ['trees', 'trees'] },
    { scope: 'viewSubject', hiddenGroups: ['labels'] },
  ].map((visibility, i): [string, unknown] => ['visibility ' + i, { ...plan, visibility }]),
]
for (const [label, input] of invalid)
  test('Closed schema rejects ' + label, () => {
    assert.equal(checks.view(input), false)
    assert.equal(check(input).stage, 'schema')
  })

test('RV-07, 15, 16 · all ranks, exactly two multilevel candidates and no physical movement', () => {
  const candidates: string[] = []
  for (const e of Object.values(spatialIdentities)) {
    const subject = { entityIdentifier: e.identifier }
    for (const r of [iso, perspective, surface, section, elevation, plan.representation])
      assert.equal(check({ ...subject, representation: r }).stage, 'geometry', e.referenceCode)
    const result = check({ ...exploded, ...subject })
    if (result.stage === 'geometry') candidates.push(e.referenceCode)
    else assert.equal(result.status, 'invalid')
  }
  assert.deepEqual(candidates.sort(), ['ECO-FAC-000001', 'ECO-FAC-000006'])
  assert.equal(check(exploded, available).status, 'unverified')
  assert.equal(
    check(exploded, { geometry: () => ({ nonempty: true, separableLevels: [] }) }).status,
    'invalid',
  )
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((i) => displayOffset(i, 8)),
    [0, 8, 16, 24, 32],
  )
  assert.throws(() => displayOffset(-1, 8))
  const forum = id('ECO-FAC-000006')
  assert.deepEqual(explodedLevels(forum, 8), [
    { identifier: id('ECO-LVL-000011'), elevationM: -1.5, displayOffsetM: 0 },
    { identifier: id('ECO-LVL-000010'), elevationM: 0, displayOffsetM: 8 },
  ])
  assert.deepEqual(
    explodedLevels(tree, 8).map((l) => l.elevationM + l.displayOffsetM),
    [0, 13, 26, 39, 52],
  )
  assert.throws(() => explodedLevels(dome.entityIdentifier, 8))
  assert.equal(
    check({ ...exploded, representation: { ...exploded.representation, separationM: 1e308 } })
      .status,
    'invalid',
  )
  assert.equal(
    check({ ...exploded, visibility: { scope: 'viewSubject', treatments: ['isolateLevel'] } })
      .status,
    'invalid',
  )
})
test('RV-08–11, 31–32 · absolute Z, direction, datum and normal reversal', () => {
  assert.deepEqual(cuttingPlane(plan.representation), { normal: [0, 0, 1], offset: 11.2 })
  assert.equal(cuttingPlane(surface), undefined)
  assert.deepEqual([0, 90, 180, 270].map(bearing), [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ])
  assert(!validator.validateRepresentation({ ...perspective, focus: origin }))
  assert.equal(
    check({ ...plan, representation: { ...perspective, focus: origin } }).status,
    'invalid',
  )
  const p = { ...origin, x: 3, y: 12 }
  for (const angle of [0, 45, 90, 111]) {
    const a = cuttingPlane({ ...section, point: p, normalAzimuthDeg: angle })!
    const b = cuttingPlane({ ...section, point: p, normalAzimuthDeg: angle + 180 })!
    const signed = ({ normal: [x, y], offset }: typeof a) => x * 19 + y * 23 - offset
    assert(signed(a) * signed(b) < 0)
    assert(Math.abs(signed(a) + signed(b)) < 1e-12)
  }
})
test('RV-12, 21, 25–26 · typed presets, UUID case, resolved values and application defaults', () => {
  const preset = { name: 'Isometric SE', parameters: iso }
  assert(validator.validatePreset(preset))
  assert(
    !validator.validatePreset({ ...preset, parameters: { ...iso, observerInclinationDeg: 35 } }),
  )
  assert(!validator.validatePreset({ ...preset, parameters: { ...iso, observerAzimuthDeg: 45 } }))
  assert(!validator.validatePreset({ ...preset, parameters: { kind: 'axonometric' } }))
  for (const [i, compass] of ['NE', 'SE', 'SW', 'NW'].entries()) {
    const v = {
      name: 'Isometric ' + compass,
      parameters: { ...iso, observerAzimuthDeg: 45 + 90 * i },
    }
    assert(validator.validatePreset(v))
    assert(!validator.validatePreset({ ...v, entityIdentifier: tree }))
  }
  assert(
    !validator.validatePreset({
      ...preset,
      parameters: { ...iso, observerInclinationDeg: 35.26438968 },
    }),
  )
  assert(validator.validatePreset({ name: 'South', parameters: elevation }))
  assert(
    !validator.validatePreset({
      name: 'South',
      parameters: { ...elevation, observerAzimuthDeg: 0 },
    }),
  )
  assert(
    !validator.validatePreset({ name: 'North-up', parameters: { ...surface, upAzimuthDeg: 90 } }),
  )
  const treePreset = {
    name: 'Tree Building Exploded',
    entityIdentifier: tree,
    parameters: exploded.representation,
  }
  assert(validator.validatePreset(treePreset))
  assert(!validator.validatePreset({ ...treePreset, entityIdentifier: dome.entityIdentifier }))
  assert(
    !validator.validatePreset({
      ...treePreset,
      parameters: { ...treePreset.parameters, separationM: 2 },
    }),
  )
  const domeSeat = {
    name: 'Dome Seat',
    entityIdentifier: dome.entityIdentifier,
    parameters: perspective,
  }
  assert.equal(
    validator.applyPreset({ ...reception, representation: perspective }, domeSeat).status,
    'invalid',
  )
  // Convert the isolated stations in apps/architectural-viewer/src/dome/viewer.tsx
  // to EC-LOCAL. Focus is one metre along the station's viewing ray.
  const { x: cx, y: cy, base_z } = site.allocations.B07
  const a = domePlan.yaw,
    c = Math.cos(a),
    s = Math.sin(a)
  const position = (x: number, y: number, z: number) => ({
    ...origin,
    x: cx + c * x - s * y,
    y: cy + s * x + c * y,
    z: base_z + z,
  })
  const halfPitch = domePlan.seatPitch / 2
  for (const [name, x, y, z, yaw, pitch] of [
    ['Dome Entry', 0, -8.85, 1.62, 0, 0.14],
    [
      'Dome Seat',
      domePlan.seatRadius * Math.cos(halfPitch),
      domePlan.seatRadius * Math.sin(halfPitch),
      1.24,
      -Math.PI / 2,
      0.34,
    ],
    ['Dome Path', -5.98, 0, 1.62, -Math.PI / 2, 0.03],
  ] as const) {
    const focus = position(
      x + Math.sin(yaw) * Math.cos(pitch),
      y + Math.cos(yaw) * Math.cos(pitch),
      z + Math.sin(pitch),
    )
    const parameters = {
      ...perspective,
      viewpoint: position(x, y, z),
      focus,
      verticalFieldOfViewDeg: 76,
    }
    const station = { ...domeSeat, name, parameters }
    assert(validator.validatePreset(station))
    assert(!validator.validatePreset({ name, parameters }))
    assert(!validator.validatePreset({ ...station, entityIdentifier: tree }))
    assert(!validator.validatePreset({ ...station, parameters: iso }))
    const applied = validator.applyPreset(
      { ...dome, representation: perspective },
      station,
      available,
    )
    assert.equal(applied.status, 'valid')
    assert.deepEqual(applied.view?.representation, parameters)
  }
  assert.equal(validator.applyPreset(plan, preset).status, 'invalid')
  const resolved = validator.applyPreset(reception, preset, available)
  assert.equal(resolved.status, 'valid')
  assert.deepEqual(resolved.view?.representation, iso)
  const up = { name: 'North-up', parameters: { kind: 'plan', upAzimuthDeg: 0 } }
  assert.deepEqual(validator.applyPreset(plan, up).view, plan)
  const item = { application: 'viewer', view: plan }
  assert.deepEqual(
    validator
      .validateDefaults(
        [
          item,
          { ...item, view: { ...plan, entityIdentifier: plan.entityIdentifier.toUpperCase() } },
          { ...item, application: 'other' },
          { ...item, view: { ...exploded, entityIdentifier: plan.entityIdentifier } },
        ],
        available,
      )
      .map((r) => r.status),
    ['valid', 'invalid', 'valid', 'invalid'],
  )
})
test('RV-31 · changing Plan Form clears only inherited cut parameters', () => {
  const preset = { name: 'Surface', parameters: { kind: 'plan', form: 'surface' } }
  const original = structuredClone(plan)
  const base = { ...plan, representation: { ...plan.representation, upAzimuthDeg: 90 } }
  const changed = validator.applyPreset(base, preset, available)
  assert.equal(changed.status, 'valid')
  assert.deepEqual(changed.view?.representation, { ...surface, upAzimuthDeg: 90 })
  assert.deepEqual(
    validator.applyPreset(base, { ...preset, parameters: surface }, available).view?.representation,
    surface,
  )
  assert.equal(
    validator.applyPreset(
      base,
      { ...preset, parameters: { ...surface, cutElevationM: 0 } },
      available,
    ).status,
    'invalid',
  )
  const cut = { name: 'Cut', parameters: { kind: 'plan', form: 'cut' } }
  assert.equal(validator.applyPreset(changed.view, cut, available).status, 'invalid')
  assert.equal(
    validator.applyPreset(
      changed.view,
      { ...cut, parameters: { ...cut.parameters, cutElevationM: 11.2 } },
      available,
    ).status,
    'valid',
  )
  assert.equal('cutElevationM' in base.representation, true)
  assert.deepEqual(plan, original)
})
test('RV-05 · Level evidence uses the canonical UUID comparison', () => {
  const ids = explodedLevels(tree, 8).map((l) => l.identifier.toUpperCase())
  const result = check(exploded, {
    ...available,
    geometry: () => ({ nonempty: true, separableLevels: ids }),
  })
  assert.equal(result.status, 'valid')
  assert.equal(ids[0], id('ECO-LVL-000001').toUpperCase())
})
test('RV-17 · 205 exact defaults, 204 Entities, 167 points and 68 sides, no fallback', () => {
  const seen = new Set<string>()
  let count = 0,
    points = 0,
    sides = 0
  for (const graph of [exteriorRecords, interiorGraph]) {
    for (const d of graph.defaults) {
      assert.deepEqual(defaultStart(d.entityIdentifier.toUpperCase(), d.context), d.endpoint)
      assert.equal(check(walk(d.entityIdentifier, d.endpoint, d.context)).stage, 'geometry')
      seen.add(d.entityIdentifier)
      count++
    }
    for (const p of graph.points) {
      assert.equal(
        check(
          walk(
            p.reference.subjectIdentifier,
            { kind: 'point', reference: p.reference },
            graph.context,
          ),
        ).stage,
        'geometry',
      )
      points++
    }
  }
  for (const link of interiorGraph.connections) {
    for (const [side, s] of Object.entries(link.sides)) {
      if (!s) throw Error('Missing side')
      const address = spatialIdentities[s.levelIdentifier].spatialAddress
      for (const ancestor of address)
        assert.equal(check(walk(ancestor, atSide(link.key, side))).stage, 'geometry')
      sides++
    }
  }
  assert.deepEqual([count, seen.size, points, sides], [205, 204, 167, 68])
  const root = id('ECO-SIT-000001')
  assert.equal(defaultStart(root, exteriorContext), undefined)
  assert.equal(defaultStart('B01', exteriorContext), undefined)
  assert.equal(defaultStart(id('ECO-SPC-000013'), inner), undefined)
  for (const v of [
    walk(tree, point(reception.entityIdentifier), exteriorContext),
    walk(tree, atSide('e01', 'inner')),
    walk(plan.entityIdentifier, atSide('E01', 'inner')),
    walk(dome.entityIdentifier, room),
    walk(tree, motion.start, exteriorContext),
    walk(tree, { kind: 'level', levelIdentifier: dome.entityIdentifier }),
  ])
    assert.equal(check(v).status, 'invalid')
  assert.equal(
    check(
      walk(
        id('ECO-LVL-000012'),
        resolveNavigationEndpoint(exteriorContext, 'B07'),
        exteriorContext,
      ),
    ).stage,
    'geometry',
  )
})
test('RV-18, 22, 29 · distinguish runtime delivery, access, missing evidence and Approach ancestry', () => {
  assert.equal(check(dome, { geometry: available.geometry }).status, 'unverified')
  assert.equal(check(dome, { ...available, supports: () => false }).status, 'unsupported')
  assert.equal(
    check(dome, { ...available, movement: () => ({ available: false }) }).status,
    'unavailable',
  )
  assert.equal(check(dome, available).status, 'valid')
  const atrium = id('ECO-SPC-000013'),
    part = id('ECO-SUB-000001')
  assert.equal(spaceIdentities[atrium].spans.length, 5)
  const w = walk(atrium, atSide('stairs:L03:up', 'upper'))
  assert.equal(check(w, available).status, 'unverified')
  const at = (approachEntityIdentifier: string) => ({
    ...available,
    movement: () => ({ available: true, approachEntityIdentifier }),
  })
  assert.equal(check(w, at(reception.entityIdentifier)).status, 'unavailable')
  assert.equal(check(walk(atrium, atSide('E01', 'inner')), at(part)).status, 'valid')
  assert.equal(check(walk(part, atSide('E01', 'inner')), at(atrium)).status, 'unavailable')
  assert.equal(
    check(walk(reception.entityIdentifier, atSide('stairs:L03:up', 'upper'))).status,
    'invalid',
  )
})
test('RV-18 · live Navigation v1 weather and gate decisions stay outside stored Views', () => {
  const model = campus(
    { people: false },
    { safetyStudy: true, omit: ['people', 'groves', 'pavilions', 'dome'] },
  )
  const session = destinationSession(model)
  try {
    const runtime: Environment = {
      ...available,
      movement: (w) => ({ available: !!session.travel('A1', w.start) }),
    }
    const forum = id('ECO-FAC-000006')
    const trip = walk(forum, defaultStart(forum, exteriorContext), exteriorContext)
    const stored = JSON.stringify(trip)
    assert.equal(check(trip, runtime).status, 'valid')
    session.weather(true)
    assert.equal(check(trip, runtime).status, 'unavailable')
    session.weather(false)
    assert.equal(check(trip, runtime).status, 'valid')
    assert.equal(JSON.stringify(trip), stored)
    const gate = walk(tree, resolveNavigationEndpoint(exteriorContext, 'E01'), exteriorContext)
    model.doors.get('E01')!.open()
    model.update(0.2)
    assert.equal(check(gate, runtime).status, 'unavailable')
    model.update(2)
    assert.equal(check(gate, runtime).status, 'valid')
    assert.equal(
      check(walk(tree, resolveNavigationEndpoint(exteriorContext, 'E08'), exteriorContext), runtime)
        .status,
      'unavailable',
    )
  } finally {
    session.dispose()
    model.dispose()
  }
})
test('RV-19–20, 27–28, 34 · ancestor scope, openings, shell and missing geometry', () => {
  assert.equal(check({ ...plan, visibility: fixture.visibility }, available).status, 'valid')
  for (const ancestorIdentifier of [plan.entityIdentifier, dome.entityIdentifier])
    assert.equal(
      check({ ...plan, visibility: { ...fixture.visibility, ancestorIdentifier } }).status,
      'invalid',
    )
  assert.equal(
    check({ ...plan, visibility: fixture.visibility, entityIdentifier: id('ECO-LVL-000001') })
      .status,
    'invalid',
  )
  const shell = { ...plan, visibility: { scope: 'viewSubject', treatments: ['openShell'] } }
  assert.equal(
    check(shell, { geometry: () => ({ nonempty: true, removableShell: false }) }).status,
    'invalid',
  )
  assert.equal(check(shell, { geometry: () => ({ nonempty: true }) }).status, 'unverified')
  assert.equal(
    check(
      { ...plan, visibility: fixture.visibility },
      { geometry: () => ({ nonempty: true, openings: false }) },
    ).status,
    'invalid',
  )
})

test('D15 · tangency, edge-on silhouette, disconnected meshes, shared edges and instances', () => {
  const matrix = new Matrix4()
  const triangle = (points: number[]) =>
    new Mesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)))
  const wall = components(triangle([0, 0, 0, 0, 0, 2, 0, 2, 0]), matrix)
  const w = evidence(wall, 1e-6)
  assert.equal(w.footprint, false)
  const env: Environment = { geometry: () => w, supports: () => true }
  assert.equal(check({ ...plan, representation: elevation }, env).status, 'invalid')
  assert.equal(
    check({ ...plan, representation: { ...elevation, observerAzimuthDeg: 90 } }, env).status,
    'valid',
  )
  assert.equal(check({ ...plan, representation: section }, env).status, 'invalid')
  assert.equal(
    check(
      { ...plan, representation: { ...section, normalAzimuthDeg: 0, point: { ...origin, y: 1 } } },
      env,
    ).status,
    'valid',
  )
  assert.equal(w.silhouette!(0), false)
  assert.equal(w.silhouette!(90), true)
  assert.equal(w.crosses!(cuttingPlane(section)!, viewDistanceToleranceM), false)
  assert.equal(w.crosses!({ normal: [0, 0, 1], offset: 2 }, viewDistanceToleranceM), false)
  const split = components(
    triangle([-1, 0, -1, -1, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 1]),
    matrix,
  )
  const z = { normal: [0, 0, 1] as const, offset: 0 }
  assert(crosses(split, z, 1e-6))
  const touching = components(
    triangle([-1, 0, -1, 0, 0, 0, 0, 1, -1, 0, 0, 0, 1, 0, 1, 1, 1, 1]),
    matrix,
  )
  assert.equal(crosses(touching, z, 1e-6), false)
  const box = new InstancedMesh(new BoxGeometry(1, 1, 1), undefined, 2)
  box.setMatrixAt(0, new Matrix4().makeTranslation(-1, 0, 0))
  box.setMatrixAt(1, new Matrix4().makeTranslation(1, 0, 0))
  const boxes = components(box, matrix)
  assert.equal(boxes.length, 2)
  assert(!crosses(boxes, cuttingPlane(section)!, 1e-6))
  assert(crosses(boxes, cuttingPlane({ ...section, normalAzimuthDeg: 45 })!, 1e-6) === false)
  const plane = { ...z, offset: 0.5 - 1e-6 }
  assert(!crosses(boxes, plane, 1e-6))
  assert(crosses(boxes, plane, 1e-7))
  assert.throws(() => crosses(boxes, plane, -1))
  assert.equal(evidence([], 1e-6).nonempty, undefined)
  box.dispose()
  box.geometry.dispose()
})

test('D15 · Forum displacement is reversible with or without loose seating', () => {
  for (const detail of [true, false]) {
    const model = placeModel('B06', { detail, wet: !detail, roof: false })
    try {
      const report = probeForum(model.root, 3.25)
      assert.deepEqual(
        report.levels.map((l) => [l.elevationM, l.displayZ]),
        [
          [-1.5, -1.5],
          [0, 3.25],
        ],
      )
      assert(report.fixedMeshes > 0)
      const stage = model.root.getObjectByName('Forum stage')!
      assert.equal(stage.matrixWorld.elements[14], -1.5)
      const forum = { ...exploded, entityIdentifier: id('ECO-FAC-000006') }
      const result = check(forum, {
        ...available,
        geometry: () => ({
          nonempty: true,
          separableLevels: report.levels.map((l) => l.identifier),
        }),
      })
      assert.equal(result.status, 'valid')
      // A Stage under the Ground Level would move with the wrong plate.
      const upper = model.root.children.find(
        (n) => n.userData.levelIdentifier === id('ECO-LVL-000010'),
      )!
      upper.add(stage)
      assert.throws(() => probeForum(model.root), /wrong Level/)
    } finally {
      model.dispose()
    }
  }
})

test('RV-13–16, 33–34 · D15 real model, six ranks, tolerance sweep and grazing controls', () => {
  const { rows, summary: s } = scan()
  assert.deepEqual(tolerancesM, [1e-7, 1e-6, 1e-5])
  assert.deepEqual(
    s.byRank.map((row) => row.total),
    [1, 8, 41, 46, 202, 90],
  )
  assert.equal(new Set(rows.map((r) => r.identifier)).size, 388)
  assert.equal(s.measured + s.unverified.length, 388)
  assert.deepEqual(
    s.byRank.map((row) => row.measured),
    [1, 8, 41, 46, 202, 90],
  )
  assert.deepEqual(s.unverified, [])
  assert.deepEqual(s.contactOnly, [0, 0, 0])
  // Pin the original 161 affected Reference Codes, independently of current tags.
  const previous = {
    LVL: [
      [6, 7],
      [9, 9],
      [13, 15],
      [17, 17],
      [20, 38],
    ],
    SPC: [
      [14, 15],
      [81, 84],
      [86, 86],
      [88, 88],
      [92, 97],
      [99, 99],
      [106, 192],
    ],
    SUB: [
      [40, 47],
      [50, 63],
      [67, 76],
      [83, 83],
    ],
  }
  const confirmed = new Set<string>()
  for (const [rank, ranges] of Object.entries(previous)) {
    for (const [start, end] of ranges)
      for (let i = start; i <= end; i++) {
        const code = 'ECO-' + rank + '-' + String(i).padStart(6, '0')
        const row = rows.find((r) => r.code === code)
        assert(row?.assignmentSampled && row.status === 'measured' && row.components > 0, code)
        confirmed.add(code)
      }
  }
  assert.equal(confirmed.size, 161)
  assert.equal(s.associations.slabs, 27)
  assert.equal(s.associations.treads, 112)
  assert.equal(s.associations.shaftWalls, 24)
  assert.equal(s.associations.tiers, 296)
  assert.equal(s.associations.bedStrips, 144)
  assert.equal(s.associations.chairs, 12)
  assert.equal(s.associations.path, 48)
  assert.deepEqual(
    s.forum?.levels.map((l) => [l.elevationM, l.displayZ]),
    [
      [-1.5, -1.5],
      [0, 8],
    ],
  )
  assert.deepEqual(s.changedStandard, [])
  assert.deepEqual(s.changedInteriors, [])
  assert.deepEqual(s.multilevel, [
    ['ECO-FAC-000001', 'verified'],
    ['ECO-FAC-000006', 'verified'],
  ])
  assert.deepEqual(s.standardCuts, [263, 263, 263])
  assert.deepEqual(s.standardSections, [383, 383, 383])
  assert.deepEqual(s.through, [760, 760, 760])
  assert(s.byRank.every((r) => r.footprint === r.measured))
  assert.deepEqual(
    s.byRank.map((r) => r.silhouettes),
    [1, 8, 41, 46, 186, 90].map((n) => [n, n, n, n]),
  )
  const through = s.through[1]
  assert(through > 0)
  assert.deepEqual(
    s.grazing.map((g) => g.passes),
    [
      [0, 0, 0],
      [0, 0, 0],
      [through, 0, 0],
      [through, through, 0],
      [through, through, through],
    ],
  )
  const l2 = rows.find((row) => row.identifier === plan.entityIdentifier)
  assert(l2?.status === 'measured')
  assert.equal(l2.cutZ, 11.2)
  assert(l2.cut[1])
  for (const row of rows) {
    const view = { entityIdentifier: row.identifier, representation: surface }
    const result = check(view, {
      ...available,
      geometry: () =>
        row.status === 'measured' ? { nonempty: true, footprint: row.footprint } : {},
    })
    assert.equal(
      result.status,
      row.status === 'unverified' ? 'unverified' : row.footprint ? 'valid' : 'invalid',
    )
  }
})
