import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import {
  projection,
  reserveRadius,
  slabDepth,
  supports,
} from '@aesircodeworks/eco-campus/architecture'
import { normalLayers, lift, stair } from '@aesircodeworks/eco-campus/spatial'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, polar, type Mode } from '@aesircodeworks/eco-campus/core'
import { shafts } from '@aesircodeworks/eco-campus/systems'
const model = createCampus()
const { frame } = model
const { members, index, state } = frame
const near = (n: number, v: number) => assert.ok(Math.abs(n - v) < 1e-5, n + ' vs ' + v)
function display(mode: Mode = 'assembly', level = 0) {
  state.active = true
  state.isolate = null
  state.selected = ''
  state.solid = false
  model.sync(mode, normalLayers, mode === 'exploded' ? 1 : 0, level)
  model.root.updateMatrixWorld(true)
}
const bodies = (i: number) => frame.decks[i].children as T.Mesh[]
const below = (x: number, y: number, z: number, surfaces: T.Mesh[], distance: number) =>
  new T.Raycaster(world(x, y, z), new T.Vector3(0, -1, 0), 0, distance).intersectObjects(
    surfaces,
    false,
  )
test('The structure register reproduces the five P01 plate positions and P03.11 openings', () => {
  display()
  assert.equal(index.size, members.length)
  assert.equal(index.size, 492)
  for (const [i, p] of plates.entries()) {
    const slab = bodies(i)[0]
    assert.equal(slab.geometry, (model.levels[i].children[0] as T.Mesh).geometry)
    near(new T.Box3().setFromObject(slab).max.y, p.z)
    near(slab.position.z, -slabDepth(i))
    for (const obj of bodies(i)) {
      const m = index.get(obj.name)!
      obj.geometry.computeBoundingBox()
      const bounds = obj.geometry.boundingBox!.clone().applyMatrix4(obj.matrixWorld)
      near(bounds.min.y, m.base)
      near(bounds.max.y, m.top)
    }
  }
})
test('Every column matches a fixed interior post and meets framing above and below', () => {
  display()
  let count = 0
  for (const i of [1, 2, 3, 4]) {
    const structure = (j: number) =>
      bodies(j).filter((b) => ['beams', 'rings', 'tips'].includes(index.get(b.name)!.family))
    const above = structure(i),
      under = structure(i - 1)
    for (const m of members.filter((m) => m.i === i)) {
      if (m.shape.kind !== 'post') continue
      const [x, y] = m.shape.at
      count++
      assert(
        model.layout.obstacles[i - 1].some(
          (o) => o.kind === 'fixed' && Math.hypot(o.x - x, o.y - y) < 1e-6,
        ),
        m.id,
      )
      assert(below(x, y, m.top + 0.4, above, 0.41).length, 'No top bearing ' + m.id)
      assert(below(x, y, m.base, under, 0.8).length, 'No lower transfer ' + m.id)
      if (i === 1)
        assert(
          below(
            x,
            y,
            0,
            bodies(0).filter((o) => index.get(o.name)?.family === 'pads'),
            1.5,
          ).length,
          'Pad ' + m.id,
        )
    }
  }
  assert.equal(count, 107)
})
test('Framing preserves the tree aperture, stair, lift and both service slots', () => {
  display()
  for (const [i, p] of plates.entries()) {
    const beams = bodies(i).filter((b) =>
      ['beams', 'rings', 'tips', 'columns'].includes(index.get(b.name)!.family),
    )
    function clear(x: number, y: number) {
      const hits = below(x, y, p.z, beams, 5)
      assert.equal(hits.length, 0, p.id + ' at ' + x + ', ' + y + ' ' + hits[0]?.object.name)
    }
    for (const obj of beams) {
      const m = index.get(obj.name)!
      const pos = obj.geometry.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j),
          y = pos.getY(j)
        assert(Math.hypot(x, y) >= reserveRadius, m.id + ' tree opening')
        assert(
          Math.hypot(x - p.center[0], y - p.center[1]) <= p.radius + 0.0001,
          m.id + ' outside slab',
        )
      }
    }
    for (const s of shafts)
      for (let j = -10; j <= 10; j++)
        for (let k = -3; k <= 3; k++) clear(...s.at((j * s.cutW) / 20, (k * s.cutD) / 6))
    if (!i) continue
    for (let j = 0; j <= 54; j++)
      for (let k = 0; k <= 8; k++)
        clear(
          ...polar(
            0,
            0,
            stair.inner + (k * (stair.outer - stair.inner)) / 8,
            stair.start + (j * (stair.end - stair.start)) / 54,
          ),
        )
    for (let j = -5; j <= 5; j++)
      for (let k = -5; k <= 5; k++) clear(lift.x + lift.w * j * 0.099, lift.d * k * 0.099)
  }
})
test('Pad footprints stay outside the provisional root circle and inside L00', () => {
  const pads = members.filter((m) => m.family === 'pads')
  assert.equal(pads.length, 28)
  for (const { shape: s } of pads) {
    assert(s.kind === 'pad')
    const [x, y] = s.at,
      c = Math.cos(s.angle),
      d = Math.sin(s.angle)
    const u = Math.abs(x * c + y * d),
      v = Math.abs(y * c - x * d)
    const nearest = Math.hypot(Math.max(0, u - s.w / 2), Math.max(0, v - s.d / 2))
    assert(nearest >= reserveRadius)
    assert(Math.hypot(u + s.w / 2, v + s.d / 2) < plates[0].radius)
  }
})
test('Maximum plate projection is different from the modeled radial end length', () => {
  assert.equal(projection(0), null)
  for (const [i, expected] of [4, Math.sqrt(53), 0, 1].entries())
    near(projection(i + 1)!.length, expected)
  const longest = members
    .filter((m) => m.family === 'tips')
    .sort((a, b) => parseFloat(b.measure) - parseFloat(a.measure))[0]
  assert.equal(longest.id, 'L02-E19')
  assert.equal(longest.measure, '7.96 m run')
  assert.equal(supports(1).length, 26)
})
test('Structural isolation, picking, display separation and restoration leave architecture intact', () => {
  display('plan', 0)
  const camera = new T.OrthographicCamera(-28, 28, 28, -28, 0.1, 100)
  camera.up.set(0, 0, -1)
  camera.position.set(0, 40, 0)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  assert.equal(frame.pick(camera, new T.Vector2()), 'L00-T01')
  state.isolate = 'pads'
  model.sync('plan', normalLayers, 0, 0)
  assert.equal(frame.pick(camera, new T.Vector2()), null)
  display('exploded')
  for (const [i, d] of frame.decks.entries()) {
    near(d.position.z, plates[i].z + i * 8)
    assert(!model.levels[i].visible)
  }
  display('assembly')
  for (const [i, d] of frame.decks.entries()) near(d.position.z, plates[i].z)
  state.active = false
  model.sync('orbit', normalLayers, 0, 2)
  assert(!frame.study.visible)
  assert.deepEqual(
    model.levels.map((l) => l.visible),
    [false, false, true, false, false],
  )
})
test('The two displayed bay traces run through aligned perimeter posts to their pads', () => {
  for (const bay of frame.traces) {
    const parts = members.filter((m) => bay.ids.has(m.id))
    const posts = parts.filter((m) => m.family === 'columns')
    assert.equal(posts.length, bay.level)
    const pads = parts.filter((m) => m.family === 'pads')
    assert.equal(pads.length, 1)
    assert.equal(bay.tip.id, bay.level === 1 ? 'L01-E01' : 'L02-E19')
    assert.equal(posts[0].name.split('· ')[1], pads[0].name.split('· ')[1])
  }
})

test('Trace bearings follow their supporting slabs through partial and full separation', () => {
  for (const trace of frame.traces) {
    state.trace = trace
    display('assembly')
    for (const amount of [0.5, 1, 0]) {
      model.sync('exploded', normalLayers, amount)
      model.root.updateMatrixWorld(true)
      const tops: number[] = []
      frame.study.traverseVisible((node) => {
        if (node.name === 'Slab bearing highlights')
          tops.push(new T.Box3().setFromObject(node).max.y)
      })
      assert.equal(tops.length, trace.level)
      tops.sort((a, b) => a - b).forEach((top, i) => near(top, frame.decks[i].position.z))
    }
  }
  state.trace = null
})

test('Landscape study isolates the same level as the studio floor', () => {
  display('landscape', 3)
  assert.deepEqual(
    frame.decks.map((deck) => deck.visible),
    [false, false, false, true, false],
  )
  const studio = model.root.getObjectByName('Studio floor')!
  assert.ok(studio.position.z < frame.decks[3].position.z)
  display('assembly')
  assert.ok(frame.decks.every((deck) => deck.visible))
  assert.ok(studio.position.z < frame.decks[0].position.z)
})
