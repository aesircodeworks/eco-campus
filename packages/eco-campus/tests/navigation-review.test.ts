import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  spatialIdentities,
  levelIdentities,
  spaceIdentities,
  facilityIdentities,
  requireLevelIdentity,
} from '../src/core/identities.js'
import { allowed, roles } from '../src/destination/places.js'
import { resolveStop, route, stops, surfaces } from '../src/destination/network.js'
import {
  check,
  endpoint,
  entity,
  envelope,
  exterior,
  index,
  indexPoints,
  inside,
  insideEndpoint,
  interior,
  outside,
  point,
  policy,
  position,
  rows,
  signature,
  spatialValidator,
  validateEndpoint,
  validators,
} from './navigation-review/registry.js'
import { bindings, register, transition, validateTransition } from './navigation-review/assemble.js'
import './navigation-review/replay.js'
import './navigation-review/model.js'
import './navigation-review/migration.js'

const keys = Object.keys(rows)
const all = Object.values(spatialIdentities)
const count = (xs: string[]) =>
  Object.fromEntries([...new Set(xs)].map((k) => [k, xs.filter((x) => x === k).length]))
const records = () => keys.map((k) => [k, point(k)] as [string, ReturnType<typeof point>])
test('All 17 frozen schemas compile locally against the unchanged spatial baseline', () => {
  assert.equal(validators.size, 17)
  const hashes: Record<string, string> = {
    facilities: '2ded527f6756398ff2bd17ffc7fe7199e318dfa24cd6d2790505090b6367c065',
    levels: '043481e58db011a15119a62d0e5ccf33882f398e0d5f0c8a1f4ac08b4a16d50b',
    'site-zones': 'c0c75a8ec085ff1f7d7eeefd94057fe96cbd513d924153d46dabf8a6660f17d2',
    spaces: '720cf3e5888629aca2ddb3dc98cba1ad8322549a3ff3b989e3a65a3e425b17fb',
    'spatial-identity.schema': 'b6069cc1a144ff38c82c5c2dd9a2eba193d2dad77d636018808969d003664d6d',
    subspaces: 'f4ef92235e8005bdd96966f309710936123ef048901be6ff20ddde3ba7eccde6',
  }
  for (const [name, expected] of Object.entries(hashes)) {
    const bytes = readFileSync(
      new URL('../assets/identity/' + name + '.json', import.meta.url),
      'utf8',
    )
    assert.equal(
      createHash('sha256').update(bytes.replace(/\r\n/g, '\n')).digest('hex'),
      expected,
      name,
    )
  }
  assert.equal(all.length, 388)
  for (const e of all) {
    assert.equal(e.identifier, e.identifier.toLowerCase())
    assert.equal(e.spatialAddress.at(-1), e.identifier)
    assert(spatialValidator(e), e.referenceCode)
  }
})
test('167 references round-trip in both UUID cases · 97 exterior, 70 interior, seven codes', () => {
  assert.equal(index.size, 167)
  assert.deepEqual(count(keys.map((k) => rows[k].role)), {
    entry: 40,
    gate: 11,
    activity: 108,
    transfer: 3,
    waypoint: 5,
  })
  assert.deepEqual(
    Object.fromEntries(keys.filter((k) => rows[k].code).map((k) => [k, rows[k].code])),
    {
      E01: 'south',
      E08: 'north',
      G01: 'south',
      G02: 'north-pedestrian',
      'G02.cart': 'north-cart',
      'home-lane': 'north-pedestrian',
      'cart-lane': 'north-cart',
    },
  )
  assert.deepEqual(new Set(keys.filter((k) => rows[k].current)), new Set(stops.keys()))
  assert.equal(new Set([...stops.values()].map((s) => JSON.stringify(s.at))).size, 89)
  assert.equal(new Set(keys.map((k) => rows[k].subject)).size, 155)
  for (const [k, p] of records()) {
    assert.equal(p.reference.subjectIdentifier, p.reference.subjectIdentifier.toLowerCase())
    for (const id of [p.reference.subjectIdentifier, p.reference.subjectIdentifier.toUpperCase()]) {
      const value = { ...p.reference, subjectIdentifier: id }
      check('navigation-reference', envelope(value))
      assert.equal(index.get(signature(value)), k)
      assert.equal(validateEndpoint(p.context, { kind: 'point', reference: value }), k)
    }
    const s = stops.get(k)
    if (!s) continue
    assert.deepEqual(p.target, position(s.at), k)
    assert.equal(p.policy.accessClass, s.access)
    assert.deepEqual(s.reference, p.reference, k)
    assert.equal(s.kind, p.reference.role, k)
    assert.equal(
      rows[k].current,
      k === 'A2' ? 'entry' : s.kind === 'waypoint' ? 'activity' : s.kind,
      k,
    )
    const address = entity(p.containingIdentifier).spatialAddress
    for (const id of [
      s.siteIdentifier,
      s.zoneIdentifier,
      s.facilityIdentifier,
      s.levelIdentifier,
      s.spaceIdentifier,
      s.subspaceIdentifier,
    ])
      if (id) assert(address.includes(id), k)
  }
  assert.deepEqual(point('B07').target, point('E07').target)
  assert.notDeepEqual(endpoint('B07'), endpoint('E07'))
})

