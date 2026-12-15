import { test } from 'node:test'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import assert from 'node:assert/strict'
import { createCampus, type CampusState } from '@aesircodeworks/eco-campus'
test('Mid-flight and queued trips resume with matching physical and environmental state', () => {
  const a = createCampus(),
    b = createCampus()
  a.configure({ closed: true, storm: 20 })
  a.advanceEnvironment(1000)
  a.interact('lift:L00', 'call')
  a.update(2)
  // The lower-level API can queue a destination while boarding.
  assert.ok(a.elevator.go('L03'))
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
    { climate: { ...before.climate, legacy: 'x' } },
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

test('Restore is silent and preserves manual holds but drops stale sensor dwell', () => {
  const c = createCampus()
  try {
    const before = c.getState()
    c.interact('lift:L00', 'call')
    c.interact('E01', 'open')
    const held = c.getState()
    let events = 0
    c.events.on('lift:changed', () => events++)
    c.restoreState(before)
    c.restoreState(held)
    assert.equal(events, 0)
    c.updateDoors(2, 'walk', { x: 0, y: -27, z: 0 })
    assert.equal(c.doors.get('E01')!.state, 'Open')
    c.restoreState(before)
    c.updateDoors(1, 'walk', c.entities.get('E01')!.position)
    c.restoreState(before)
    c.updateDoors(0.1, 'walk', { x: 0, y: -27, z: 0 })
    assert.equal(c.doors.get('E01')!.state, 'Closed')
  } finally {
    c.dispose()
  }
})

test('Every lift event during a queued trip yields a restorable snapshot', () => {
  const c = createCampus()
  try {
    const saves: CampusState[] = []
    const unsubscribe = c.events.on('lift:changed', () => saves.push(c.getState()))
    assert.ok(c.elevator.call('L00'))
    c.update(2)
    assert.ok(c.elevator.go('L03'))
    c.update(20)
    assert.equal(c.elevator.floor, 'L03')
    assert.deepEqual(
      saves.map((s) => s.lift.phase),
      ['opening', 'open', 'boarding', 'inside', 'closing', 'travel', 'opening', 'inside'],
    )
    unsubscribe()
    const arrival = c.getState()
    const replay: CampusState['lift'][] = []
    c.events.on('lift:changed', () => replay.push(c.getState().lift))
    for (const [i, snapshot] of saves.entries()) {
      replay.length = 0
      c.restoreState(JSON.parse(JSON.stringify(snapshot)))
      assert.deepEqual(c.getState(), snapshot)
      assert.deepEqual(replay, [])
      // Starting with boarding, the destination has already been requested.
      if (i < 2) continue
      c.update(20)
      assert.deepEqual(c.getState(), arrival, 'resuming ' + snapshot.lift.phase)
      assert.deepEqual(
        replay,
        saves.slice(i + 1).map((s) => s.lift),
      )
    }
  } finally {
    c.dispose()
  }
})

test('Round trip public door fields, silent controls, and isolated car visibility', () => {
  const c = createCampus()
  try {
    const start = c.getState()
    c.interact('E01', 'open')
    c.doors.get('E01')!.requested = false
    c.configure({ lighting: 'off', storm: 43 })
    c.elevator.call('L03')
    c.update(15)
    const upstairs = c.getState()
    assert.equal(upstairs.doors.E01.held, true)
    assert.equal(upstairs.doors.E01.requested, false)
    let events = 0
    c.events.on('controls:changed', () => events++)
    for (const mode of ['plan', 'orbit', 'landscape'] as const) {
      c.sync(mode, normalLayers, 0, 3)
      c.restoreState(start)
      assert.ok(!c.shaft.car.visible)
      assert.deepEqual(c.controls(), start.controls)
      c.restoreState(JSON.parse(JSON.stringify(upstairs)))
      assert.ok(c.shaft.car.visible)
      assert.deepEqual(c.getState(), upstairs)
      assert.equal(c.controls().lighting, 'off')
    }
    assert.equal(events, 0)
  } finally {
    c.dispose()
  }
})

test('Reject listener restores before they can affect the interrupted door or lift tick', () => {
  const c = createCampus()
  try {
    const start = c.getState()
    const errors: unknown[] = []
    function attempt() {
      try {
        c.restoreState(start)
      } catch (error) {
        errors.push(error)
      }
    }
    c.events.on('door:opened', attempt)
    c.events.on('lift:changed', attempt)
    c.interact('E01', 'open')
    c.elevator.call('L00')
    c.update(2)
    c.elevator.go('L03')
    c.elevator.tick(20)
    assert.equal(c.elevator.floor, 'L03')
    assert.equal(errors.length, 9)
    for (const e of errors) assert.match(String(e), /after the event listener returns/)
    c.restoreState(start)
    assert.deepEqual(c.getState(), start)
  } finally {
    c.dispose()
  }
})
