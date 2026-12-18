import { slabDepth } from '@aesircodeworks/eco-campus/architecture'
import { shafts, serviceArea } from '@aesircodeworks/eco-campus/systems'
import { keys, systems } from '@aesircodeworks/eco-campus/systems'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { world, local } from '@aesircodeworks/eco-campus/three'
import {
  site,
  plates,
  treePositions,
  pathDistance,
  canStand,
  grade,
  startWalk,
  levelGap,
  buildings,
} from '@aesircodeworks/eco-campus/core'
import {
  normalLayers,
  netArea,
  edge,
  stair,
  lift,
  stepAngle,
  steps,
} from '@aesircodeworks/eco-campus/spatial'
import { createCampus, levelEntries } from '@aesircodeworks/eco-campus'

const close = (x: number, y: number, epsilon = 0.0001) =>
  assert.ok(Math.abs(x - y) < epsilon, `${x} vs ${y}`)
const model = createCampus()
const layers = { ...normalLayers, trees: true, people: true, dome: true, labels: false }
function reset() {
  model.sync('campus', layers, 0)
  model.root.updateMatrixWorld(true)
}
function bounds(name: string) {
  return new T.Box3().setFromObject(model.selectable.get(name)!, true)
}
function topArea(geometry: T.BufferGeometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const attr = g.attributes.position
  let area = 0
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone()
  for (let i = 0; i < attr.count; i += 3) {
    a.fromBufferAttribute(attr, i)
    b.fromBufferAttribute(attr, i + 1)
    c.fromBufferAttribute(attr, i + 2)
    const z = b.sub(a).cross(c.sub(a)).z
    if (z > 0) area += z * 0.5
  }
  return area
}
test('P01 correction 1 reference has its reviewed checksum', () => {
  const file = readFileSync(new URL('../assets/geometry/EC-P01-Geometry.json', import.meta.url))
  assert.equal(
    createHash('sha256').update(file).digest('hex'),
    '12d484fb115abb68d61b8af8a093d98bd23f0d047a9e0d0e6dc4ad362fea6096',
  )
  assert.equal(Object.keys(site.paths).length, 13)
  assert.equal(Object.keys(site.thresholds).length, 8)
})
test('The Y-up scene root maps all 37 control records and the inverse preserves XYZ', () => {
  reset()
  assert.equal(site.points.length, 37)
  for (const { xyz } of site.points) {
    const [x, y, z] = xyz
    const v = model.root.localToWorld(new T.Vector3(x, y, z))
    close(v.distanceTo(world(x, y, z)), 0)
    local(v).forEach((n, i) => close(n, xyz[i]))
  }
})
test('Paving triangles preserve the P01 union area and the forum rim', () => {
  const pavement = model.ground.getObjectByName('United paving') as T.Mesh
  close(topArea(pavement.geometry), site.areas_m2.Paving, 0.001)
  // Intersect the rendered top triangles (including the two gate edges) with X=0.
  const coords = pavement.geometry.attributes.position
  const segments: number[][] = []
  for (let i = 0; i < coords.count; i += 3) {
    const hits: number[] = []
    for (let j = 0; j < 3; j++) {
      const a = i + j,
        b = i + ((j + 1) % 3)
      if (Math.abs(coords.getZ(a) + pavement.position.z) > 0.001) {
        hits.length = 0
        break
      }
      const x = coords.getX(a),
        y = coords.getY(a),
        u = coords.getX(b),
        v = coords.getY(b)
      if (x === 0) hits.push(y)
      if (x * u < 0) hits.push(y + ((v - y) * -x) / (u - x))
    }
    if (hits.length >= 2) segments.push([Math.min(...hits), Math.max(...hits)])
  }
  const intervals: number[][] = []
  for (const [lo, hi] of segments.sort((a, b) => a[0] - b[0])) {
    const previous = intervals.at(-1)
    if (!previous || lo > previous[1] + 0.0001) intervals.push([lo, hi])
    else previous[1] = Math.max(previous[1], hi)
  }
  assert.deepEqual(
    intervals.map((pair) => pair.map((n) => +n.toFixed(4))),
    [
      [-90, -56],
      [-28, -22],
      [22, 70],
    ],
  )
})
test('All five annular slabs have the correct centers, diameters, levels and common clear radius', () => {
  reset()
  for (const [i, g] of model.levels.entries()) {
    const p = plates[i]
    const slab = g.children[0] as T.Mesh<T.ExtrudeGeometry>
    const xyz = slab.geometry.attributes.position
    const [x, y] = p.center
    close(slab.position.x, 0)
    close(slab.position.y, 0)
    let edge = 0,
      opening = Infinity
    for (let j = 0; j < xyz.count; j++) {
      edge = Math.max(edge, Math.hypot(xyz.getX(j) - x, xyz.getY(j) - y))
      opening = Math.min(opening, Math.hypot(xyz.getX(j), xyz.getY(j)))
    }
    close(edge, p.radius)
    close(opening, 8)
    close(new T.Box3().setFromObject(slab, true).max.y, p.z)
    close(topArea(slab.geometry), netArea(i), 0.16)
  }
  assert(bounds('B01').max.y < site.tree.crown_base_z)
})
test('Roof caps the L03 shaft beneath the crown, with a walkable former opening', () => {
  reset()
  const roof = model.levels[4]
  assert(!roof.getObjectByName('lift'))
  const last = model.levels[3].getObjectByName('lift')!
  close(new T.Box3().setFromObject(last, true).max.y, plates[4].z - slabDepth(4))
  for (const dx of [-1, 0, 1])
    for (const dy of [-1, 0, 1]) {
      const x = lift.x + dx,
        y = lift.y + dy
      assert.equal(model.layout.surface(x, y, 20, layers), 20)
      const ray = new T.Raycaster(world(x, y, 20.5), new T.Vector3(0, -1, 0))
      close(ray.intersectObject(roof.children[0], false)[0].point.y, 20)
    }
})
test('Dome shell, secondary dome, crown, basins and pavilion tops respect P01', () => {
  reset()
  const shell = bounds('D01')
  close(shell.max.y, 48)
  close(shell.min.x, -70)
  close(shell.max.x, 70)
  close(shell.min.z, -60)
  close(shell.max.z, 80)
  close(bounds('T01').max.y, 36, 0.02)
  for (const b of buildings.filter((b) => !['B01', 'B05', 'B06'].includes(b.id))) {
    close(bounds(b.id).max.y, b.top_z)
  }
})
test('Exploded mode separates datums and restores the dome, tree and original coordinates', () => {
  model.sync('exploded', layers, 1)
  assert.equal(model.dome.visible, false)
  assert.equal(model.tree.visible, false)
  model.levels.forEach((l, i) => close(l.position.z, plates[i].z + i * levelGap))
  reset()
  assert(model.tree.visible && model.dome.visible)
  model.levels.forEach((l, i) => close(l.position.z, plates[i].z))
  model.sync('plan', { ...layers, people: false, trees: false }, 0)
  assert(!model.people.visible && !model.tree.visible && !model.trees.visible)
  reset()
})
test('Walkable exterior covers all paths, steps down into the forum, blocks buildings and water', () => {
  assert(canStand(...startWalk(), true))
  assert(!canStand(92, 0, true))
  assert(canStand(0, -21, true))
  assert(!canStand(14, -22, true))
  assert(canStand(0, -44, true))
  close(grade(0, -44), -1.5)
  close(grade(0, -51.5), -1)
  close(grade(0, -56), 0)
  for (const route of Object.values(site.paths)) {
    for (const [x, y] of route.points.slice(1, -1)) assert(canStand(x, y, true), route.id)
  }
})
test('Planted trunks preserve circulation and remain inside the study site', () => {
  assert(treePositions.length > 100)
  for (const { x, y } of treePositions) {
    assert(x >= -90 && x <= 90 && y >= -90 && y <= 70)
    assert(pathDistance(x, y) > 1.4)
  }
})
test('Picking on the north-up plan reaches actual building geometry through the transparent dome', () => {
  reset()
  const camera = new T.OrthographicCamera(-90, 90, 80, -80, 0.1, 300)
  camera.position.set(0, 180, 10)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 10)
  camera.updateMatrixWorld(true)
  for (const b of buildings.filter((b) => !['B01', 'W01', 'W02'].includes(b.id))) {
    const at = world(b.x, b.y, 0).project(camera)
    assert.equal(model.pick(camera, new T.Vector2(at.x, at.y)), b.id)
  }
})