test('All scoped defaults and aliases · 432 exterior, 249 interior, 205 defaults across 204 Entities', () => {
  const out = bindings(exterior),
    within = bindings(interior)
  assert.deepEqual(new Set(Object.keys(outside)), new Set(stops.keys()))
  for (const [key, aliases] of Object.entries(outside)) {
    assert(aliases.includes(key))
    const target = endpoint(key)
    for (const input of aliases) {
      assert.deepEqual(out.aliases.get(input), target)
      assert.equal(resolveStop(input)?.id, key, input)
      if (spatialIdentities[input]) assert.deepEqual(out.defaults.get(input), target)
    }
  }
  for (const [key, { kind, aliases }] of Object.entries(inside)) {
    const target = insideEndpoint(key)
    assert(aliases.includes(key))
    for (const input of aliases) assert.deepEqual(within.aliases.get(input), target)
    if (kind !== 'door') {
      const item = entity(aliases[1])
      assert.deepEqual(aliases, [key, item.identifier, item.referenceCode])
      assert.deepEqual(within.defaults.get(item.identifier), target)
    } else assert.deepEqual(aliases, [key])
  }
  assert.equal(out.aliases.size, 432)
  assert.equal(within.aliases.size, 249)
  assert.equal(out.defaults.size, 130)
  assert.equal(within.defaults.size, 75)
  assert.equal(new Set([...out.defaults.keys(), ...within.defaults.keys()]).size, 204)
  assert.equal(new Set([...out.aliases.keys(), ...within.aliases.keys()]).size, 676)
  assert.deepEqual(
    count([...out.defaults.keys()].map((k) => entity(k).referenceCode.slice(4, 7))),
    { FAC: 41, LVL: 42, SPC: 43, SUB: 4 },
  )
  const ground = requireLevelIdentity('L00', 'B01')
  assert.deepEqual(
    new Set([...out.aliases.keys()].filter((k) => within.aliases.has(k))),
    new Set(['E01', 'E08', 'L00', ground.identifier, ground.referenceCode]),
  )
  assert.deepEqual(out.aliases.get('L00'), endpoint('B01'))
  assert.deepEqual(within.aliases.get('L00'), { kind: 'level', levelIdentifier: ground.identifier })
  for (const level of Object.values(levelIdentities)) {
    if (!level.legacyKey) continue
    assert.equal(resolveStop(level.legacyKey)?.id, level.legacyKey === 'L00' ? 'B01' : undefined)
    assert.deepEqual(within.aliases.get(level.legacyKey), within.defaults.get(level.identifier))
  }
  assert.deepEqual(out.defaults.get(entity('ECO-LVL-000015').identifier), endpoint('A2'))
  assert.deepEqual(out.defaults.get(entity('ECO-FAC-000010').identifier), endpoint('A2'))
  assert.equal(point('A2').reference.role, 'transfer')
  for (const e of all) {
    for (const input of [e.identifier, e.referenceCode]) {
      assert.deepEqual(out.aliases.get(input), out.defaults.get(e.identifier))
      assert.deepEqual(within.aliases.get(input), within.defaults.get(e.identifier))
      const hit = resolveStop(input)
      assert.deepEqual(out.aliases.get(input), hit ? endpoint(hit.id) : undefined, input)
    }
  }
  const composites = { identifier: 0, referenceCode: 0 }
  for (const f of Object.values(facilityIdentities)) {
    for (const suffix of ['.inside', '.sample', '.cart']) {
      for (const field of ['identifier', 'referenceCode'] as const) {
        const input = f[field] + suffix,
          stop = stops.get(f.legacyKey + suffix)
        assert.equal(resolveStop(input)?.id, stop?.id, input)
        assert.deepEqual(out.aliases.get(input), stop ? endpoint(stop.id) : undefined)
        if (stop) composites[field]++
      }
    }
  }
  assert.deepEqual(composites, { identifier: 37, referenceCode: 37 })
  assert.deepEqual(out.aliases.get('ECO-FAC-000003.sample'), endpoint('B03.sample'))
  for (const input of [
    'B06.inside',
    'B05.inside.fake',
    'B03.SAMPLE',
    'B1.sample',
    'G02.cart.inside',
    'A2.inside',
  ]) {
    assert(!out.aliases.has(input))
    assert.equal(resolveStop(input), undefined)
  }
  for (const space of Object.values(spaceIdentities)) {
    if (space.legacyKey)
      assert.equal(resolveStop(space.legacyKey)?.id, resolveStop(space.identifier)?.id)
  }
  assert.throws(
    () => out.assign(ground.identifier.toUpperCase(), endpoint('B01')),
    /Duplicate default/,
  )
  assert.throws(() => out.bind('E08', endpoint('E08')), /Duplicate Legacy/)
  assert.throws(() => within.bind('B01', endpoint('B01')), /Wrong graph/)
})

