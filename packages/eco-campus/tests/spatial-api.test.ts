import { requireSpaceIdentity, siteIdentity, requireZoneIdentity } from '../src/core/identities.js'
import { requireFacilityIdentity } from '../src/core/facilities.js'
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

test('Intermediate stair and lift positions stay inside B01 without a floor or room', () => {
  const c = createCampus()
  try {
    for (const z of [2.5, 7.5, 12.5, 17.5]) {
      const p = { x: 9.41, y: 0, z }
      assert.deepEqual(c.spatial.surface(p), p)
      const shaft = requireSpaceIdentity('ECO-SPC-000014')
      assert.deepEqual(c.spatial.locate(p), {
        spaceIdentifier: shaft.identifier,
        subspaceIdentifier: undefined,
        spatialAddress: shaft.spatialAddress,
        building: 'B01',
        siteIdentifier: siteIdentity.identifier,
        zoneIdentifier: requireZoneIdentity('C').identifier,
        facilityIdentifier: requireFacilityIdentity('B01').identifier,
        levelIdentifier: undefined,
        floor: undefined,
        room: undefined,
        zone: undefined,
      })
    }
    assert.equal(c.spatial.locate({ x: -12, y: 0, z: 7.5 }).building, 'B01')
    assert.equal(c.spatial.locate({ x: 25, y: 0, z: 7.5 }).building, 'B01')
    assert.equal(c.spatial.locate({ x: 25, y: 0, z: 2.5 }).building, undefined)
    assert.equal(c.spatial.locate({ x: 0, y: 0, z: 2.5 }).building, undefined)
    assert.equal(c.spatial.locate({ x: 9.41, y: 0, z: 21 }).building, undefined)
  } finally {
    c.dispose()
  }
})

test('Room depth uses both shifted partitions, even in rotated offices', () => {
  const c = createCampus()
  try {
    const shifted = c.layout.zones.filter((z) => z.depthOffset)
    assert.equal(shifted.length, 3)
    for (const z of shifted) {
      const at = (v: number) =>
        c.spatial.locate({ x: z.x + v * Math.cos(z.angle), y: z.y + v * Math.sin(z.angle), z: z.z })
          .room
      const front = -3.37 / 2 + (z.angle === 0 ? 0.6 : 0.5)
      const rear = 3.37 / 2 + (z.angle === 0 ? 0.12 : 0)
      assert.equal(at(front - 0.05), undefined)
      assert.equal(at(front + 0.05), z.id)
      assert.equal(at(rear - 0.05), z.id)
      assert.equal(at(rear + 0.05), undefined)
    }
  } finally {
    c.dispose()
  }
})
test('Spatial queries guard invalid inputs, bound walking and distinguish treads from plates', () => {
  const c = createCampus()
  try {
    const p = { x: 15, y: 0, z: 0 }
    for (const axis of ['x', 'y', 'z']) {
      for (const value of [NaN, Infinity, -Infinity]) {
        const at = { ...p, [axis]: value }
        assert.equal(c.spatial.surface(at), null)
        assert.throws(() => c.spatial.move(at, 1, 0), RangeError)
        assert.throws(() => c.spatial.move(at, 0, 0), RangeError)
      }
    }
    assert.throws(() => c.spatial.move(p, 0, NaN), RangeError)
    assert.deepEqual(p, { x: 15, y: 0, z: 0 })
    for (const d of [1e7, Infinity, NaN]) assert.throws(() => c.spatial.move(p, d, 0), RangeError)
    for (const v of [Infinity, NaN])
      assert.throws(() => c.spatial.queryRadius({ ...p, y: v }, 5), RangeError)
    assert.throws(() => c.spatial.queryRadius(p, NaN))
    assert.equal(c.spatial.queryRadius(p, Infinity, 'door').length, 24)
    assert.equal(c.spatial.queryRadius(p, Infinity, 'floor')[0].id, 'L01')
    assert.equal(c.spatial.locate(p).floor, 'L00')
    assert.deepEqual([...c.spawns.keys()].sort(), ['north-entrance', 'south-entrance'])
    for (const z of [5 / 28, 5 - 5 / 28, 20 - 5 / 28]) {
      const at = c.spatial.locate({ x: 9.41, y: 0, z })
      assert.equal(at.building, 'B01')
      assert.equal(at.floor, undefined)
      assert.equal(at.zone, undefined)
    }
  } finally {
    c.dispose()
  }
})