test('Each pickable plate in the exploded view reports its original level, center and net area', () => {
  reset()
  model.sync('exploded', layers, 1)
  model.root.updateMatrixWorld(true)
  for (const [i, item] of levelEntries.entries()) {
    const p = plates[i]
    close(item.z, p.z)
    assert.deepEqual([item.x, item.y], p.center)
    close(item.area, Math.PI * (p.radius ** 2 - p.opening_radius ** 2))
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 9)
    cam.position.set(item.x + p.radius - 2, model.levels[i].position.z + 5, -item.y)
    cam.up.set(0, 0, -1)
    cam.lookAt(cam.position.clone().add(new T.Vector3(0, -1, 0)))
    cam.updateMatrixWorld(true)
    assert.equal(model.pick(cam, new T.Vector2()), p.id)
  }
  reset()
})

test('Continuous movement follows the stair from the lobby to RF and back, with no shortcuts', () => {
  const { advance, surface } = model.layout
  const point = (a: number) => ({ x: 9.4 * Math.cos(a), y: 9.4 * Math.sin(a) })
  assert.equal(surface(9.4, 0, 0, layers), null)
  for (const direction of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const floor = direction > 0 ? i : 4 - i
      const pos = { ...point(direction * (stair.start - 0.045)), z: plates[floor].z }
      const elevations = new Set<number>()
      for (let j = 0; j <= steps * 6; j++) {
        const theta =
          direction * (stair.start - 0.045 + ((stair.end - stair.start + 0.09) * j) / (steps * 6))
        const at = point(theta)
        advance(pos, at.x - pos.x, at.y - pos.y, layers)
        close(pos.x, at.x)
        close(pos.y, at.y)
        elevations.add(pos.z)
      }
      close(pos.z, plates[floor + direction].z)
      assert.equal(elevations.size, steps + 1)
    }
  }
  assert(stepAngle(14) - stepAngle(13) > 3 * (stepAngle(1) - stepAngle(0)))
})
test('Atrium, lift, exterior glazing and terrace rails define walk limits', () => {
  const { advance, surface } = model.layout
  for (const p of plates) {
    assert.equal(surface(0, 0, p.z, layers), null)
    assert.equal(surface(lift.x, lift.y, p.z, layers), p.id === 'RF' ? p.z : null)
    close(surface(-9.59, 0, p.z, layers)!, p.z)
    assert.equal(surface(0, -10.15, p.z, layers), p.z)
    if (p.z) assert.equal(surface(p.center[0] + p.radius, p.center[1], p.z, layers), null)
  }
  for (const side of [-1, 1]) {
    const pos = { x: 0, y: side * 25, z: 0 }
    for (let j = 0; j < 400; j++) {
      model.envelope.tick(1 / 60, 'walk', pos)
      advance(pos, 0, -side * 0.05, layers)
    }
    assert(pos.y * side >= 8.47 && pos.y * side < 8.6)
  }
  const pos = { x: 24, y: 0, z: 0 }
  advance(pos, -8, 0, layers)
  assert(pos.x > 21 && pos.x < 22)
})
test('All room and terrace viewpoints are connected to the lift, stair landings and entrance gallery', () => {
  const { zones, surface } = model.layout
  assert.equal(zones.length, 70)
  const missed: string[] = []
  for (const [i, p] of plates.entries()) {
    const pitch = 0.2,
      width = 281,
      half = 140
    const key = (x: number, y: number) =>
      Math.round(x / pitch) + half + width * (Math.round(y / pitch) + half)
    const seen = new Uint8Array(width * width),
      queue = [i === 4 ? key(7.8, 5.3) : key(-9.59, 0)]
    for (let k = 0; k < queue.length; k++) {
      const q = queue[k]
      if (seen[q]) continue
      const x = ((q % width) - half) * pitch,
        y = (Math.floor(q / width) - half) * pitch
      seen[q] = 1
      if (Math.hypot(x, y) > 27 || surface(x, y, p.z, layers) !== p.z) continue
      seen[q] = 2
      for (const near of [q - 1, q + 1, q - width, q + width]) if (!seen[near]) queue.push(near)
    }
    function reachable(x: number, y: number, name: string) {
      if (surface(x, y, p.z, layers) !== p.z || seen[key(x, y)] !== 2)
        missed.push(p.id + ' ' + name)
    }
    reachable(0, i ? -10.15 : -19.4, 'start')
    if (i > 0) reachable(7.8, 5.3, 'stair down')
    if (i < 4) reachable(7.8, -5.3, 'stair up')
    for (const z of zones.filter((z) => z.floor === i)) reachable(...z.eye, z.title)
  }
  assert.deepEqual(missed, [])
})
test('Isolated floors, hidden furnishings and clickable geometry use the selected level', () => {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 112)
  cam.up.set(0, 0, -1)
  const aim = () => {
    cam.position.set(17.28, 60, 0)
    cam.lookAt(17.28, 0, 0)
    cam.updateMatrixWorld(true)
    model.root.updateMatrixWorld(true)
    return model.pick(cam, new T.Vector2())
  }
  model.sync('plan', layers, 0)
  assert.equal(aim(), model.layout.zones.find((z) => z.title === 'Community café')!.id)
  model.sync('plan', { ...layers, furniture: false }, 0)
  assert.equal(aim(), 'L00')
  for (const [i, l] of model.levels.entries()) {
    model.sync('orbit', layers, 0, i)
    assert.deepEqual(
      model.levels.filter((g) => g.visible),
      [l],
    )
  }
  reset()
})

