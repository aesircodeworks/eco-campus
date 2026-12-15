import { pendants } from '../../../systems/lighting/lamps.js'
import { splitGuard, buildEscape } from '../../../safety/tower.js'
import { staircase } from './stairs.js'
import { atriumPosts, atriumRadius, slabDepth } from '../../structure/members.js'
import { shafts } from '../../../systems/plumbing/shafts.js'
import * as T from 'three'
import {
  Batch,
  group,
  matte,
  mesh,
  clay,
  porcelain,
  steel,
  stone,
  screen,
  ring,
  skin,
} from '../../../three/primitives.js'
import { edge, lift, liftStops, stair, type Layout } from '../../../spatial/collision/layout.js'
import { plates, polar, TAU } from '../../../core/site.js'

const seam = matte(0xc7c9c2),
  soffit = matte(0xd1d2cd)
const panes = new T.MeshPhongMaterial({
  color: 0xbed1d0,
  transparent: true,
  opacity: 0.25,
  side: T.DoubleSide,
  depthWrite: false,
  shininess: 38,
})
const height = 4.57

// The floor cut and the isolated view use the same outlines and tessellation.
export const curveSegments = 128
export function plateOpenings(i: number) {
  const center = new T.Shape()
  center.absarc(0, 0, plates[i].opening_radius, 0, TAU, true)
  if (!i) return [center]
  const { inner, outer, start, end } = stair
  const cut = new T.Shape()
  cut.absarc(0, 0, outer, end, start, true)
  cut.absarc(0, 0, inner, start, end, false)
  cut.closePath()
  return [center, cut]
}

function slab(level: T.Group, i: number, study: boolean) {
  const pl = plates[i],
    [x, y] = pl.center,
    thickness = slabDepth(i)
  const shape = new T.Shape()
  shape.absarc(x, y, pl.radius, 0, TAU, false)
  shape.holes.push(...plateOpenings(i))
  if (i && liftStops[i]) {
    const { x: u, y: v, w, d } = lift
    shape.holes.push(
      new T.Path(
        [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, -1],
        ].map(([a, b]) => new T.Vector2(u + (a * w) / 2, v + (b * d) / 2)),
      ),
    )
  }
  for (const s of shafts) {
    const corners = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([a, b]) => new T.Vector2(...s.at((a * s.cutW) / 2, (b * s.cutD) / 2)))
    shape.holes.push(new T.Path(corners))
  }
  const geo = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments })
  const obj = mesh(level, geo, porcelain)
  obj.position.z = -thickness
  obj.name = 'Plate ' + pl.id
  ring(level, stone, x, y, -thickness + 0.02, pl.radius - 0.045, 0.23, 0.085)
  if (i && study) splitGuard(level, i)
  else if (i) {
    ring(level, clay, x, y, 0.14, pl.radius, 0.18, 0.14)
    skin(level, screen, x, y, 0.14, pl.radius - 0.12, 0.9)
    ring(level, porcelain, x, y, 1.075, pl.radius - 0.065, 0.09, 0.08)
  }
  const floor = new Batch(level)
  // Fine recessed radial joints and two continuous bands around the gallery.
  for (let j = 0; j < 80; j++) {
    const a = (TAU * j) / 80,
      outer = edge(i, a) - 0.21
    const inner = 10.83
    if (Math.abs(Math.PI - a) > 0.16)
      floor.box(seam, ...polar(0, 0, (inner + outer) / 2, a), 0.001, outer - inner, 0.014, 0.003, a)
    if (i && !study) floor.post(clay, ...polar(x, y, pl.radius - 0.12, a), 0.12, 0.032, 0.93)
  }
  for (const r of [10.62, 10.78]) ring(level, seam, 0, 0, 0.005, r, 0.046, 0.005)
  floor.finish()
  const rim = group(level, 'Atrium rim')
  const posts = new Batch(rim)
  for (let j = 0; j < 110; j++) {
    const a = (j * TAU) / 110
    posts.post(stone, ...polar(0, 0, 8.11, a), 0.09, 0.03, 0.96)
  }
  ring(rim, stone, 0, 0, 0.15, 8.19, 0.19, 0.15)
  ring(rim, clay, 0, 0, 1.08, 8.16, 0.11, 0.075)
  skin(rim, panes, 0, 0, 0.1, 8.11, 0.945)
  posts.finish()
}
function walls(level: T.Group, i: number, layout: Layout) {
  const columns = new Batch(group(level, 'structure'))
  for (const a of atriumPosts) {
    const [x, y] = polar(0, 0, atriumRadius, a)
    columns.post(porcelain, x, y, 0, 0.145, height)
    columns.post(stone, x, y, 0, 0.193, 0.115)
    columns.post(stone, x, y, height - 0.19, 0.29, 0.19)
    layout.add(i, x, y, 0.3, 0.3, 0, 'fixed', undefined, height)
  }
  columns.finish()
  const overhead = group(level, 'overhead')
  const ceiling = new Batch(overhead)
  for (let j = 0; j < 112; j++) {
    const a = (j * TAU) / 112,
      r = Math.min(edge(i, a), edge(i + 1, a)) - 1.35
    const start =
      Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) < 0 ? 13.6 : Math.cos(a) > 0.83 ? 10.95 : 8.62
    if (r > start)
      ceiling.box(
        soffit,
        ...polar(0, 0, (start + r) / 2, a),
        height - 0.13,
        r - start,
        0.066,
        0.245,
        a,
      )
  }
  for (const r of [10.9, 11.04]) ring(overhead, porcelain, 0, 0, height - 0.27, r, 0.09, 0.1)
  const glow = new T.MeshBasicMaterial({ color: 0xfffaf0 })
  glow.name = 'Gallery pendant'
  for (const [x, y] of pendants) {
    ceiling.post(steel, x, y, 3.61, 0.013, 0.87)
    ceiling.post(stone, x, y, 3.57, 0.34, 0.105)
    ceiling.post(glow, x, y, 3.55, 0.314, 0.035)
  }
  ceiling.finish()
}
export function buildFrame(parent: T.Group, layout: Layout) {
  const building = group(parent, 'B01', true)
  const levels = plates.map((p, i) => {
    const level = group(building, p.id)
    level.position.z = p.z
    slab(level, i, layout.safetyStudy)
    for (const s of shafts) layout.add(i, s.x, s.y, s.width, s.depth, s.turn, 'fixed', s.id)
    if (i < 4) walls(level, i, layout)
    staircase(level, i)
    return level
  })
  if (layout.safetyStudy) buildEscape(levels)
  return levels
}
