import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Box3, Scene, Vector3 } from 'three'
import { createExpansion, expansionPlan as plan, journeys } from '../src/expansion/index.js'
import { site } from '../src/core/site.js'

test('MP-X01 follows the issued register and leaves the P01 frame intact', () => {
  const reference = new URL('../../../docs/master-plan/expansion/EC-MP-X01.json', import.meta.url)
  const original = readFileSync(new URL('../assets/geometry/EC-P01-Geometry.json', import.meta.url))
  assert.deepEqual(plan, JSON.parse(readFileSync(reference, 'utf8')))
  assert.equal(plan.source.sha256, createHash('sha256').update(original).digest('hex'))
  assert.deepEqual(plan.zones.C.rect, site.extent_xy)
  assert.deepEqual(plan.paths.T1.xy.at(-1), plan.controls.G01.slice(0, 2))
  assert.deepEqual(plan.paths.J1.xy.at(-1), plan.controls.G04.slice(0, 2))
  assert.equal(Object.keys(plan.paths).length, 40)
  assert.equal(
    Object.keys(plan.footprints).filter((key) => key.startsWith('H')).length *
      plan.design_population.beds_per_home,
    plan.design_population.residents,
  )
})

test('All journeys meet the specified thresholds and distances, clear of the forum bowl', () => {
  const expected = Object.values(plan.journeys_m)
  const { visitor, resident, freight, field } = journeys
  for (const [i, route] of [visitor, resident, freight, field].entries()) {
    assert.ok(Math.abs(route.length - (expected[i] ?? 73)) < 0.001)
    assert.deepEqual(route.at(-1), route.points[0])
    assert.deepEqual(route.at(route.length + 1), route.points.at(-1))
    for (let m = 0; m <= route.length; m += 0.25) {
      const [x, y] = route.at(m)
      assert.ok(Math.hypot(x, y + 44) > 17.99)
    }
  }
  assert.deepEqual(visitor.points.at(-1), site.thresholds.E01.xyz.slice(0, 2))
  assert.deepEqual(field.points.at(-1), [-96, -131])
  for (const route of [resident, freight]) {
    assert.deepEqual(route.points.at(-1), site.thresholds.E08.xyz.slice(0, 2))
    assert.ok(Math.abs(route.at(route.length - 60)[1] - 82) < 1e-7)
  }
})

test('Instanced expansion fits each issued footprint and disposes independently', () => {
  const a = createExpansion(),
    b = createExpansion(),
    scene = new Scene()
  scene.add(a.root, b.root)
  scene.updateMatrixWorld(true)
  assert.equal(a.footprints.size, 33)
  assert.equal(a.treeCount, b.treeCount)
  assert.ok(a.treeCount > 1000)
  for (const [key, node] of a.footprints) {
    const [west, south, east, north] = plan.footprints[key].rect
    const bounds = new Box3().setFromObject(node)
    const size = bounds.getSize(new Vector3())
    assert.ok(size.y > 0, key)
    assert.ok(
      Math.abs(size.x - (east - west)) < 0.01 && Math.abs(size.z - (north - south)) < 0.01,
      key,
    )
    assert.ok(Math.abs(bounds.min.x - west) < 0.01 && Math.abs(bounds.max.z + south) < 0.01, key)
  }
  a.dispose()
  a.dispose()
  assert.deepEqual(scene.children, [b.root])
  b.dispose()
  assert.equal(scene.children.length, 0)
})