test('Furniture and planter footprints stay on the plate and clear of the stair opening', () => {
  for (const [i, items] of model.layout.obstacles.entries()) {
    for (const o of items.filter((ob) => ob.kind !== 'fixed')) {
      for (const u of [-1, 1])
        for (const v of [-1, 1]) {
          const x = o.x + u * o.dx * o.cos - v * o.dy * o.sin,
            y = o.y + u * o.dx * o.sin + v * o.dy * o.cos
          const a = Math.atan2(y, x),
            r = Math.hypot(x, y)
          assert(r <= edge(i, a) - 0.13, plates[i].id + ' edge')
          assert(r > 8.19)
          if (a >= stair.start && a <= stair.end) assert(r > stair.outer)
        }
    }
  }
})
test('Stair reaches the roof while the west shaft only cuts L01 through L03', () => {
  const ray = new T.Raycaster()
  reset()
  for (const [i, g] of model.levels.entries()) {
    const slab = g.children[0]
    for (const [x, y] of [
      [lift.x, 0],
      [9.4, 0],
      [9, 3],
      [9, -3],
      [0, 0],
      [0, 10],
    ]) {
      ray.set(world(x, y, plates[i].z + 0.5), new T.Vector3(0, -1, 0))
      assert.equal(
        ray.intersectObject(slab, false).length > 0,
        y === 10 || (!i && x !== 0) || (i === 4 && x === lift.x),
        g.name + ' at ' + x + ', ' + y,
      )
    }
  }
})

