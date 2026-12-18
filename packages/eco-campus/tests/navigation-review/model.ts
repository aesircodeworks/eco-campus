import { resolveStop } from '../../src/destination/network.js'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { campus } from '../../src/campus.js'
import { requireLevelIdentity, spatialIdentities } from '../../src/core/identities.js'
import { destinationSession } from '../../src/destination/session.js'
import type { NavigationMesh, Transition } from '../../src/navigation/index.js'
import type { Position } from '../../src/spatial/world.js'
import { transition as buildTransition, validateTransition } from './assemble.js'
import {
  check,
  endpoint,
  entity,
  exterior,
  inside,
  insideEndpoint,
  interior,
  outside,
  passages,
  point,
  position,
  rows,
  validateEndpoint,
  type Endpoint,
} from './registry.js'

const xyz = (p: Position) => [p.x, p.y, p.z]
const reverse = (t: Transition) => ({ ...t, from: t.to, to: t.from, entry: t.exit, exit: t.entry })
function orient(link: Transition, yaw: number) {
  const a = link.entry,
    b = link.exit
  const inward = (b.y - a.y) * Math.cos(yaw) - (b.x - a.x) * Math.sin(yaw)
  assert.notEqual(inward, 0)
  return inward > 0 ? link : reverse(link)
}
test('Cross-check both resolvers against one live Tree Building mesh', async (t) => {
  const core = campus({ people: false }, { omit: ['people', 'groves', 'dome', 'pavilions'] })
  t.after(() => core.dispose())
  const mesh = core.navigation.build()
  const createSession = (graph: NavigationMesh) =>
    destinationSession({ ...core, navigation: { ...core.navigation, build: () => graph } })
  const session = createSession(mesh)
  t.after(() => session.dispose())
  const profile = { ...mesh.body, stepFree: false }
  function approach(target: Endpoint, p: Position) {
    validateEndpoint(interior, target)
    check('approach', {
      context: interior,
      endpoint: target,
      profile,
      cellSize: mesh.cellSize,
      position: position(xyz(p)),
    })
    assert(mesh.at(p))
  }

  await t.test(
    'All 167 Targets match geometry and the 70 activities keep their authored Target',
    () => {
      for (const k of Object.keys(rows)) {
        const p = point(k)
        const address = core.spatial.locate(p.target).spatialAddress
        assert(address, k)
        assert.deepEqual(address, entity(p.containingIdentifier).spatialAddress, k)
        assert(address.includes(p.reference.subjectIdentifier), k)
      }
      const ds = mesh.destinations
      assert.equal(ds.length, 70)
      assert.equal(new Set(ds.map((d) => d.spaceIdentifier)).size, 70)
      assert.deepEqual(
        ['L00', 'L01', 'L02', 'L03', 'RF'].map((l) => ds.filter((d) => d.floor === l).length),
        [12, 13, 19, 14, 12],
      )
      assert.deepEqual(
        new Set(ds.map((d) => d.id)),
        new Set(Object.keys(rows).filter((k) => !rows[k].current)),
      )
      for (const d of ds) {
        assert.equal(inside[d.id].kind, 'space')
        assert.deepEqual(inside[d.id].aliases, [d.id, d.spaceIdentifier, d.referenceCode])
        assert.equal(point(d.id).reference.subjectIdentifier, d.spaceIdentifier)
        // Recomputed plan coordinates can differ by a few floating-point bits across
        // runtimes. Elevation, spatial identity and the frozen register stay exact.
        const [x, y, z] = rows[d.id].at
        const offset = Math.hypot(d.target.x - x, d.target.y - y)
        assert(offset <= 1e-12, `${d.id} target moved by ${offset} m in plan`)
        assert.equal(d.target.z, z, d.id)
        assert.equal(core.spatial.locate(d.target).spaceIdentifier, d.spaceIdentifier, d.id)
        assert(d.access, d.id)
        const a = d.access.position
        approach(endpoint(d.id), a)
        assert.equal(mesh.at(a)?.id, d.access.polygon)
        assert.equal(core.spatial.locate(a).spaceIdentifier, d.spaceIdentifier)
        assert.equal(core.spatial.locate(a).levelIdentifier, d.levelIdentifier)
        assert(core.physics.clear(a, mesh.body, true))
      }
    },
  )
  await t.test(
    '34 Transitions · 48 door approaches, 12 distinct vertical approaches, two gate links',
    () => {
      assert.equal(mesh.links.length, 34)
      assert.deepEqual(new Set(mesh.links.map((l) => l.id)), new Set(Object.keys(passages)))
      const doors = new Set<string>(),
        landings = new Map<string, string>(),
        gates: string[] = []
      for (const link of mesh.links) {
        const key = link.id,
          row = passages[key]
        assert.equal(link.kind, row.kind, key)
        const transition = buildTransition(key)
        assert.equal(transition.stepFree, link.stepFree)
        validateTransition(transition)
        check('connection', transition)
        const side = (name: string, p: Position) => {
          approach({ kind: 'side', transitionKey: key, side: name }, p)
          return JSON.stringify(xyz(p))
        }
        if (row.kind === 'door') {
          const portal = core.physics.portals.find((p) => p.id === key)
          assert(portal)
          const door = orient(link, portal.yaw)
          assert.deepEqual(orient(reverse(link), portal.yaw), door)
          assert.equal(inside[key].kind, 'door')
          assert.equal(
            entity(row.level).identifier,
            requireLevelIdentity(portal.floor, 'B01').identifier,
          )
          assert.equal(row.room ? entity(row.room).identifier : undefined, portal.spaceIdentifier)
          doors.add(side('outer', door.entry))
          doors.add(side('inner', door.exit))
          assert('outer' in transition.sides)
          if (row.room) {
            const room = Object.values(rows).find((p) => p.subject === row.room)!
            assert.equal(transition.sides.inner.policy.accessClass, room.policy)
          }
          if (row.gate) {
            assert.equal(row.gate, key)
            assert.equal(validateEndpoint(exterior, endpoint(row.gate)), key)
            assert.equal(
              'gate' in transition && transition.gate?.subjectIdentifier,
              interior.facilityIdentifier,
            )
            assert.notDeepEqual(rows[key].at, xyz(door.entry))
            gates.push(key)
          } else assert(!Object.hasOwn(rows, key))
          assert.throws(() => check('transition', { ...transition, gate: point('B01').reference }))
        } else {
          const { lower, upper } = row
          const from = requireLevelIdentity(lower, 'B01'),
            to = requireLevelIdentity(upper, 'B01')
          assert(from.elevationM < to.elevationM)
          assert.equal(mesh.polygons[link.from].floor, from.legacyKey)
          assert.equal(mesh.polygons[link.to].floor, to.legacyKey)
          const sides = transition.sides
          assert('lower' in sides)
          assert.throws(() => check('transition', { ...transition, gate: point('E01').reference }))
          assert.throws(() => check('transition', { ...transition, stepFree: !link.stepFree }))
          for (const [name, p, level] of [
            ['lower', link.entry, from],
            ['upper', link.exit, to],
          ] as const) {
            const id: string =
              row.kind === 'stairs'
                ? 'stairs:' + level.legacyKey + (name === 'lower' ? ':up' : ':down')
                : 'lift:' + level.legacyKey
            assert.deepEqual(core.entities.get(id)?.position, p)
            assert(!Object.hasOwn(rows, id))
            assert.equal(core.spatial.locate(p).levelIdentifier, level.identifier)
            landings.set(side(name, p), sides[name].policy.accessClass)
          }
          if (link.kind === 'elevator') assert.notEqual(to.legacyKey, 'RF')
        }
      }
      assert.deepEqual(gates.sort(), ['E01', 'E08'])
      assert.equal(doors.size, 48)
      assert.equal(landings.size, 12)
      assert.equal([...landings.values()].filter((c) => c === 'Public').length, 2)
      assert.equal([...landings.values()].filter((c) => c === 'Hosted').length, 10)
      assert.deepEqual(
        ['door', 'stairs', 'elevator'].map(
          (kind) => mesh.links.filter((l) => l.kind === kind).length,
        ),
        [24, 4, 6],
      )
    },
  )
  await t.test('Both resolvers wait for Open while the mesh measures the physical gap', () => {
    const checkGates = (state: string, clear: boolean) => {
      const open = state === 'Open'
      for (const gate of ['E01', 'E08']) {
        assert.equal(core.doors.get(gate)?.state, state)
        assert.equal(
          mesh.available().some((l) => l.id === gate),
          clear,
          gate,
        )
        assert.equal(!!session.travel(gate, gate), open, gate)
        assert.equal(!!session.interior(gate, gate), open, gate)
        const side = { kind: 'side', transitionKey: gate, side: 'inner' } as const
        assert.equal(!!session.interior(side, side), open)
        const ref = resolveStop(gate)!.reference
        assert.equal(!!session.travel(ref, ref), open)
        const approach = gate === 'E01' ? 'A1' : 'home-lane'
        const role = gate === 'E01' ? 'visitor' : 'resident'
        for (const stepFree of [false, true]) {
          assert.equal(!!session.travel(approach, gate, { role, stepFree }), open, gate)
          assert.equal(!!session.travel(gate, approach, { role, stepFree }), open, gate)
          assert.equal(!!session.interior(gate, 'L00', stepFree), open, gate)
          assert.equal(!!session.interior('L00', gate, stepFree), open, gate)
        }
      }
      assert.equal(!!session.interior('E01', 'E08'), open)
    }
    checkGates('Closed', false)
    for (const door of core.doors.values()) door.open()
    core.update(0.05)
    checkGates('Opening', false)
    core.update(0.7)
    checkGates('Opening', true)
    core.update(2)
    checkGates('Open', true)
    assert.equal(mesh.available().length, 34)
    for (const door of core.doors.values()) door.close()
    core.update(0.1)
    checkGates('Closing', true)
    for (const portal of core.physics.portals) {
      assert.equal(session.interior(portal.id, portal.id), null, portal.id)
    }
    assert.equal(session.interior('L00', 'zone-54'), null)
    assert.deepEqual(session.interior('L00', 'L01', true), ['lift:L00:L01'])
    core.update(2)
    checkGates('Closed', false)
    for (const door of core.doors.values()) door.open()
    core.update(2)
    checkGates('Open', true)
  })

  await t.test(
    'Typed routing reaches all 70 activities, all 68 named sides and five Level rules',
    () => {
      const gate = { kind: 'side', transitionKey: 'E01', side: 'outer' } as const
      let count = 0
      for (const link of mesh.links) {
        assert.deepEqual(link.transition, buildTransition(link.id))
        const names =
          link.kind === 'door' ? (['outer', 'inner'] as const) : (['lower', 'upper'] as const)
        for (const side of names) {
          const end = { kind: 'side', transitionKey: link.id, side } as const
          assert.deepEqual(session.interior(end, end), [], link.id)
          assert.ok(session.interior(gate, end), link.id)
          assert.ok(session.interior(end, gate), link.id)
          if (link.kind === 'stairs') assert.equal(session.interior(gate, end, true), null)
          count++
        }
      }
      assert.equal(count, 68)
      const inner = { ...gate, side: 'inner' } as const
      assert.deepEqual(session.interior(gate, inner), ['E01'])
      assert.deepEqual(session.interior(inner, gate), ['E01'])
      assert.deepEqual(session.interior(inner, 'L00'), [])
      for (const d of mesh.destinations) {
        assert.deepEqual(d.reference, point(d.id).reference)
        assert.deepEqual(session.interior(gate, d.reference), session.interior('E01', d.id))
        assert.deepEqual(
          session.interior(d.reference, gate, true),
          session.interior(d.id, 'E01', true),
        )
      }
      for (const key of ['L00', 'L01', 'L02', 'L03', 'RF']) {
        const levelIdentifier = requireLevelIdentity(key, 'B01').identifier.toUpperCase()
        const typed = { kind: 'level', levelIdentifier } as const
        assert.deepEqual(session.interior(gate, typed), session.interior('E01', key))
        assert.deepEqual(session.interior(typed, gate, true), session.interior(key, 'E01', true))
      }
      const entrance = resolveStop('E01')!.reference
      assert.equal(session.interior(entrance, 'L00'), null)
      assert.equal(session.travel('A1', gate), null)
      assert.equal(session.travel('A1', entrance)?.length, session.travel('A1', 'E01')?.length)
    },
  )

  await t.test(
    '249 interior inputs work in both directions and all 24 door keys select the outer side',
    () => {
      const inputs = new Set<string>()
      for (const [key, { aliases }] of Object.entries(inside)) {
        const baseline = session.interior('E01', key)
        assert(baseline, key)
        const back = session.interior(key, 'E01')
        assert(back, key)
        assert.equal(validateEndpoint(interior, insideEndpoint(key)), key)
        for (const input of aliases) {
          inputs.add(input)
          assert.deepEqual(session.interior(input, input), [], input)
          assert.deepEqual(session.interior('E01', input), baseline, input)
          assert.deepEqual(session.interior(input, 'E01'), back, input)
        }
        if (inside[key].kind === 'door') {
          assert.deepEqual(insideEndpoint(key), { kind: 'side', transitionKey: key, side: 'outer' })
          // Isolate the threshold and put a probe on each side. A terrace route from
          // the gallery may legitimately have to cross the door to reach its outer side.
          const portal = core.physics.portals.find((p) => p.id === key)!
          const door = orient(
            mesh.links.find((l) => l.id === key)!,
            portal.yaw,
          )
          const probes = [door.from, door.to].map((polygon, i) => ({
            ...mesh.destinations[i],
            access: { polygon, position: i === 0 ? door.entry : door.exit },
          }))
          for (const link of [door, reverse(door)]) {
            const isolated = createSession({
              ...mesh,
              destinations: probes,
              links: [link],
              available: () => [link],
            })
            try {
              if (!['E01', 'E08'].includes(key))
                assert.deepEqual(isolated.interior(key, probes[0].id), [], key)
              assert.deepEqual(isolated.interior(key, probes[1].id), [key], key)
            } finally {
              isolated.dispose()
            }
          }
        }
      }
      assert.equal(inputs.size, 249)
      const candidates = [
        ...Object.values(spatialIdentities).flatMap((e) => [e.referenceCode, e.identifier]),
        ...Object.keys(outside),
        ...mesh.links.map((l) => l.id),
        ...core.entities.keys(),
      ]
      for (const key of new Set(candidates))
        if (!inputs.has(key)) assert.equal(session.interior(key, key), null, key)
    },
  )
  await t.test('70 activities from each entrance, 58 step-free, Roof by stairs only', () => {
    for (const gate of ['E01', 'E08']) {
      for (const stepFree of [false, true]) {
        const eligible = new Set(mesh.available({ stepFree }).map((l) => l.id))
        let reachable = 0
        for (const d of mesh.destinations) {
          const path = session.interior(gate, d.id, stepFree)
          if (stepFree && d.floor === 'RF') {
            assert.equal(path, null)
            continue
          }
          assert(path, d.id)
          assert.equal(path[0], gate)
          assert(path.every((k) => eligible.has(k)))
          if (d.floor === 'RF') assert(path.includes('stairs:L03:up'))
          reachable++
        }
        assert.equal(reachable, stepFree ? 58 : 70)
        for (const level of ['L00', 'L01', 'L02', 'L03', 'RF']) {
          const path = session.interior(gate, level, stepFree)
          assert.equal(path !== null, !(stepFree && level === 'RF'))
        }
      }
    }
    assert.deepEqual(session.interior('E01', 'E08'), ['E01', 'E08'])
    assert.equal(session.interior('RF', 'RF', true), null)
  })
  await t.test(
    'Level resolution unions eligible regions, independent of link order or direction',
    () => {
      // Separate the stair landing from the lift lobby in a private copy of the graph.
      const gate = mesh.links.find((l) => l.id === 'E01')!
      const lift = mesh.links.find((l) => l.id === 'lift:L00:L01')!
      const flight = mesh.links.find((l) => l.id === 'stairs:L00:up')!
      const polygons = mesh.polygons.slice()
      const isolated = (i: number) => {
        const id = polygons.length
        polygons.push({ ...polygons[i], id, region: 100000 + id })
        return id
      }
      const stairs = { ...flight, from: isolated(flight.from), to: isolated(flight.to) }
      for (const links of [
        [gate, lift, stairs],
        [reverse(gate), reverse(stairs), reverse(lift)],
      ]) {
        const isolatedSession = createSession({ ...mesh, polygons, links, available: () => links })
        try {
          assert.deepEqual(isolatedSession.interior('E01', 'L01'), [gate.id, lift.id])
          assert.deepEqual(isolatedSession.interior('L01', 'E01'), [lift.id, gate.id])
        } finally {
          isolatedSession.dispose()
        }
      }
    },
  )
  await t.test(
    'Rain blocks 24 exterior inputs in both directions and at rest, preserving the P02 through route',
    () => {
      const closed = ['B05', 'E05', 'B05.inside', 'B06', 'E06', 'bowl'].flatMap((k) => outside[k])
      assert.equal(closed.length, 24)
      const open = ['west-exit', 'B04.inside', 'E01'].flatMap((k) => outside[k])
      assert(session.travel('bowl', 'west-exit')?.paths.includes('forum-steps'))
      assert(session.travel('E06', 'bowl', { stepFree: true })?.paths.includes('forum-ramp'))
      for (const wet of [false, true, false]) {
        session.weather(wet)
        for (const key of ['B05', 'B05.inside', 'B06', 'E06', 'bowl', 'west-exit']) {
          const ref = resolveStop(key)!.reference
          assert.equal(!!session.travel('A1', ref), !wet || key === 'west-exit', key)
        }
        for (const key of [...closed, ...open]) {
          for (const [a, b] of [
            ['A1', key],
            [key, 'A1'],
            [key, key],
          ]) {
            const path = session.travel(a, b)
            assert.equal(!!path, !wet || !closed.includes(key), a + ' → ' + b)
            if (wet && path)
              assert(!path.paths.some((s) => s === 'forum-ramp' || s === 'forum-steps'))
          }
        }
        if (wet) {
          for (const k of ['B05', 'B06'])
            assert.equal(session.reserve('review', k, 'visitor'), false)
          assert(session.travel('A1', 'west-exit')?.paths.includes('P02'))
          assert(session.travel('A1', 'E01', { stepFree: true })?.paths.includes('P02'))
        }
      }
    },
  )
})
