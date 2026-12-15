import { OrthographicCamera, Vector2 } from 'three'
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
  c.rendering.focus(p, { floorRadius: 0, farDistance: 1 })
  assert.deepEqual(
    c.levels.map((l) => l.visible),
    [true, false, false, false, false],
  )
  assert.ok(c.rendering.stats().meshes < full.meshes * 0.75)
  assert.deepEqual(c.spatial.surface(p), before)
  c.rendering.reset()
  assert.deepEqual(c.rendering.stats(), full)
  c.sync('plan', normalLayers, 0, 3)
  c.rendering.focus(p, { floorRadius: 0 })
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