const third = model.layout.zones.filter(
  (z) => z.floor === 3 && /^(Private office|Meeting room) /.test(z.title),
)
function contents(z: (typeof third)[number]) {
  return model.layout.obstacles[z.floor]
    .filter((o) => o.owner === z.title)
    .map((o) => {
      const dx = o.x - z.x,
        dy = o.y - z.y
      const u = dx * Math.sin(z.angle) - dy * Math.cos(z.angle)
      const v = dx * Math.cos(z.angle) + dy * Math.sin(z.angle)
      return { ...o, u, v }
    })
}
test('Revised gallery fronts, end walls and returns match the L03 schedule', () => {
  assert.equal(third.length, 9)
  for (const z of third) {
    const east = ['Meeting room 1', 'Private office 1', 'Private office 6'].includes(z.title)
    const front = z.title === 'Meeting room 1' ? -1.085 : east ? -1.185 : -1.685
    const rear = z.title === 'Meeting room 1' ? 1.805 : 1.685
    const walls = contents(z)
      .filter((o) => o.kind === 'fixed' && Math.abs(o.dy - 0.055) < 1e-6)
      .sort((a, b) => a.v - b.v)
    assert.equal(walls.length, 5)
    for (const wall of walls.slice(0, 2)) {
      close(wall.v, front)
      close(Math.abs(wall.u) - wall.dx, z.title.startsWith('Meeting') ? 0.8 : 0.68)
    }
    for (const wall of walls.slice(2, 4)) {
      close(wall.v - wall.dx, front)
      close(wall.v + wall.dx, rear)
    }
    close(walls[4].v, rear)
  }
})
test('Six seats per meeting room with the door axis clear, and clear approaches to office desks', () => {
  for (const z of third) {
    const loose = contents(z).filter((o) => o.kind === 'furniture')
    const chairs = loose.filter((o) => Math.abs(o.dy - 0.28) < 1e-6)
    if (z.title.startsWith('Private')) {
      assert.equal(chairs.length, 2)
      for (const o of loose) assert.ok(Math.abs(o.u) - Math.max(o.dx, o.dy) >= 0.45)
    } else {
      assert.equal(chairs.length, 6)
      const pair = chairs.filter((o) => o.v < -0.2)
      assert.equal(pair.length, 2)
      for (const c of pair) {
        close(Math.abs(c.u) - c.dx, z.title === 'Meeting room 1' ? 0.68 : 0.62)
        const front = z.title === 'Meeting room 1' ? -1.085 : -1.685
        assert.ok(c.v - c.dy - front - 0.055 >= 0.48 - 1e-6)
      }
    }
  }
})
test('Two stacked restrooms, storage and services on every enclosed floor', () => {
  const support = model.layout.zones.filter((z) => z.support)
  assert.equal(support.length, 16)
  for (const i of [0, 1, 2, 3]) {
    const rooms = support.filter((z) => z.floor === i)
    assert.deepEqual(rooms.map((z) => z.support).sort(), [
      'Restroom',
      'Restroom',
      'Service',
      'Storage',
    ])
    for (const z of rooms) {
      if (z.support === 'Restroom') {
        const base = support.find((other) => other.title === z.title && other.floor === 0)!
        close(z.x, base.x)
        close(z.y, base.y)
        assert.deepEqual(z.size, [2.6, 2.98])
      } else assert.deepEqual(z.size, [i < 2 ? 2.84 : 2.62, 3.08])
    }
  }
})
test('Walk through every support doorway and back with furniture enabled', () => {
  for (const z of model.layout.zones.filter((z) => z.support)) {
    const [x, y] = z.doorway!
    const u = Math.cos(z.angle),
      v = Math.sin(z.angle)
    const at = { x: x - 0.7 * u, y: y - 0.7 * v, z: z.z }
    assert.ok(model.layout.surface(at.x, at.y, at.z, layers) !== null, z.title)
    for (const reach of [1, -0.7]) {
      const xp = x + reach * u,
        yp = y + reach * v
      model.layout.advance(at, xp - at.x, yp - at.y, layers)
      close(at.x, xp)
      close(at.y, yp)
      close(at.z, z.z)
    }
  }
})