test('Navigation v1 rejections · closed shapes, references, code scope, containment and side identity', () => {
  const p = point('E08')
  const ref = p.reference
  for (const bad of [
    { ...envelope(ref), version: '0.1.0-draft.2' },
    { ...envelope(ref), type: 'navigationPoint' },
    { ...envelope(ref), namespace: 'other' },
    envelope({ ...ref, subjectIdentifier: 'ECO-FAC-000001' }),
    envelope({ ...ref, role: 'inside' }),
    envelope({ ...ref, role: 'interior' }),
    envelope({ ...ref, code: 'G02.cart' }),
    envelope({ ...ref, code: 'north--cart' }),
    { ...envelope(ref), value: { ...ref, target: p.target } },
  ])
    assert.throws(() => check('navigation-reference', bad))
  for (const unbound of [
    { ...ref, code: undefined },
    { ...ref, code: 'wrong' },
    { ...ref, subjectIdentifier: '00000000-0000-7000-8000-000000000000' },
    { ...point('zone-0').reference, code: 'secondary' },
    { ...point('A2').reference, role: 'entry' },
    { subjectIdentifier: entity('ECO-LVL-000002').identifier, role: 'waypoint', code: 'stairs-up' },
  ]) {
    const value = JSON.parse(JSON.stringify(unbound))
    check('navigation-reference', envelope(value))
    assert.throws(
      () => validateEndpoint(exterior, { kind: 'point', reference: value }),
      /Unregistered/,
    )
  }
  const duplicate = {
    ...p,
    reference: { ...ref, subjectIdentifier: ref.subjectIdentifier.toUpperCase() },
  }
  assert.throws(() => indexPoints([...records(), ['duplicate', duplicate]]), /Duplicate reference/)
  assert.throws(() => indexPoints([['gate', p]]), /Discriminator/)
  assert.throws(
    () => indexPoints([['wrong-rank', { ...p, reference: { ...ref, role: 'activity' } }]]),
    /Invalid Subject rank/,
  )
  assert.throws(
    () =>
      indexPoints([
        ['wrong-site', { ...p, containingIdentifier: point('B07').containingIdentifier }],
      ]),
    /Outside Subject/,
  )
  const lane = point('cart-lane')
  // A changed containing Space within the Zone must not change the explicit Subject.
  const moved = { ...lane, target: p.target, containingIdentifier: p.containingIdentifier }
  const revised = indexPoints(
    records().map(([key, row]) => [key, key === 'cart-lane' ? moved : row]),
  )
  assert.equal(revised.get(signature(lane.reference)), 'cart-lane')
  assert.throws(
    () => validateEndpoint(interior, { kind: 'side', transitionKey: 'E08', side: 'upper' }),
    /Wrong side/,
  )
  assert.throws(
    () => validateEndpoint(interior, { kind: 'side', transitionKey: 'D99', side: 'inner' }),
    /Unknown Transition/,
  )
  assert.throws(() =>
    validateEndpoint(interior, {
      kind: 'level',
      levelIdentifier: entity('ECO-LVL-000015').identifier,
    }),
  )
  assert.throws(() =>
    check('endpoint', {
      kind: 'level',
      levelIdentifier: entity('ECO-LVL-000001').identifier,
      region: 1,
    }),
  )
  assert.throws(() => check('physical-position', { ...p.target, x: Infinity }))
  assert.throws(() => check('physical-position', { ...p.target, unit: 'cm' }))
  assert.throws(() => check('movement-profile', { radius: 0, height: 1.8, stepFree: false }))
  assert.throws(() => check('navigation-context', { graph: 'interior' }))
  assert.throws(() => check('navigation-point', { ...p, approach: p.target }))
})

