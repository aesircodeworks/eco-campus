import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { beds, bedStats, decks, profile } from '@aesircodeworks/eco-campus/landscape'
import { lengthOf } from '@aesircodeworks/eco-campus/landscape'
import { normalLayers, facadeRadius, edge } from '@aesircodeworks/eco-campus/spatial'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, site, type XYZ } from '@aesircodeworks/eco-campus/core'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import { shafts } from '@aesircodeworks/eco-campus/systems'

const model = createCampus()
const { outdoor, layout, levels } = model
const { state, water } = outdoor
const same = (a: XYZ, b: XYZ) => Math.hypot(...a.map((n, j) => n - b[j])) < 1e-7
test('Each raised bed is on an outdoor deck and keeps the central crown clear', () => {
  assert.deepEqual(
    decks.map((i) => beds.filter((b) => b.floor === i).length),
    [16, 7, 15],
  )
  assert.equal(new Set(beds.map((b) => b.id)).size, beds.length)
  assert.equal(outdoor.zones.length, 18)
  for (const b of beds) {
    const obj = levels[b.floor].getObjectByName('Planter ' + b.id)!
    assert(obj && obj.userData.bed === b.id)
    const { area, seatLength, at } = bedStats(b)
    assert(area > 1 && Boolean(seatLength) === b.seat)
    assert(!layout.clear(b.floor, ...at, normalLayers))
    const limit = site.tree.crown_base_z - plates[b.floor].z
    for (const part of obj.children as T.Mesh[]) {
      const points = part.geometry.getAttribute('position')
      for (let j = 0; j < points.count; j++) {
        const x = points.getX(j),
          y = points.getY(j),
          z = points.getZ(j)
        const a = Math.atan2(y, x),
          r = Math.hypot(x, y)
        const minimum = b.floor === 4 ? 10.8 : facadeRadius(b.floor, a)
        assert(r > minimum && r < edge(b.floor, a) - 0.13 && z < limit, b.id + ' ' + part.name)
      }
    }
  }
})
test('Garden viewpoints and all six door approaches remain walkable with every layer present', () => {
  for (const b of beds) {
    const eye = outdoor.viewpoint(b.floor, bedStats(b).angle)
    assert.equal(layout.surface(eye.x, eye.y, eye.z, normalLayers), eye.z)
  }
  for (const w of water) {
    for (const d of w.drains) {
      const eye = outdoor.viewpoint(w.i, d.angle)
      assert.equal(layout.surface(eye.x, eye.y, eye.z, normalLayers), eye.z)
    }
    for (const d of w.grates)
      for (let step = -13; step <= 13; step++)
        assert.equal(
          layout.surface(...d.at(0, step * 0.1), plates[w.i].z, normalLayers),
          plates[w.i].z,
          d.id,
        )
  }
})
test('Every threshold, paving inlet and planted bed drains to a descending collector and a unique outlet', () => {
  const paths = water.flatMap((w) => w.paths)
  assert.equal(paths.filter((p) => p.kind === 'Paving inlet').length, 20)
  assert.equal(paths.filter((p) => p.kind === 'Outlet').length, 10)
  for (const id of [...beds.map((b) => b.id), ...entrances.filter((d) => d.floor).map((d) => d.id)])
    assert.equal(paths.filter((p) => p.source === id).length, 1, id)
  for (const w of water) {
    for (const p of w.paths.filter((p) => !p.kind.startsWith('Drip'))) {
      for (let j = 1; j < p.points.length; j++) {
        const a = p.points[j - 1],
          z = p.points[j]
        assert(z[2] < a[2], p.source)
        if (p.kind === 'Collector')
          assert(Math.abs((a[2] - z[2]) / lengthOf([a, z]) - 0.005) < 1e-7)
      }
      if (p.kind === 'Outlet') continue
      const end = p.points.at(-1)!
      const outlet = w.drains.find((d) => d.id === p.target)!
      if (p.kind === 'Collector') assert(same(outlet.point, end))
      else
        assert(
          w.paths.some(
            (c) =>
              c.kind === 'Collector' && c.target === p.target && c.points.some((q) => same(q, end)),
          ),
          p.source,
        )
    }
  }
})
test('Drip laterals meet the separate main, stay below the walk and emerge inside each bed', () => {
  for (const w of water) {
    const feed = w.paths.find((p) => p.kind === 'Drip feed')!
    for (const b of beds.filter((b) => b.floor === w.i)) {
      const lines = w.paths.filter((p) => p.kind === 'Drip lateral' && p.target === b.id)
      assert.equal(lines.length, 1)
      const { source, points } = lines[0]
      assert.equal(source, feed.target)
      assert(feed.points.some((p) => same(p, points[0])))
      assert(points[0][2] < 0 && points[1][2] < 0)
      for (const [j, p] of points.slice(2).entries()) {
        const { inner, outer } = profile(b, 0.035 + (0.93 * j) / 28)
        const r = Math.hypot(p[0], p[1])
        assert(r > inner && r < outer && p[2] > 0 && p[2] < bedStats(b).height)
      }
    }
  }
})
test('Deck routes avoid the atrium, stair and both reserved service shafts', () => {
  for (const w of water)
    for (const p of w.paths)
      for (let j = 1; j < p.points.length; j++) {
        const a = p.points[j - 1],
          b = p.points[j]
        for (let k = 0; k <= 10; k++) {
          const x = a[0] + ((b[0] - a[0]) * k) / 10,
            y = a[1] + ((b[1] - a[1]) * k) / 10
          assert(
            Math.hypot(x, y) > 10.62 && Math.hypot(x, y) < edge(w.i, Math.atan2(y, x)),
            p.source,
          )
          for (const s of shafts) {
            const dx = x - s.x,
              dy = y - s.y,
              c = Math.cos(s.turn),
              sn = Math.sin(s.turn)
            assert(
              Math.abs(dx * c + dy * sn) > s.width / 2 || Math.abs(dy * c - dx * sn) > s.depth / 2,
              p.source,
            )
          }
        }
      }
})
test('Landscape selection follows the physical bed and layers stay local to the study', () => {
  for (const i of decks) {
    const b = beds.find((b) => b.floor === i)!
    const obj = levels[i].getObjectByName('Planter ' + b.id)!
    const active = water.find((w) => w.i === i)!
    state.furniture = state.planting = state.beds = true
    model.sync('landscape', normalLayers, 0, i)
    model.root.updateMatrixWorld(true)
    assert.deepEqual(
      levels.filter((l) => l.visible),
      [levels[i]],
    )
    const { at } = bedStats(b)
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    camera.position.copy(world(...at, 45))
    camera.up.set(0, 0, -1)
    camera.lookAt(world(...at, 0))
    camera.updateMatrixWorld()
    assert.equal(model.pick(camera, new T.Vector2()), b.id)
    state.furniture = state.planting = state.beds = false
    state.drainage = state.irrigation = true
    model.sync('landscape', normalLayers, 0, i)
    assert(
      active.drain.visible && active.irrigation.visible && obj.children.every((c) => !c.visible),
    )
    model.sync('walk', normalLayers, 0, i)
    assert(
      !active.drain.visible && !active.irrigation.visible && obj.children.every((c) => c.visible),
    )
    state.drainage = state.irrigation = false
  }
})
