import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '@aesircodeworks/eco-campus'
test('Discovery, commands, event isolation and lift guards', () => {
  const c = createCampus(),
    other = createCampus()
  const events: string[] = []
  const off = c.events.on('door:opened', (e) => events.push(e.entityId))
  const [{ entity, actions }] = c.nearby(c.spawns.get('south-entrance')!.position)
  assert.deepEqual(actions, ['open'])
  assert.equal(c.interact(entity.id, 'open'), true)
  assert.equal(c.interact(entity.id, 'open'), false)
  c.update(0.4)
  assert.equal(events.length, 0)
  c.update(1)
  c.update(1)
  assert.deepEqual(events, ['E01'])
  off()
  c.interact('E08', 'open')
  c.update(1)
  assert.deepEqual(events, ['E01'])
  assert.equal(other.doors.get('E01')!.state, 'Closed')
  assert.equal(c.interact('lift:RF', 'call'), false)
  assert.ok(c.interact('lift:L00', 'call'))
  c.update(2)
  assert.ok(!c.interact('lift:L03', 'go'))
  assert.deepEqual(c.actions('lift:L00'), ['board', 'dismiss'])
  assert.ok(c.interact('lift:L00', 'board'))
  c.update(3)
  assert.ok(c.interact('lift:L03', 'go'))
  c.update(12)
  assert.equal(c.elevator.floor, 'L03')
  assert.ok(c.interact('lift:L03', 'leave'))
  c.update(3)
  assert.equal(c.elevator.phase, 'parked')
  assert.throws(() => c.configure({ storm: NaN }))
  c.configure({ storm: 0, lighting: 'off' })
  assert.equal(c.controls().storm, 0)
  assert.equal(other.controls().storm, 60)
  c.dispose()
  other.dispose()
})

test('Guided updates honor manual doors and emit transitions without a later update', () => {
  const c = createCampus(),
    events: string[] = []
  try {
    c.events.on('door:opened', (e) => events.push(e.entityId))
    const away = { x: 0, y: -25, z: 0 }
    c.interact('E01', 'open')
    c.updateDoors(1, 'walk', away)
    c.updateDoors(1, 'campus')
    assert.deepEqual(events, ['E01'])
    assert.equal(c.doors.get('E01')!.state, 'Open')
    c.interact('E01', 'close')
    c.updateDoors(2, 'walk', away)
    assert.equal(c.doors.get('E01')!.state, 'Closed')
    c.updateDoors(1, 'walk', c.entities.get('E01')!.position)
    assert.deepEqual(events, ['E01', 'E01'])
  } finally {
    c.dispose()
  }
})
test('A vacant car can be dismissed and direct lift ticks report their phase and target', () => {
  const c = createCampus(),
    events: string[] = []
  try {
    c.events.on('lift:changed', (e) => events.push([e.phase, e.target].join(':')))
    c.interact('lift:L00', 'call')
    assert.deepEqual(events, ['opening:L00'])
    c.elevator.tick(2)
    assert.deepEqual(c.actions('lift:L02'), [])
    assert.equal(c.interact('lift:L02', 'go'), false)
    assert.ok(c.interact('lift:L00', 'dismiss'))
    c.elevator.tick(2)
    assert.equal(c.elevator.aboard, false)
    assert.ok(c.interact('lift:L02', 'call'))
    assert.equal(events.at(-1), 'travel:L02')
    c.elevator.tick(20)
    assert.equal(events.at(-1), 'open:L02')
  } finally {
    c.dispose()
  }
})
test('Failing subscribers are isolated and identical inputs or disposed models emit nothing', (t) => {
  const c = createCampus(),
    seen: string[] = []
  const report = t.mock.method(console, 'error', () => {})
  const listener = () => seen.push('change')
  for (const name of ['door:opened', 'lift:changed', 'controls:changed'] as const) {
    c.events.on(name, () => {
      throw Error('listener failure')
    })
    c.events.on(name, listener)
  }
  c.configure({})
  c.configure({ lighting: 'auto' })
  assert.throws(() => c.configure({ storm: 101 }))
  assert.equal(seen.length, 0)
  c.configure({ storm: 100 })
  c.interact('E01', 'open')
  c.interact('E08', 'open')
  assert.equal(c.update(1), true)
  assert.ok(c.interact('lift:L00', 'call'))
  assert.equal(report.mock.callCount(), 4)
  assert.equal(seen.length, 4)
  c.dispose()
  c.events.on('controls:changed', listener)
  c.configure({ storm: 0 })
  c.update(2)
  assert.equal(seen.length, 4)
})