test('Exterior connections and four Actor Roles · E08 Public with restricted approaches', () => {
  for (const [i, s] of surfaces.entries()) {
    check('connection', {
      context: exterior,
      key: String(i),
      kind: 'path',
      path: s.id,
      a: position(s.a),
      b: position(s.b),
      width: s.width,
      stepFree: !s.stairs,
      policy: policy(s.access),
    })
  }
  assert.equal(point('E08').policy.accessClass, 'Public')
  const approaches = surfaces.filter((s) =>
    [s.a, s.b].some((at) => at.every((n, i) => n === rows.E08.at[i])),
  )
  assert.deepEqual(new Set(approaches.map((s) => s.access)), new Set(['Resident', 'Service']))
  assert.deepEqual(
    roles.map(
      (role) => [...stops.keys()].filter((k) => k !== 'E08' && route(k, 'E08', { role })).length,
    ),
    [0, 0, 71, 24],
  )
  for (const [key, s] of stops)
    for (const role of roles) {
      assert.equal(allowed(role, s.access), point(key).policy.allowedRoles.includes(role))
      assert.equal(!!route(key, key, { role }), allowed(role, s.access))
    }
  const profile = { radius: 0.32, height: 1.8, stepFree: false }
  for (const [a, b, role] of [
    ['E08', 'E08', 'visitor'],
    ['A1', 'west-exit', 'visitor'],
    ['home-lane', 'E08', 'resident'],
  ] as const) {
    const path = route(a, b, { role })
    assert(path)
    const request = {
      context: exterior,
      origin: endpoint(a),
      end: endpoint(b),
      actor: { id: 'review', role },
      profile,
    }
    const result = { request, connections: path.indices.map(String) }
    check('route-evaluation', {
      authorized: true,
      available: true,
      traversable: true,
      route: result,
    })
    if (a === b) {
      assert.deepEqual(result.connections, [])
      assert.equal(path.length, 0)
    }
    assert.equal(path.indices.length, path.points.length - 1)
    path.indices.forEach((i, j) => {
      const s = surfaces[i]
      assert(allowed(role, s.access))
      assert(s.width >= 2 * profile.radius + 0.24 - 1e-6)
      const forward = s.a.every((n, k) => n === path.points[j][k])
      assert.deepEqual(forward ? s.a : s.b, path.points[j])
      assert.deepEqual(forward ? s.b : s.a, path.points[j + 1])
    })
    check('route-evaluation', { authorized: true, available: false, traversable: true, request })
    assert.throws(() =>
      check('route-evaluation', {
        authorized: false,
        available: true,
        traversable: true,
        route: result,
      }),
    )
    assert.throws(() => check('route-request', { ...request, origin: 'E08' }))
  }
})

