import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '@aesircodeworks/eco-campus'
test('Portable shapes and clearance follow moving mechanisms and body size', () => {
  const c = createCampus()
  const p = c.physics
  const stat = p.staticShapes()
  assert.equal(stat.slabs.length, 5)
  assert.equal(stat.treads.length, 112)
  assert.equal(stat.boxes.length, c.layout.obstacles.flat().length)
  assert.equal(p.portals.length, 24)
  assert.equal(p.landings.length, 4)
  const door = p.portals.find((d) => d.id === 'E01')!
  const closed = p.dynamicShapes()
  assert.ok(!p.clear(door.center))
  assert.ok(p.clear(door.center, undefined, true))
  c.doors.get('E01')!.open()
  c.update(1)
  assert.ok(p.clear(door.center))
  assert.ok(!p.clear(door.center, { radius: 0.3, height: 3 }))
  assert.ok(!p.clear(door.center, { radius: 1.4, height: 1.7 }))
  assert.throws(() => p.clear(door.center, { radius: 0, height: 1 }))
  assert.notDeepEqual(p.dynamicShapes(), closed)
  c.elevator.call('L03')
  c.update(12)
  assert.equal(p.dynamicShapes().find((b) => b.kind === 'car')!.center.z, 14.95)
  assert.doesNotThrow(() => JSON.stringify(stat))
  c.dispose()
})
