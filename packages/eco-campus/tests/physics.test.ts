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

test('Ground support is solid under both cores and roof has no lift opening', () => {
  const c = createCampus()
  try {
    const { slabs } = c.physics.staticShapes()
    assert.deepEqual(
      slabs.map((s) => !!s.stairCut),
      [false, true, true, true, true],
    )
    assert.deepEqual(
      slabs.map((s) => !!s.shaft),
      [false, true, true, true, false],
    )
    assert.ok(slabs.every((s) => s.atriumRadius > 0))
  } finally {
    c.dispose()
  }
})
test('Check height above stair landings against stacked flights, not the floor cut', () => {
  const c = createCampus()
  try {
    for (const z of [2.5, 7.5, 12.5, 17.5]) {
      const at = { x: 9.41, y: 0, z }
      assert.ok(c.physics.clear(at, { radius: 0.217, height: 3 }))
      assert.equal(c.physics.clear(at, { radius: 0.217, height: 6 }), z === 17.5)
    }
    // The previous elevation is a hint. Clearance uses the snapped surface.
    assert.equal(
      c.physics.clear({ x: -9.59, y: 0, z: -0.1 }, { radius: 0.217, height: 4.6 }),
      false,
    )
  } finally {
    c.dispose()
  }
})

test('Rotated support room ceilings and lamps limit standing height on each storey', () => {
  const c = createCampus()
  try {
    const { ceilings } = c.physics.staticShapes()
    assert.equal(ceilings.length, 32)
    for (const z of c.layout.zones.filter((z) => z.support)) {
      const aisle = { x: z.eye[0], y: z.eye[1], z: z.z }
      const clear = (height: number) => c.physics.clear(aisle, { radius: 0.217, height })
      assert.ok(clear(3.13), z.id)
      assert.ok(!clear(3.15), z.id)
      assert.ok(!clear(4), z.id)
      assert.ok(!c.physics.clear(z, { radius: 0.217, height: 3.11 }), z.id)
    }
    assert.ok(c.physics.clear({ x: -9.59, y: 0, z: 5 }, { radius: 0.217, height: 4 }))
  } finally {
    c.dispose()
  }
})
