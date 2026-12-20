import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, InstancedMesh, Matrix4, Vector3 } from 'three'
import {
  carrier,
  createDomeTransport,
  domeLayout,
  domePlan,
  parking,
  seatTransfers,
  storageArea,
  transferDistance,
  transferFrame,
} from '../src/destination/index.js'
import { corners, separation } from '../src/architecture/buildings/B07/transport.js'
import { polar } from '../src/core/site.js'

const near = (n: number, goal: number) => assert.ok(Math.abs(n - goal) < 1e-6, n + ' vs ' + goal)

test('P12.2 · exact inventory at both ends, every handover and all five occupied-plan checkpoints', () => {
  assert.deepEqual(new Set(seatTransfers.map((c) => c.id)), new Set(parking.map((c) => c.id)))
  assert.equal(seatTransfers.length, 12)
  assert.equal(seatTransfers[0].id, 'E1')
  near(storageArea, 9.72)
  near(transferDistance, 102.36)
  for (let i = 0; i <= 12; i++) {
    const f = transferFrame(i),
      b = transferFrame(i, true)
    assert.equal(f.moving, 0)
    assert.equal(f.stored, i)
    assert.equal(f.inBanks, 12 - i)
    assert.equal(f.lift, 0)
    assert.equal(new Set(f.chairs.map((c) => c.id)).size, 12)
    for (const chair of f.chairs) {
      const other = b.chairs.find((c) => c.id === chair.id)!
      near(chair.center[0], other.center[0])
      near(chair.center[1], other.center[1])
      near(chair.angle, other.angle)
    }
  }
  for (const [step, count] of [1, 3, 7, 12, 12].entries()) {
    const f = transferFrame(count)
    for (const { id, at, angle } of domeLayout('seated', step).chairs) {
      const c = f.chairs.find((p) => p.id === id)!
      const [x, y] = polar(...at, carrier.postOffset, angle)
      near(c.center[0], x)
      near(c.center[1], y)
      near(c.angle, angle)
    }
  }
  for (const invalid of [-0.01, 12.01, Infinity, NaN])
    assert.throws(() => transferFrame(invalid), RangeError)
})

test('P12.2 · all moving footprints stay in their sweeps and keep E07 and the garden loop clear', () => {
  near(Math.min(...seatTransfers.map((m) => m.nearest.gap)), 0.04)
  near(Math.min(...seatTransfers.map((m) => m.serviceGap)), 0.14)
  for (const [i, m] of seatTransfers.entries()) {
    assert.ok(m.clear && m.entryGap > 0.68 && m.loopGap > 0.05, m.id)
    assert.deepEqual(m.approach[0], [0, -domePlan.radius])
    assert.deepEqual(m.release.at(-1), m.approach[0])
    for (let j = 1; j < 100; j++) {
      const t = i + j / 100,
        f = transferFrame(t)
      assert.deepEqual(transferFrame(t, true).active, f.active)
      assert.equal(f.inBanks + f.moving + f.stored, 12)
      assert.equal(f.moving, 1)
      assert.equal(f.stored, i)
      if (j >= 8 && j <= 92) near(f.lift, 1)
      else assert.deepEqual(f.active.center, j < 8 ? m.source.center : m.destination.center)
      const sweep = m.swept[j <= 40 ? 0 : j <= 58 ? 1 : j <= 70 ? 2 : 3]
      const handler = {
        center: f.handler,
        angle: f.active.angle,
        depth: carrier.handlerDepth,
        width: carrier.handlerWidth,
      }
      for (const box of [f.footprint, handler]) {
        for (const c of m.fixed) assert.ok(separation(box, { ...c, ...carrier }) > 0)
        for (const [x, y] of corners(box)) {
          const dx = x - sweep.center[0],
            dy = y - sweep.center[1]
          const cos = Math.cos(sweep.angle),
            sin = Math.sin(sweep.angle)
          assert.ok(Math.abs(dx * cos + dy * sin) <= sweep.depth / 2 + 1e-8, m.id)
          assert.ok(Math.abs(dy * cos - dx * sin) <= sweep.width / 2 + 1e-8, m.id)
        }
      }
    }
  }
})

test('P12.2 · overlap, edge contact and rotation are distinguished by the clearance calculation', () => {
  const a = { ...transferFrame(0).footprint, center: [0, 0] as [number, number], angle: 0 }
  assert.ok(separation(a, a) < 0)
  near(separation(a, { ...a, center: [carrier.depth, 0] }), 0)
  near(separation(a, { ...a, center: [0.9, 0], angle: Math.PI / 2 }), 0.05)
})

test('P12.2 · physical parts fit the carrier, travel together and release only the active pads', () => {
  const model = createDomeTransport()
  const scene = new Group()
  scene.add(model.root)
  const instance = new Matrix4(),
    vertex = new Vector3()
  try {
    model.setFrame(transferFrame(3.5), true)
    assert.deepEqual(
      model.root.children.filter((c) => c.visible).map((c) => c.name),
      ['B07 / Carrier W5'],
    )
    for (const position of [0, 0.04, 0.5, 4.75, 11.97, 12, 0]) {
      const f = transferFrame(position)
      model.setFrame(f)
      model.root.updateMatrixWorld()
      assert.equal(model.root.getObjectByName('B07 / Handling envelope')!.visible, !!f.moving)
      for (const { id, center, angle } of f.chairs) {
        const chair = model.root.getObjectByName('B07 / Carrier ' + id)!
        near(chair.position.x, center[0])
        near(chair.position.y, center[1])
        near(chair.rotation.z, angle)
        let parts = 0,
          lowestPad = Infinity
        const inverse = chair.matrixWorld.clone().invert()
        chair.traverse((node) => {
          if (!(node instanceof InstancedMesh)) return
          const pos = node.geometry.attributes.position
          for (let i = 0; i < node.count; i++) {
            node.getMatrixAt(i, instance)
            instance.premultiply(node.matrixWorld).premultiply(inverse)
            parts++
            for (let j = 0; j < pos.count; j++) {
              vertex.fromBufferAttribute(pos, j).applyMatrix4(instance)
              assert.ok(
                Math.abs(vertex.x) <= carrier.depth / 2 + 1e-6 &&
                  Math.abs(vertex.y) <= carrier.width / 2 + 1e-6,
                id + ' plan ' + vertex.toArray(),
              )
              assert.ok(
                vertex.z >= -1e-6 && vertex.z <= carrier.height + 1e-6,
                id + ' height ' + vertex.z,
              )
              if (node.parent?.name === 'B07 / Foot lock') lowestPad = Math.min(lowestPad, vertex.z)
            }
          }
        })
        assert.equal(parts, 28)
        near(lowestPad, id === f.active.id ? f.lift * carrier.footTravel : 0)
      }
    }
  } finally {
    model.dispose()
  }
  assert.equal(scene.children.length, 0)
})
