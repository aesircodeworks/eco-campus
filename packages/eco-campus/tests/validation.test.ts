import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, MeshBasicMaterial } from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { traceBay } from '@aesircodeworks/eco-campus/architecture'
import { type Mode, plates } from '@aesircodeworks/eco-campus/core'
import { beds, profile } from '@aesircodeworks/eco-campus/landscape'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { initialLight, solarClock } from '@aesircodeworks/eco-campus/systems/lighting'
import { splitRing } from '@aesircodeworks/eco-campus/three'

test('Rejected time steps preserve movement, sensors, snapshots and events', (t) => {
  const c = createCampus()
  t.after(() => c.dispose())
  c.doors.get('E08')!.open()
  c.elevator.call('L02')
  c.update(0.25)
  const before = c.getState()
  const z = c.elevator.z
  const room = c.roomDoors[0]
  const feet = c.entities.get('E01')!.position
  const [x, y] = room.zone.doorway!
  const events: string[] = []
  c.events.on('lift:changed', (e) => events.push(e.type))
  const light = initialLight()
  const clock = solarClock(light)
  clock.play()
  const hour = light.hour
  for (const dt of [NaN, Infinity, -Infinity, -3]) {
    assert.throws(() => c.update(dt), RangeError)
    assert.throws(() => c.updateDoors(dt, 'walk', feet), RangeError)
    assert.throws(() => c.elevator.tick(dt), RangeError)
    assert.throws(() => c.envelope.tick(dt, 'walk', feet), RangeError)
    assert.throws(() => room.tick(dt, { x, y, z: room.zone.z }), RangeError)
    assert.throws(() => room.slide.advance(dt), RangeError)
    assert.throws(() => c.advanceEnvironment(dt), RangeError)
    assert.throws(() => clock.tick(dt), RangeError)
    assert.equal(light.hour, hour)
    assert.equal(c.elevator.z, z)
    assert.deepEqual(c.getState(), before)
  }
  assert.deepEqual(events, [])
  c.restoreState(c.getState())
  c.update(10)
  assert.equal(c.elevator.floor, 'L02')
  assert.equal(c.doors.get('E08')!.fraction, 1)
})

test('Invalid views cannot reset focus, change collision layers or move the scene', (t) => {
  const c = createCampus()
  t.after(() => c.dispose())
  c.rendering.focus({ x: 10, y: 0, z: 5 }, { floorRadius: 0 })
  const positions = () => c.levels.map((l) => [l.visible, l.position.z])
  const before = positions()
  const count = c.physics.staticShapes().boxes.length
  const layers = { ...normalLayers, furniture: false }
  for (const i of [-1, plates.length, 0.5, NaN])
    assert.throws(() => c.sync('plan', layers, 0, i), RangeError)
  for (const amount of [-1, 1.1, NaN, Infinity])
    assert.throws(() => c.sync('exploded', layers, amount), RangeError)
  assert.throws(() => c.sync('unknown' as Mode, layers, 0), RangeError)
  assert.throws(() => c.sync('orbit', layers, 0, 2, NaN), RangeError)
  assert.deepEqual(positions(), before)
  assert.equal(c.physics.staticShapes().boxes.length, count)
  assert.equal(c.rendering.reset(), true)
  c.sync('plan', normalLayers, 0, plates.length - 1)
  assert.ok(c.levels.at(-1)!.visible)
})

test('Geometry helpers reject invalid inputs before emitting geometry', () => {
  const group = new Group()
  const material = new MeshBasicMaterial()
  for (const [r, thickness, height, gap] of [
    [2, 1, 1, 1.1],
    [2, 2, 1, 0],
    [2, 0, 1, 1],
    [2, 1, -1, 1],
    [2, 1, 1, NaN],
  ])
    assert.throws(() => splitRing(group, material, 0, 0, 0, r, thickness, height, gap), RangeError)
  assert.equal(group.children.length, 0)
  material.dispose()
  for (const b of [beds[0], beds.at(-1)!]) {
    for (const t of [NaN, Infinity, -0.1, 1.1]) assert.throws(() => profile(b, t), RangeError)
    for (const t of [0, 1]) assert.ok(Number.isFinite(profile(b, t).inner))
  }
  assert.throws(() => traceBay([], 1), /Missing cantilever/)
})
