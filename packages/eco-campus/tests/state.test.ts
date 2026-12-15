import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '@aesircodeworks/eco-campus'
test('Mid-flight and queued trips resume with matching physical and environmental state', () => {
  const a = createCampus(),
    b = createCampus()
  a.configure({ closed: true, storm: 20 })
  a.advanceEnvironment(1000)
  a.interact('lift:L00', 'call')
  a.update(2)
  a.interact('lift:L03', 'go')
  a.update(0.5)
  a.interact('E01', 'open')
  a.update(0.35)
  a.interact('door:zone-54', 'close')
  a.update(0.2)
  for (const dt of [4, 1, 7]) {
    const snapshot = a.getState()
    b.restoreState(JSON.parse(JSON.stringify(snapshot)))
    assert.deepEqual(b.getState(), snapshot)
    assert.deepEqual(b.physics.dynamicShapes(), a.physics.dynamicShapes())
    assert.equal(b.shaft.car.position.z, a.shaft.car.position.z)
    assert.equal(b.roomDoors[0].panels[0].position.x, a.roomDoors[0].panels[0].position.x)
    a.update(dt)
    b.update(dt)
    assert.deepEqual(a.getState(), b.getState())
  }
  assert.equal(b.elevator.floor, 'L03')
  a.advanceEnvironment(86400)
  b.advanceEnvironment(400)
  b.advanceEnvironment(86000)
  assert.deepEqual(a.getState(), b.getState())
  a.dispose()
  b.dispose()
})
test('Reject corrupt snapshots without partial updates', () => {
  const c = createCampus()
  const before = c.getState()
  for (const change of [
    { schema: 2 },
    { revision: 'bad' },
    { lift: { ...before.lift, target: 4 } },
    { climate: { ...before.climate, battery: NaN } },
  ]) {
    const s = c.getState()
    s.doors.E01.progress = 0.5
    assert.throws(() => c.restoreState(Object.assign(s, change)))
    assert.deepEqual(c.getState(), before)
  }
  c.dispose()
})

test('Fractional host deltas and serialized partial intervals preserve climate ticks', () => {
  const c = createCampus()
  try {
    const start = c.getState()
    c.advanceEnvironment(600)
    const afterTick = c.getState()
    c.restoreState(start)
    for (let i = 0; i < 3000; i++) {
      if (i === 1347) c.restoreState(JSON.parse(JSON.stringify(c.getState())))
      if (i === 2999) assert.deepEqual(c.getState().climate, start.climate)
      c.advanceEnvironment(0.2)
    }
    assert.deepEqual(c.getState(), afterTick)
    c.advanceEnvironment(599.999999)
    assert.deepEqual(c.getState().climate, afterTick.climate)
    c.advanceEnvironment(0.000001)
    const second = c.getState()
    c.restoreState(start)
    c.advanceEnvironment(1200)
    assert.deepEqual(second, c.getState())
    assert.throws(() => c.restoreState({ ...start, timeError: 1 }))
  } finally {
    c.dispose()
  }
})
