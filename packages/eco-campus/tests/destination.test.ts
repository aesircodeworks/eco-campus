import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '../src/index.js'
import * as d from '../src/destination/index.js'
import { site } from '../src/core/site.js'
import { terrainJourneys } from '../src/terrain/index.js'
const close = (a: number, b: number, tolerance = 0.00001) =>
  assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b)

test('P04 to P10 · all model roots use EC-LOCAL, preserve geometry and release independently', () => {
  const homes = Object.values(d.places).filter((p) => p.id.startsWith('H'))
  assert.equal(homes.length, 17)
  assert.equal(
    homes.reduce((n, p) => n + p.capacity, 0),
    34,
  )
  assert.equal(Object.keys(d.places).length, 41)
  for (const p of Object.values(d.places)) {
    assert.deepEqual(d.localPoint(d.displayPoint(p.center)), p.center)
    if (p.id === 'B01') continue
    const m = d.placeModel(p.id, { wet: true })
    assert.deepEqual(m.root.position.toArray(), p.center)
    assert.ok(m.cost().triangles > 0)
    m.dispose()
  }
  assert.deepEqual(d.places.B07.entry, site.thresholds.E07.xyz)
  const r = d.domeRunoff(60)
  close(r.connected * 30, r.runoff)
  close(r.connected + r.unassigned, r.runoff)
  assert.ok(r.unassigned > 750)
  const cart = d.laneCheck()
  assert.ok(cart.turnMargin > 0)
  close(cart.shoulder, 0.84)
  assert.ok(d.laneCheck(3).shoulder < 0)
})
test('P10 · balance keeps generation, receiver limits, crop demand and outage visible', () => {
  const s = d.balance(),
    f = d.balance({ backup: false, solarFactor: 0.7, yieldFactor: 0.65 })
  close(s.energyError, 0)
  close(f.energyError, 0)
  assert.ok(s.total.import > 80000 && s.total.unassigned > 28000)
  assert.equal(s.people, 46)
  assert.ok(
    f.foodImports > s.foodImports &&
      f.total.criticalGap > s.total.criticalGap &&
      f.total.backup === 0,
  )
  assert.equal(d.balanceCSV(s).split('\n').length, 14)
  assert.throws(() => d.balance({ visitors: 13 }))
})
test('P11 · bidirectional paths, named stops, isolated lanes and weather restrictions', () => {
  for (const [id, p] of d.stops) {
    assert.equal(id, p.id)
    assert.ok(
      d.surfaces.some((s) =>
        [s.a, s.b].some((v) => Math.hypot(...p.at.map((x, i) => x - v[i])) < 0.001),
      ),
      id,
    )
  }
  for (const s of d.surfaces)
    assert.ok(s.length > 0 && s.width > 0 && s.vertices.flat().every(Number.isFinite))
  const trips = [
    ['A1', 'E01', 'visitor', 'visitor'],
    ['spur', 'B1', 'hosted', 'field'],
    ['dispatch', 'cart-lane', 'service', 'freight'],
    ['V1', 'home-lane', 'resident', 'resident'],
  ] as const
  for (const [a, b, role, key] of trips) {
    const r = d.route(a, b, { role })!
    close(r.length, d.route(b, a, { role })!.length)
    close(r.length, terrainJourneys[key].length, 0.05)
    assert.equal(r.indices.length + 1, r.points.length)
  }
  assert.ok(d.route('A1', 'B02.inside'))
  assert.ok(d.route('B03.sample', 'B2', { role: 'service' }))
  assert.ok(d.route('B04.inside', 'B05.inside', { stepFree: true }))
  assert.ok(d.route('H01', 'V2', { role: 'resident' }))
  assert.ok(d.route('cargo', 'F1.inside', { role: 'service' }))
  assert.ok(d.route('E06', 'bowl', { stepFree: true })!.paths.includes('forum-ramp'))
  assert.ok(d.route('bowl', 'west-exit')!.paths.includes('forum-steps'))
  for (const place of ['B1', 'B03.sample', 'H17', 'F1', 'missing'])
    assert.equal(d.route('A1', place), null)
  assert.equal(d.route('dispatch', 'cart-lane', { role: 'service', diameter: 2.7 }), null)
  assert.equal(d.route('dispatch', 'cart-lane', { role: 'service', blocked: ['G02'] }), null)
  assert.equal(d.route('V1', 'home-lane', { role: 'resident', blocked: ['G02'] }), null)
  assert.equal(d.route('home-lane', 'cart-lane', { role: 'resident' }), null)
  assert.equal(d.route('A1', 'E01', { blocked: ['G01'] }), null)
  assert.equal(d.route('A1', 'B1', { role: 'hosted', blocked: ['T2'] }), null)
})
test('P11 · reservations, equipment, transfers, access and atomic restore', () => {
  const core = createCampus({ people: false }, { safetyStudy: true })
  const s = d.destinationSession(core),
    events: string[] = []
  s.on((e) => events.push(e.action))
  assert.equal(s.travel('A1', 'E01'), null)
  core.interact('E01', 'open')
  core.update(2)
  assert.ok(s.travel('E01', 'A1'))
  assert.deepEqual(s.interior('E01', 'L03', true), ['E01', 'lift:L00:L03'])
  assert.deepEqual(s.interior('L03', 'E01', true), ['lift:L00:L03', 'E01'])
  assert.equal(s.interior('E01', 'RF', true), null)
  assert.ok(s.interior('E01', 'RF')!.some((id) => id.startsWith('stairs:')))
  assert.ok(s.transfer('arrive', 'party', 'passenger', 'remote', 12))
  assert.ok(!s.transfer('arrive', 'new', 'passenger', 'remote'))
  assert.ok(s.reserve('party', 'B02', 'visitor', 12))
  assert.ok(!s.reserve('other', 'B02', 'visitor'))
  assert.ok(!s.reserve('party', 'B04', 'visitor', 12))
  assert.ok(!s.reserve('other', 'V2', 'hosted'))
  assert.ok(!s.transfer('depart', 'party', 'passenger', 'remote', 12))
  assert.ok(s.control('F1.irrigation', true, 'service'))
  assert.ok(!s.control('E2.backup', false, 'resident'))
  const saved = s.snapshot()
  assert.ok(s.release('party'))
  assert.ok(s.transfer('depart', 'party', 'passenger', 'remote', 12))
  assert.ok(s.transfer('arrive', 'party', 'passenger', 'remote', 12))
  s.weather(true)
  assert.equal(s.travel('A1', 'bowl'), null)
  assert.ok(s.travel('A1', 'E01'))
  assert.ok(!s.control('D01.vents', true, 'service'))
  const before = s.snapshot()
  assert.throws(() =>
    s.restore({ ...saved, reservations: [...saved.reservations, ...saved.reservations] }),
  )
  assert.throws(() => s.restore({ ...saved, core: { ...saved.core, elapsedSeconds: -1 } }))
  assert.deepEqual(s.snapshot(), before)
  s.restore(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(s.snapshot(), saved)
  assert.equal(events.at(-1), 'restore')
  s.dispose()
  assert.throws(() => s.weather(true))
  core.dispose()
})
test('P11 · passenger and cargo poses align the local door across headings', () => {
  for (const kind of ['cargo', 'passenger'] as const) {
    const r = d.alignDoor(kind, [3, -4, 2], 90)
    close(r.heading, -90)
    const target = d.aircraft[kind].door
    close(r.origin[0] + 4, target[0])
    close(r.origin[1] + 3, target[1])
    close(r.origin[2] + 2, target[2])
  }
  assert.throws(() => d.alignDoor('cargo', [0, 0, NaN], 0))
})
test('P11 · detail switches release instances, preserve graph and remove roots', () => {
  const assembly = d.createDestination()
  for (const invalid of [null, {}, [], [0, 0], Array(3), [NaN, 0, 0], [0, 1, 2, 3]]) {
    const point = invalid as [number, number, number]
    assert.throws(() => assembly.layer.focus(point), RangeError)
    assert.throws(() => assembly.focus(point), RangeError)
    assert.throws(() => d.alignDoor('cargo', point, 0), RangeError)
  }
  for (const radius of [NaN, Infinity, -1])
    assert.throws(() => assembly.layer.focus([0, 0, 0], radius), RangeError)
  const coreCost = assembly.cost()
  const atrium = assembly.core.root.getObjectByName('atrium')!
  assembly.focus([0, 0, 0], 40)
  assert.ok(atrium.visible)
  assembly.focus([0, -94, 0], 50, false)
  assert.ok(!atrium.visible)
  assert.ok(assembly.cost().triangles < coreCost.triangles)
  assembly.session.weather(true)
  assembly.focus([0, 0, 0])
  assembly.session.weather(false)
  assert.equal(assembly.core.entities.get('E01')?.id, 'E01')
  assembly.dispose()
  assert.equal(assembly.root.children.length, 0)
  const s = d.destinationSite()
  assert.ok(s.grades().length > 70)
  s.focus([0, 0, 0], 0)
  const low = s.cost()
  s.focus([0, 0, 0], 600)
  assert.ok(s.cost().triangles > low.triangles)
  s.focus([0, 0, 0], 0)
  assert.deepEqual(s.cost(), low)
  assert.equal(d.route('spur', 'B1', { role: 'hosted' })!.length, 73)
  s.dispose()
  s.dispose()
  assert.throws(() => s.focus())
})

test('rain rejects invalid restores and releases only bookings in closed spaces', (t) => {
  const c = createCampus()
  const s = d.destinationSession(c)
  t.after(() => {
    s.dispose()
    c.dispose()
  })
  assert.ok(s.reserve('inside', 'B04', 'visitor', 3))
  const dry = s.snapshot()
  const released: string[] = []
  s.on(({ action, id }) => {
    if (action === 'release') released.push(id)
  })
  for (const place of ['B05', 'B06']) {
    assert.ok(s.reserve('outside', place, 'visitor', 3))
    const saved = s.snapshot()
    const invalid = structuredClone(saved)
    invalid.wet = true
    invalid.devices['D01.vents'] = false
    invalid.core.doors.E01.progress = 1
    assert.throws(() => s.restore(invalid), RangeError)
    assert.deepEqual(s.snapshot(), saved)
    s.weather(true)
    assert.deepEqual(s.snapshot().reservations, dry.reservations)
    assert.equal(s.reserve('outside', place, 'visitor'), false)
    const wet = s.snapshot()
    s.weather(false)
    s.restore(wet)
    assert.deepEqual(s.snapshot(), wet)
    s.restore(dry)
  }
  assert.deepEqual(released, ['outside', 'outside'])
})

test('a departure must match the arrival site and a new round trip can change site', (t) => {
  const core = createCampus()
  const s = d.destinationSession(core)
  t.after(() => {
    s.dispose()
    core.dispose()
  })
  for (const kind of ['cargo', 'passenger'] as const) {
    assert.ok(s.transfer('arrive', kind, kind, 'base'))
    const before = s.snapshot()
    assert.equal(s.transfer('depart', kind, kind, 'elsewhere'), false)
    assert.deepEqual(s.snapshot(), before)
    assert.ok(s.transfer('depart', kind, kind, 'base'))
    assert.ok(s.transfer('arrive', kind, kind, 'elsewhere'))
    assert.ok(s.transfer('depart', kind, kind, 'elsewhere'))
  }
})

test('change listeners can query updated routes but cannot mutate the session', (t) => {
  const c = createCampus({ people: false }, { safetyStudy: true })
  const s = d.destinationSession(c)
  t.after(() => {
    s.dispose()
    c.dispose()
  })
  c.interact('E01', 'open')
  c.update(2)
  const reads: unknown[] = []
  s.on(({ action }) => {
    const wet = s.snapshot().wet
    const outdoors = s.travel('A1', 'bowl')
    const indoors = s.interior('E01', 'L03', true)
    assert.throws(() => s.weather(false), /reentrant/)
    reads.push([action, wet, !!outdoors, indoors])
  })
  s.weather(true)
  s.weather(false)
  assert.deepEqual(reads, [
    ['control', true, false, ['E01', 'lift:L00:L03']],
    ['weather', true, false, ['E01', 'lift:L00:L03']],
    ['weather', false, true, ['E01', 'lift:L00:L03']],
  ])
  s.dispose()
  assert.throws(() => s.travel('A1', 'E01'))
  assert.throws(() => s.interior('E01', 'L03'))
})

test('restoring a moving gate keeps both routes blocked until that gate fully opens', (t) => {
  const core = createCampus({ people: false })
  const session = d.destinationSession(core)
  t.after(() => {
    session.dispose()
    core.dispose()
  })
  core.interact('E08', 'open')
  core.update(1)
  core.interact('E01', 'open')
  core.update(0.75)
  const opening = session.snapshot()
  core.update(1)
  assert.ok(session.travel('A1', 'B01'))
  assert.deepEqual(session.interior('E01', 'L00'), ['E01'])
  core.interact('E01', 'close')
  core.update(0.1)
  const closing = session.snapshot()
  for (const saved of [opening, closing]) {
    session.restore(saved)
    const portal = core.physics.portals.find((p) => p.id === 'E01')!
    assert.ok(core.physics.clear(portal.center))
    assert.equal(session.travel('A1', 'B01'), null)
    assert.equal(session.travel('E01', 'A1'), null)
    assert.equal(session.interior('E01', 'L00'), null)
    assert.equal(session.interior('L00', 'E01'), null)
    assert.ok(session.travel('home-lane', 'E08', { role: 'resident' }))
    assert.deepEqual(session.interior('E08', 'L00'), ['E08'])
    if (saved === closing) core.interact('E01', 'open')
    core.update(1)
    assert.ok(session.travel('A1', 'B01'))
    assert.deepEqual(session.interior('E01', 'L00'), ['E01'])
  }
})

test('interior searches every landing in both directions and uses the approach side of a reversed gate', (t) => {
  const c = createCampus({ people: false }, { safetyStudy: true })
  const s = d.destinationSession(c)
  t.after(() => {
    s.dispose()
    c.dispose()
  })
  c.interact('E01', 'open')
  c.update(2)
  c.interact('E08', 'open')
  c.update(2)
  const mesh = c.navigation.build()
  const gate = mesh.links.find((l) => l.id === 'E01')!
  const lift = mesh.links.find((l) => l.id === 'lift:L00:L01')!
  const reverse = { ...gate, entry: gate.exit, exit: gate.entry, from: gate.to, to: gate.from }
  // Two disconnected stair landings on the same levels as the lift.
  const isolated = (index: number) => {
    const id = mesh.polygons.length
    mesh.polygons.push({ ...mesh.polygons[index], id, region: 100000 + id })
    return id
  }
  const stair = {
    ...lift,
    kind: 'stairs' as const,
    id: 'isolated',
    from: isolated(lift.from),
    to: isolated(lift.to),
    stepFree: false,
  }
  const north = mesh.links.find((l) => l.id === 'E08')!
  let links = [gate, lift, stair]
  mesh.available = () => links
  c.navigation.build = () => mesh
  for (const door of [gate, reverse]) {
    for (const ordering of [
      [lift, stair],
      [stair, lift],
    ]) {
      links = [door, ...ordering]
      assert.deepEqual(s.interior('E01', 'L01'), [gate.id, lift.id])
      assert.deepEqual(s.interior('L01', 'E01'), [lift.id, gate.id])
    }
  }
  // North and south share an exterior region. Each named entrance
  // must still route through its own door.
  links = [gate, north, lift]
  assert.deepEqual(s.interior('E08', 'L01'), [north.id, lift.id])
  assert.deepEqual(s.interior('L01', 'E08'), [lift.id, north.id])
  assert.deepEqual(s.interior('E01', 'E08'), [gate.id, north.id])
  links = [gate, stair]
  assert.equal(s.interior('E01', 'L01'), null)
})

test('rain closes outdoor bookings and every route endpoint without closing P02', (t) => {
  const core = createCampus()
  const s = d.destinationSession(core)
  t.after(() => {
    s.dispose()
    core.dispose()
  })
  core.interact('E01', 'open')
  core.update(2)
  const stops = ['B05', 'E05', 'B05.inside', 'B06', 'E06', 'bowl']
  const eventIds: string[] = []
  s.on((e) => {
    if (e.action === 'control') eventIds.push(e.id)
  })
  for (const stop of stops) assert.ok(s.travel('A1', stop), stop)
  s.weather(true)
  s.weather(true)
  assert.deepEqual(eventIds, ['D01.vents'])
  for (const stop of stops) {
    assert.equal(s.travel('A1', stop), null, stop)
    assert.equal(s.travel(stop, 'A1'), null, stop)
    assert.equal(s.travel(stop, stop), null, stop)
  }
  for (const id of ['B05', 'B06']) assert.equal(s.reserve('guest', id, 'visitor'), false)
  const walk = s.travel('A1', 'E01', { stepFree: true })
  assert.ok(walk?.paths.includes('P02'))
  assert.ok(s.travel('E01', 'A1')?.paths.includes('P02'))
  assert.ok(s.travel('A1', 'B04.inside'))
  const rain = s.snapshot()
  s.weather(false)
  assert.ok(s.travel('A1', 'B06'))
  assert.ok(s.reserve('guest', 'B06', 'visitor'))
  s.restore(rain)
  assert.equal(s.travel('A1', 'B06'), null)
  assert.equal(s.travel('A1', 'B04', { blocked: ['P02'] }), null)
})
test('Shared stops, places and strips cannot invalidate routing or change access', () => {
  const expected = d.route('A1', 'E01')
  assert.ok(expected)
  const stop = d.stops.get('A1')!
  const strip = d.surfaces[expected.indices[0]]
  assert.equal(Reflect.set(stop.at, '1', 0), false)
  assert.equal(Reflect.set(stop, 'access', 'Private'), false)
  assert.equal(Reflect.set(d.places.A1.entry, '0', 123), false)
  assert.equal(Reflect.set(d.places.A1, 'capacity', 0), false)
  assert.equal(Reflect.set(strip, 'width', 0), false)
  assert.equal(Reflect.set(strip.a, '0', 1), false)
  assert.equal(Reflect.set(strip.vertices[0], '1', 2), false)
  assert.equal(Reflect.deleteProperty(d.surfaces, '0'), false)
  for (const method of ['set', 'delete', 'clear']) assert.ok(!(method in d.stops))
  assert.throws(() => Map.prototype.clear.call(d.stops), TypeError)
  const ids: string[] = []
  d.stops.forEach((value, id, map) => {
    assert.equal(map, d.stops)
    assert.equal(value, map.get(id))
    ids.push(id)
  })
  assert.deepEqual(ids, [...d.stops.keys()])
  assert.equal(ids.length, d.stops.size)
  assert.deepEqual(d.route('A1', 'E01'), expected)
})

test('route output is detached from the shared network and zero hops have no minimum width', () => {
  const route = d.route('A1', 'B06')!
  const expected = structuredClone(route)
  for (const p of route.points) p[0] += 100
  assert.deepEqual(d.route('A1', 'B06'), expected)
  for (const id of ['B06', 'E06']) {
    const at = d.route('B06', id)!
    assert.equal(at.length, 0)
    assert.equal(at.width, null)
    assert.equal(at.points.length, 1)
  }
})

test('site detail restores only the objects it hid, including the original forum', (t) => {
  const core = createCampus()
  t.after(() => core.dispose())
  const forum = core.root.getObjectByName('B06')!
  for (const visible of [true, false]) {
    forum.visible = visible
    for (const distant of [true, false, true]) {
      d.syncDestination(core, distant)
      assert.equal(forum.visible, false)
    }
    d.restoreDetail(core)
    d.restoreDetail(core)
    assert.equal(forum.visible, visible)
  }
})

test('admissions reject malformed identifiers, counts and simultaneous cargo loads', (t) => {
  const core = createCampus()
  const s = d.destinationSession(core)
  t.after(() => {
    s.dispose()
    core.dispose()
  })
  const start = s.snapshot()
  for (const count of [0, -1, 1.5, NaN]) {
    assert.equal(s.reserve('x', 'B02', 'visitor', count), false)
    assert.equal(s.transfer('arrive', 'x', 'passenger', 'home', count), false)
  }
  for (const id of ['__proto__', '', 'x'.repeat(161), ' guest']) {
    assert.equal(s.reserve(id, 'B02', 'visitor'), false)
    assert.equal(s.transfer('arrive', id, 'cargo', 'home'), false)
    assert.equal(s.transfer('arrive', 'x', 'cargo', id), false)
  }
  assert.deepEqual(s.snapshot(), start)
  assert.equal(s.transfer('arrive', 'one', 'cargo', 'base', 2), false)
  assert.ok(s.transfer('arrive', 'one', 'cargo', 'base'))
  assert.equal(s.transfer('arrive', 'two', 'cargo', 'base'), false)
  assert.ok(s.transfer('depart', 'one', 'cargo', 'base'))
  assert.ok(s.transfer('arrive', 'two', 'cargo', 'base'))
})

test('restore exposes coherent state, rejects malformed data and rolls back failed core validation', (t) => {
  const core = createCampus()
  const s = d.destinationSession(core)
  t.after(() => {
    s.dispose()
    core.dispose()
  })
  const initial = s.snapshot()
  s.weather(true)
  assert.ok(s.transfer('arrive', 'person', 'passenger', 'airport'))
  assert.ok(s.reserve('person', 'B04', 'visitor'))
  const saved = s.snapshot()
  s.restore(initial)
  for (const bad of [
    { ...saved, schema: 'bad' },
    { ...saved, devices: {} },
    { ...saved, devices: { ...saved.devices, 'D01.vents': true } },
    { ...saved, devices: { ...saved.devices, 'E2.backup': 1 } },
    { ...saved, devices: { ...saved.devices, unknown: false } },
    { ...saved, reservations: [{ ...saved.reservations[0], extra: 1 }] },
    { ...saved, transfers: [{ ...saved.transfers[0], extra: 1 }] },
    { ...saved, extra: () => false },
  ]) {
    assert.throws(() => s.restore(bad as d.Snapshot), RangeError)
    assert.deepEqual(s.snapshot(), initial)
  }
  assert.throws(() => s.restore({ ...saved, core: {} as d.Snapshot['core'] }))
  assert.deepEqual(s.snapshot(), initial)
  const restore = core.restoreState.bind(core)
  t.mock.method(core, 'restoreState', (state: d.Snapshot['core']) => {
    restore(state)
    assert.deepEqual(s.snapshot(), saved)
    assert.throws(() => s.release('person'), /reentrant/)
    assert.throws(() => s.restore(initial), /reentrant/)
  })
  s.restore(saved)
  assert.ok(s.release('person'))
})

test('a throwing listener does not prevent delivery or unsubscribe', (t) => {
  const c = createCampus()
  const s = d.destinationSession(c)
  t.after(() => {
    s.dispose()
    c.dispose()
  })
  const errors = t.mock.method(console, 'error', () => {})
  const seen: string[] = []
  const off = s.on(() => {
    throw Error('listener')
  })
  const stop = s.on((e) => seen.push(e.action))
  s.weather(false)
  off()
  s.weather(false)
  stop()
  s.weather(false)
  assert.equal(errors.mock.callCount(), 1)
  assert.deepEqual(seen, ['weather', 'weather'])
})