test('Proposed interior access · separate Private and Resident, require actor and resource match', () => {
  const proposals = keys.filter((k) => !rows[k].current)
  assert.deepEqual(count(proposals.map((k) => rows[k].policy)), {
    Public: 10,
    Hosted: 45,
    Private: 7,
    Service: 8,
  })
  for (const k of proposals) {
    const number = Number(rows[k].subject.slice(-3))
    const expected =
      number <= 10
        ? 'Public'
        : [11, 12, 30, 31, 50, 51, 65, 66].includes(number)
          ? 'Service'
          : [54, 55, 56, 58, 60, 61, 62].includes(number)
            ? 'Private'
            : 'Hosted'
    assert.equal(rows[k].policy, expected, k)
  }
  assert.throws(() =>
    check('access-policy', { ...policy('Private'), requiresIndividualGrant: false }),
  )
  assert.throws(() =>
    check('access-policy', {
      ...policy('Hosted'),
      allowedRoles: ['resident', 'resident', 'service'],
    }),
  )
  assert.throws(() =>
    check('access-policy', { ...policy('Public'), allowedRoles: ['resident', 'service'] }),
  )
  const [room, other] = proposals.filter((k) => rows[k].policy === 'Private')
  const grant = { context: interior, actorId: 'one', resource: endpoint(room) }
  check('individual-grant', grant)
  assert.throws(() => check('individual-grant', { ...grant, actorId: '' }))
  const permitted = (
    k: string,
    role: (typeof roles)[number],
    actorId: string,
    grants: (typeof grant)[],
  ) => {
    const p = point(k)
    return (
      p.policy.allowedRoles.includes(role) &&
      (!p.policy.requiresIndividualGrant ||
        grants.some(
          (g) =>
            g.actorId === actorId &&
            g.context.graph === p.context.graph &&
            g.context.facilityIdentifier === p.context.facilityIdentifier &&
            signature(g.resource.reference) === signature(p.reference),
        ))
    )
  }
  assert(permitted('home-lane', 'resident', 'one', []))
  assert(!permitted(room, 'resident', 'one', []))
  assert(permitted(room, 'resident', 'one', [structuredClone(grant)]))
  assert(!permitted(room, 'resident', 'two', [grant]))
  assert(!permitted(other, 'resident', 'one', [grant]))
  assert(!permitted(room, 'service', 'one', [grant]))
})

test('The consolidated document contains both graphs and only in-scope rows', () => {
  const doc = register()
  const [out, within] = doc.value.graphs
  assert.equal(out.points.length, 97)
  assert.equal(within.points.length, 70)
  assert.equal(out.connections.length, surfaces.length)
  assert.equal(within.connections.length, 34)
  for (const graph of doc.value.graphs) {
    for (const row of [
      ...graph.points,
      ...graph.connections,
      ...graph.compatibility,
      ...graph.defaults,
    ])
      assert.deepEqual(row.context, graph.context)
    assert.equal(new Set(graph.connections.map((c) => c.key)).size, graph.connections.length)
  }
  assert.throws(() => check('navigation-register', { ...doc, version: 'draft' }))
})
test('Transition replacements for the historical bogus stair and Roof lift codes', () => {
  const flight = transition('stairs:L01:up')
  const lift = transition('lift:L00:L03')
  const roof = transition('stairs:L03:up')
  const car = lift.sides,
    flightEnd = roof.sides
  assert('lower' in car && 'upper' in flightEnd)
  assert.throws(
    () => validateTransition({ ...flight, key: 'stairs:L01:bogus' }),
    /Unknown Transition/,
  )
  assert.throws(
    () => validateEndpoint(interior, { kind: 'side', transitionKey: 'lift:L03:RF', side: 'upper' }),
    /Unknown Transition/,
  )
  assert.throws(
    () => validateTransition({ ...lift, sides: { lower: car.lower, upper: flightEnd.upper } }),
    /Roof requires stairs/,
  )
  assert.throws(
    () => validateTransition({ ...lift, sides: { lower: car.upper, upper: car.lower } }),
    /Reversed Levels/,
  )
  const gate = transition('E01')
  const sides = gate.sides
  assert('outer' in sides)
  assert.throws(
    () => validateTransition({ ...gate, gate: point('E07').reference }),
    /Wrong gate Facility/,
  )
  assert.throws(() => validateTransition({ ...gate, gate: point('E08').reference }), /disagrees/)
  assert.throws(
    () => validateTransition({ ...gate, sides: { outer: sides.outer, inner: car.upper } }),
    /Door crosses Levels/,
  )
})
