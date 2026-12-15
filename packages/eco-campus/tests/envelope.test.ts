import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import {
  entrances,
  openingBay,
  bayCount,
  bayPoint,
  Door,
} from '@aesircodeworks/eco-campus/interactions'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, site } from '@aesircodeworks/eco-campus/core'
const model = createCampus()
const { envelope, layout } = model
const point = (d: (typeof entrances)[number], v: number) => {
  const [x, y] = d.at(0, v)
  return { x, y, z: plates[d.floor].z }
}
test('Eight door sets replace exactly 20 façade bays, including the east seam', () => {
  assert.equal(entrances.length, 8)
  assert.equal(new Set(entrances.map((d) => d.id)).size, 8)
  assert.deepEqual(
    [0, 1, 2, 3].map(
      (i) => Array.from({ length: bayCount }, (_, k) => openingBay(i, k)).filter(Boolean).length,
    ),
    [8, 6, 6, 0],
  )
  for (const d of entrances) {
    for (const s of [-1, 1]) {
      const [x, y] = d.at((s * d.width) / 2, -d.recess)
      const [u, v] = bayPoint(d.floor, d.first + (s === 1 ? d.count : 0))
      assert(Math.hypot(u - x, v - y) < 1e-6)
    }
    if (!d.floor) {
      const [x, y] = site.thresholds[d.id as 'E01' | 'E08'].xyz
      const [u, v] = d.local(x, y)
      assert(v < 0 && Math.abs(u) + 0.6 < d.clear / 2)
    }
    assert(d.clear >= 1.25)
    assert.equal(
      layout.surface(...d.at(0, d.floor ? 1.84 : -5.2), plates[d.floor].z, normalLayers),
      plates[d.floor].z,
    )
  }
})
test('Door motion reverses continuously, holds at the threshold and ignores another storey', () => {
  const d = entrances[0],
    door = new Door(d)
  const far = point(d, 6),
    near = point(d, 0)
  door.update(1, { ...near, z: 5 })
  assert.equal(door.state, 'Closed')
  door.update(0.33, near)
  assert.equal(door.state, 'Opening')
  assert(door.gap > 0 && door.gap < d.clear)
  door.update(1, near)
  assert.equal(door.state, 'Open')
  door.update(0.95, far)
  assert.equal(door.gap, d.clear)
  door.update(0.33, far)
  assert.equal(door.state, 'Closing')
  const was = door.gap
  door.update(0.1, near)
  assert(door.gap > was && door.gap < d.clear)
  door.update(2, near)
  assert.equal(door.state, 'Open')
  door.update(3, far)
  assert.equal(door.state, 'Closed')
})
test('Every entrance can be walked in both directions with furniture enabled', () => {
  for (const { door } of envelope.doors) {
    const d = door.spec
    for (const sign of [-1, 1]) {
      const feet = point(d, sign * 1.32)
      envelope.tick(3, 'orbit', feet)
      const [x, y] = d.at(0, -sign * 1.32)
      layout.advance(feet, x - feet.x, y - feet.y, normalLayers)
      assert(d.local(feet.x, feet.y)[1] * sign > 0.29, d.id + ' blocked when closed')
      Object.assign(feet, point(d, sign * 1.32))
      for (let i = 0; i < 120; i++) {
        envelope.tick(1 / 60, 'walk', feet)
        const dx = x - feet.x,
          dy = y - feet.y
        const step = Math.min(1, 3.15 / 60 / Math.hypot(dx, dy))
        layout.advance(feet, dx * step, dy * step, normalLayers)
      }
      assert(Math.hypot(feet.x - x, feet.y - y) < 0.001, d.id + ' crosses ' + sign)
      assert.equal(door.state, 'Open')
      envelope.tick(3, 'walk', { x: 0, y: 0, z: 0 })
      assert.equal(door.state, 'Closed')
    }
  }
})
test('Sliding leaves cover the closed portal and clear the signed opening when retracted', () => {
  model.sync('envelope', normalLayers, 0)
  const ray = new T.Raycaster()
  ray.far = 0.7
  for (const p of envelope.doors) {
    const { door, leaves } = p,
      d = door.spec
    for (const requested of [false, true]) {
      door.requested = requested
      envelope.tick(2, 'envelope', point(d, 1))
      model.root.updateMatrixWorld(true)
      assert.equal(leaves.length, 2 * d.pairs)
      const facing = new T.Vector3(-Math.sin(d.angle), 0, -Math.cos(d.angle))
      for (const z of [0.35, 1.1, d.height - 0.15]) {
        for (let j = -20; j <= 20; j++) {
          const u = ((d.clear / 2 - 0.01) * j) / 20
          ray.set(world(...d.at(u, -0.35), plates[d.floor].z + z), facing)
          assert.equal(
            ray.intersectObjects(leaves, true).length === 0,
            requested,
            [d.id, j, z].join(' '),
          )
        }
      }
      for (const leaf of leaves)
        assert(Math.abs(leaf.position.x) + d.clear / (d.pairs * 4) < d.width / 2 - 0.04)
    }
  }
})
test('Exterior filters and cutaways stay independent of Walk, Plan and the stair-only roof', () => {
  const state = envelope.state
  state.tree = false
  state.cut = true
  state.glass = false
  model.sync('envelope', normalLayers, 0, 0, 0)
  const [south, north] = envelope.doors
  assert(!south.node.visible && north.node.visible)
  assert(!north.node.getObjectByName('glass')!.visible && !model.tree.visible)
  model.sync('envelope', normalLayers, 0, 0, Math.PI)
  assert(south.node.visible && !north.node.visible)
  model.sync('walk', { ...normalLayers, facade: false }, 0, 0)
  assert(model.tree.visible)
  for (const { node } of envelope.doors)
    assert(node.visible && node.getObjectByName('glass')!.visible)
  model.sync('plan', normalLayers, 0, 1)
  assert(!south.node.visible || !south.node.getObjectByName('glass')!.visible)
  assert(!model.levels[4].getObjectByName('lift'))
  assert.deepEqual(
    model.levels.map((l) => l.visible),
    [false, true, false, false, false],
  )
})
test('All 16 support doors block a closed crossing and retract inside the returns', () => {
  assert.equal(model.roomDoors.length, 16)
  for (const room of model.roomDoors) {
    const { zone, slide } = room
    const [x, y] = zone.doorway!
    const c = Math.cos(zone.angle),
      s = Math.sin(zone.angle)
    const at = { x: x - 0.75 * c, y: y - 0.75 * s, z: zone.z }
    slide.requested = false
    room.tick(2, at)
    assert.equal(slide.state, 'Closed')
    layout.advance(at, 1.6 * c, 1.6 * s, normalLayers)
    assert((at.x - x) * c + (at.y - y) * s < 0)
    slide.requested = true
    room.tick(1, at)
    for (const panel of room.panels)
      assert(Math.abs(panel.position.x) + 0.165 < zone.size![0] / 2 - 0.06)
    layout.advance(at, x + 0.8 * c - at.x, y + 0.8 * s - at.y, normalLayers)
    assert(Math.hypot(at.x - x - 0.8 * c, at.y - y - 0.8 * s) < 0.001)
    slide.requested = false
    room.tick(1, { x, y, z: zone.z })
    assert.equal(slide.state, 'Open')
  }
})
