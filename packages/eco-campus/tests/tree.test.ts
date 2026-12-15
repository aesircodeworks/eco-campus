import * as T from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { measureBotany } from '../../../scripts/verification/treeDimensions'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { plates, site } from '@aesircodeworks/eco-campus/core'

const model = createCampus()
const { tree, root, botany } = model
const island = root.getObjectByName('atrium')!
const slice = root.getObjectByName('trunk-section')!
const depth = root.getObjectByName('Opening depth')!
const ranges = measureBotany(tree, island)

test('T01 and its planting fit the original opening, crown and height limits', () => {
  assert.deepEqual(site.tree.center, [0, 0])
  assert.equal(model.selectable.get('T01'), tree)
  assert.equal(ranges.filter((r) => r.crown).length, 2)
  for (const { name, radius, limit, crown, low, high } of ranges) {
    assert(radius > 0 && radius <= limit, name)
    assert(low >= (crown ? site.tree.crown_base_z : -0.33), name)
    assert(high <= (crown ? site.tree.top : site.tree.crown_base_z), name)
  }
  assert.equal(ranges.find((r) => r.name === 'Foliage')!.high, site.tree.top)
  assert(ranges.find((r) => r.name === 'Buttress roots')!.radius > 6)
  assert(ranges.find((r) => r.name === 'Understory and ferns')!.radius > 7)
})
function edgePoints(part: T.Object3D, z: number) {
  const pos = (part as T.Mesh).geometry.getAttribute('position')
  const coords = new Set<string>()
  for (let i = 0; i < pos.count; i++)
    if (pos.getZ(i) === z) coords.add([pos.getX(i), pos.getY(i)].join(','))
  return coords
}
test('All loft rings meet across floor and crown boundaries, with shared buffers in both cutaway passes', () => {
  for (const [i, p] of plates.entries()) {
    const part = tree.getObjectByName('Stem ' + p.id) as T.Mesh
    const next = tree.getObjectByName(
      i + 1 < plates.length ? 'Stem ' + plates[i + 1].id : 'Crown branches',
    )!
    const z = plates[i + 1]?.z ?? site.tree.crown_base_z
    const top = edgePoints(part, z),
      bottom = edgePoints(next, z)
    assert(top.size >= 96)
    for (const point of top) assert(bottom.has(point), p.id)
    for (const pass of [slice, depth]) {
      const segment = pass.getObjectByName(part.name) as T.Mesh
      assert.equal(segment.geometry, part.geometry)
      assert.deepEqual(segment.position.toArray(), [0, 0, 0])
    }
  }
  assert(!depth.getObjectByName('End grain'))
})
test('Exactly one sectional cap is visible and the garden is only exposed through the openings', () => {
  for (const mode of ['orbit', 'plan'] as const)
    for (const [i, p] of plates.entries()) {
      model.sync(mode, normalLayers, 0, i, 0, { seeBelow: true })
      const parts: string[] = []
      root.traverseVisible((o) => {
        if (o.name === 'End grain' || o.name === 'Garden bed' || o.name.startsWith('Stem '))
          parts.push(o.name)
      })
      assert.equal(parts.filter((n) => n === 'End grain').length, 1)
      assert.equal(parts.filter((n) => n === 'Garden bed').length, 1)
      assert(parts.includes('Stem ' + p.id))
      assert.equal(parts.length, 3 + i)
      assert.equal(model.levels.filter((l) => l.visible).length, 1)
      model.sync(mode, { ...normalLayers, trees: false }, 0, i, 0, { seeBelow: true })
      assert(
        !slice.visible &&
          !tree.visible &&
          (!depth.visible || !depth.getObjectByName('trunk-section')!.visible),
      )
    }
})
test('Botanical switches stay local to the study and never hide roots or foliage in Walk', () => {
  botany.roots = botany.planting = botany.foliage = false
  model.sync('tree', normalLayers, 0, 4)
  assert(tree.visible && !slice.visible && !model.shaft.car.visible)
  assert(model.levels.every((l) => !l.visible))
  assert(!tree.getObjectByName('Foliage')!.visible && !island.getObjectByName('greenery')!.visible)
  botany.section = true
  model.sync('tree', normalLayers, 0, 4)
  assert(
    !tree.visible && slice.children[0].visible && !slice.getObjectByName('Buttress roots')!.visible,
  )
  model.sync('walk', normalLayers, 0)
  assert(tree.visible && !slice.visible && tree.children.every((c) => c.visible))
  assert(island.getObjectByName('greenery')!.visible)
  assert.equal(model.layout.surface(0, -9.35, 0, normalLayers), 0)
  assert.equal(model.layout.surface(0, -7.95, 0, normalLayers), null)
})
