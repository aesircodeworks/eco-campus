import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCampus } from '@aesircodeworks/eco-campus'
import { local, world } from '@aesircodeworks/eco-campus/three'
test('Walk from either spawn through its real moving door and locate rooms', () => {
  const c = createCampus()
  try {
    for (const [name, spawn] of c.spawns) {
      const p = spawn.position
      assert.deepEqual(local(world(p.x, p.y, p.z)), [p.x, p.y, p.z])
      assert.deepEqual(c.spatial.surface(p), p)
      const door = c.spatial.queryRadius(p, 3, 'door')[0]
      assert.equal(door.id, name === 'south-entrance' ? 'E01' : 'E08')
      const walk = () => c.spatial.move(p, 3 * Math.cos(spawn.heading), 3 * Math.sin(spawn.heading))
      assert.ok(Math.abs(walk().y) > 20)
      c.doors.get(door.doorKey!)!.open()
      c.update(1)
      assert.ok(Math.abs(walk().y) < 20)
      assert.equal(c.spatial.locate(walk()).floor, 'L00')
    }
    for (const z of c.layout.zones.filter((z) => z.support)) {
      assert.equal(c.spatial.locate(z).room, z.id)
      assert.equal(c.entities.get('door:' + z.id)?.doorKey, z.id)
    }
    assert.equal(c.spatial.surface({ x: 0, y: 0, z: 5 }), null)
    assert.equal(c.entities.has('lift:RF'), false)
    assert.equal(c.entities.get('stairs:L03:up')?.floor, 'L03')
    assert.equal(c.entities.get('stairs:RF:down')?.kind, 'stairs')
    assert.throws(() => c.spatial.queryRadius({ x: 0, y: 0, z: 0 }, -1))
  } finally {
    c.dispose()
  }
})