test('Meeting room 1 admits the walker from the gallery past its interior approach', () => {
  const z = third.find((z) => z.title === 'Meeting room 1')!
  close(z.eye[0], 12.035)
  close(z.eye[1], 0)
  close(z.size![0], 5.5)
  close(z.size![1], 2.89)
  const at = { x: 11.35, y: 0, z: z.z }
  model.layout.advance(at, z.eye[0] - at.x, 0, layers)
  close(at.x, z.eye[0])
  model.layout.advance(at, 12.2 - at.x, 0, layers)
  close(at.x, 12.2)
  close(at.y, 0)
  const chairs = contents(z).filter((o) => o.kind === 'furniture' && Math.abs(o.dy - 0.28) < 1e-6)
  for (const c of chairs.filter((c) => c.v > 0.85)) close(1.805 - 0.055 - c.v - c.dy, 0.48)
})
test('Both shaft apertures penetrate all five meshes with slab material on every side', () => {
  reset()
  close(serviceArea, 0.744)
  for (const [i, g] of model.levels.entries())
    for (const s of shafts) {
      const hit = (u: number, v: number) =>
        new T.Raycaster(
          world(...s.at(u, v), plates[i].z + 0.4),
          new T.Vector3(0, -1, 0),
        ).intersectObject(g.children[0], false).length > 0
      assert(!hit(0, 0))
      for (const sign of [-1, 1]) {
        assert(!hit(sign * 0.59, sign * 0.134))
        assert(hit(sign * 0.64, 0))
        assert(hit(0, sign * 0.17))
      }
      assert(!model.layout.clear(i, s.x, s.y, { ...layers, furniture: false }))
    }
})
test('Risers align across floors, fit the reservations and keep separate systems', () => {
  const all = model.services.runs
  for (const s of shafts) {
    for (const [j, k] of keys.entries()) {
      const info = systems[k]
      assert(Math.abs(info.u) + info.r < s.cutW / 2 && info.r < s.cutD / 2)
      for (const other of keys.slice(0, j)) {
        const b = systems[other]
        assert(Math.abs(b.u - info.u) > b.r + info.r)
      }
      const segments = all.filter((r) => r.riser && r.shaft === s.id && r.key === k)
      assert.equal(segments.length, ['water', 'waste'].includes(k) ? 4 : 5)
      for (const [i, r] of segments.entries()) {
        assert.equal(i, r.i)
        for (const [x, y] of r.pts) {
          const [cx, cy] = s.at(info.u, 0)
          close(x, cx)
          close(y, cy)
        }
        if (i)
          close(
            plates[i - 1].z + Math.max(...segments[i - 1].pts.map((p) => p[2])),
            plates[i].z + Math.min(...r.pts.map((p) => p[2])),
          )
      }
    }
  }
})
test('All enclosed destinations have air branches and gravity waste paths descend', () => {
  const { runs } = model.services
  for (const z of model.layout.zones.filter((z) => z.floor < 4 && !z.title.includes('terrace'))) {
    const legs = runs.filter((r) => r.i === z.floor)
    if (z.support === 'Restroom' || z.support === 'Service') {
      assert(
        legs.some((r) => r.key === 'extract' && r.from === z.title),
        z.title,
      )
      assert(!legs.some((r) => r.key === 'return' && r.from === z.title))
    } else {
      assert(
        legs.some((r) => r.key === 'supply' && r.to === z.title),
        z.title,
      )
      assert(
        legs.some((r) => r.key === 'return' && r.from === z.title),
        z.title,
      )
    }
  }
  for (const r of runs) {
    for (const [n, p] of r.pts.entries()) {
      assert(p.every(Number.isFinite))
      assert(Math.hypot(p[0], p[1]) > 8.19)
      if (r.key === 'waste' && n) assert(p[2] < r.pts[n - 1][2])
    }
  }
  for (const name of ['WC', 'Basin', 'Mop sink', 'Café sink']) {
    for (const key of ['water', 'waste']) {
      const branches = runs.filter((r) => r.key === key && (r.from === name || r.to === name))
      assert.equal(branches.length, name.includes('sink') ? 1 : 8)
    }
  }
})
test('A services cutaway restores the architectural model when closed', () => {
  model.services.set('extract')
  model.sync('exploded', layers, 1)
  for (const g of model.levels) {
    assert(!g.children[0].visible)
    assert(g.getObjectByName('System extract')!.visible)
    assert(!g.getObjectByName('System water')!.visible)
  }
  model.services.set('off')
  reset()
  for (const g of model.levels) {
    assert(g.children[0].visible)
    assert(!g.getObjectByName('System extract')!.visible)
    assert(g.getObjectByName('Service enclosures')!.visible)
  }
})
