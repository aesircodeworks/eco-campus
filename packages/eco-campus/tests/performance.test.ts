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
