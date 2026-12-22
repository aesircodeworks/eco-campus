import { OrthographicCamera, Vector2, Raycaster, Vector3, Box3 } from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
test('Opt-in detail reduces submissions and preserves authored visibility and collisions', () => {
  const c = createCampus({}, { distantMassing: true })
  const full = c.rendering.stats()
  const p = c.spawns.get('south-entrance')!.position
  const before = c.spatial.surface(p)
  c.rendering.focus(p, { detailDistance: 0 })
  assert.ok(c.rendering.stats().triangles < full.triangles)
  const inside = { x: 0, y: -17, z: 0 }
  assert.ok(c.spatial.surface(inside))
  c.rendering.focus(p, { floorRadius: 1, farDistance: 1 })
  assert.ok(c.levels.every((l) => l.visible))
  c.rendering.focus(inside, { floorRadius: 0, farDistance: 1 })
  assert.deepEqual(
    c.levels.map((l) => l.visible),
    [true, false, false, false, false],
  )
  assert.ok(c.rendering.stats().meshes < full.meshes * 0.75)
  assert.deepEqual(c.spatial.surface(p), before)
  c.rendering.reset()
  assert.deepEqual(c.rendering.stats(), full)
  c.sync('plan', normalLayers, 0, 3)
  assert.equal(c.rendering.focus(inside, { floorRadius: 0 }), false)
  assert.ok(c.levels[3].visible)
  c.rendering.reset()
  assert.deepEqual(
    c.levels.map((l) => l.visible),
    [false, false, false, true, false],
  )
  const light = createCampus({}, { omit: ['pavilions', 'groves', 'dome', 'people'] })
  assert.ok(light.rendering.stats(false).bufferBytes < c.rendering.stats(false).bufferBytes)
  assert.equal(light.entities.size, c.entities.size)
  light.dispose()
  c.dispose()
})

test('Picking follows compacted distant instances and excludes culled buildings', () => {
  const c = createCampus({}, { distantMassing: true })
  try {
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 200)
    camera.up.set(0, 0, -1)
    const pick = (id: string) => {
      const { x, y } = c.entities.get(id)!.position
      camera.position.set(x, 100, -y)
      camera.lookAt(x, 0, -y)
      camera.updateMatrixWorld()
      return c.pick(camera, new Vector2())
    }
    const origin = { x: 0, y: 0, z: 0 }
    c.rendering.focus(origin, { detailDistance: 0 })
    for (const id of ['B02', 'B03', 'B04', 'B07']) assert.equal(pick(id), id)
    c.rendering.focus(c.entities.get('B02')!.position, { detailDistance: 0 })
    assert.equal(pick('B03'), 'B03')
    c.rendering.focus(origin, { farDistance: 0, detailDistance: 0 })
    assert.notEqual(pick('B03'), 'B03')
    c.rendering.reset()
    assert.equal(pick('B07'), 'B07')
  } finally {
    c.dispose()
  }
})

test('Focus reports net visibility, keeps shadows and rejects invalid distances before mutation', () => {
  const c = createCampus({}, { distantMassing: true })
  try {
    const p = c.spawns.get('south-entrance')!.position
    const focus = { detailDistance: 0 }
    const proxy = c.root.getObjectByName('Distant massing')!
    assert.ok(proxy.castShadow && proxy.receiveShadow)
    assert.equal(c.rendering.reset(), false)
    assert.equal(c.rendering.focus(p, focus), true)
    assert.ok(proxy.visible)
    assert.equal(c.rendering.focus(p, focus), false)
    for (const v of [NaN, null, '0', -1]) {
      for (const key of ['farDistance', 'floorRadius', 'detailDistance']) {
        assert.throws(() => c.rendering.focus(p, { [key]: v }), RangeError)
      }
    }
    assert.ok(proxy.visible)
    assert.equal(c.rendering.focus(p, { farDistance: 0 }), true)
    assert.ok(!proxy.visible)
    assert.equal(c.rendering.reset(), true)
    assert.equal(c.rendering.focus(p, { detailDistance: Infinity }), false)
    c.rendering.focus(p, focus)
    assert.equal(c.sync('campus', normalLayers, 0), true)
    assert.ok(!proxy.visible)
    assert.equal(c.sync('campus', normalLayers, 0), false)
    assert.equal(c.sync('campus', { ...normalLayers, dome: true }, 0), true)
    assert.equal(c.sync('campus', { ...normalLayers, dome: true }, 0), false)
    assert.equal(c.sync('plan', normalLayers, 0, 1), true)
    assert.equal(c.sync('plan', normalLayers, 0, 1), false)
    assert.equal(c.sync('plan', normalLayers, 0, 2), true)
    assert.equal(c.sync('plan', normalLayers, 0, 2), false)
    assert.equal(c.sync('plan', normalLayers, 0, 2, 0, { seeBelow: true }), true)
    assert.equal(c.sync('plan', normalLayers, 0, 2, 0, { seeBelow: true }), false)
  } finally {
    c.dispose()
  }
})

test('Omitting exterior detail retains terrain fills and removes dome portals', () => {
  const c = createCampus({}, { omit: ['pavilions', 'dome'] })
  try {
    assert.equal(c.root.getObjectByName('B02'), undefined)
    c.rendering.focus({ x: 0, y: 0, z: 0 }, { farDistance: 0 })
    c.root.updateMatrixWorld(true)
    for (const id of ['B06', 'W01', 'W02']) {
      const floor = c.root.getObjectByName(id)!
      assert.ok(floor.visible)
      const { x, y, z } = c.entities.get(id)!.position
      const ray = new Raycaster(new Vector3(x, 10, -y), new Vector3(0, -1, 0))
      const hit = ray.intersectObject(floor, true)[0]
      const elevation = id === 'B06' ? c.spatial.ground(x, y) : z
      assert.ok(hit && Math.abs(hit.point.y - elevation) < 0.02, id)
    }
    assert.ok(new Box3().setFromObject(c.root.getObjectByName('Site')!).max.y < 1)
  } finally {
    c.dispose()
  }
})
