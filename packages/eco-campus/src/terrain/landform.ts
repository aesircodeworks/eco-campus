import * as T from 'three'
import { group, matte, mesh } from '../three/primitives.js'
import { expansionPlan as plan, type ZoneId } from '../expansion/plan.js'
import { walkNetwork, levels } from './network.js'
import { projectOnSpan } from './projection.js'
import { assertXY } from '../core/validation.js'

export const seasonalLevels = { low: -1.38, high: -0.36 }
export const streamX = (y: number) =>
  -209 + 21 * Math.sin(0.033 * y + 0.86) + 7 * Math.sin(0.057 * y)
const gaussian = (x: number, y: number) => Math.exp(-x * x - y * y)
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const pads = Object.values(plan.footprints)
const edges = walkNetwork
  .filter((p) => p.id !== 'visitor')
  .map((p) => ({
    p,
    x0: Math.min(p.a[0], p.b[0]) - 21,
    x1: Math.max(p.a[0], p.b[0]) + 21,
    y0: Math.min(p.a[1], p.b[1]) - 21,
    y1: Math.max(p.a[1], p.b[1]) + 21,
  }))
export function clearance(x: number, y: number, [a, b, c, d]: readonly number[]) {
  return Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d))
}
// A fictional pair of forest ridges and a meandering lowland. No geographic survey is implied.
function sculpt(x: number, y: number) {
  const core = clearance(x, y, plan.zones.C.rect)
  if (core === 0) return -0.04
  const ridge =
    17 * gaussian((x + 251) / 88, (y - 145) / 100) +
    12 * gaussian((x - 90) / 166, (y - 230) / 52) +
    15 * gaussian((x - 242) / 95, (y + 101) / 127) +
    9 * gaussian((x + 118) / 66, (y + 215) / 67) +
    6 * gaussian((x + 276) / 63, (y + 84) / 131)
  let z =
    2.3 +
    ridge +
    1.1 * Math.cos(y * 0.078 + x * 0.033) +
    0.75 * Math.sin(x * 0.062 - y * 0.046) +
    0.42 * Math.sin(x * 0.14 + y * 0.16)
  const basin = gaussian((y + 43) / 39, 0),
    pool = gaussian((y + 176) / 27, 0)
  const channel = Math.hypot(
    (x - streamX(y)) / (12 + 28 * basin + 23 * pool),
    Math.max(0, y - 58, -220 - y) / 17,
  )
  z = Math.min(z, -1.99 + 1.95 * channel ** 2)
  for (const [id, zone] of Object.entries(plan.zones)) {
    if (id === 'C') continue
    const h = levels[id as ZoneId]
    const d = clearance(x, y, zone.rect)
    const g = h - (id === 'V' ? 0.86 : 0.32) + 0.16 * Math.cos(x * 0.21 + y * 0.18)
    z = Math.min(z, g + Math.pow(d / 8, 1.62))
  }
  for (const { p, x0, x1, y0, y1 } of edges) {
    if (x < x0 || x > x1 || y < y0 || y > y1) continue
    const q = projectOnSpan(p, x, y)
    const d = Math.max(0, q.distance - p.width / 2 - 2)
    const dip = p.access === 'Service' ? 0.42 : 1.22 + 0.48 * Math.sin(x * 0.07 + y * 0.03)
    z = Math.min(z, q.z - dip + 0.05 * d * d)
  }
  // Shallow swale below the covered visitor approach.
  const swale = Math.hypot((x + 36) / 35, (y + 114 + 5 * Math.sin(x * 0.09)) / 6)
  z = Math.min(z, -1.84 + swale * swale)
  for (const p of pads) {
    const dist = clearance(x, y, p.rect)
    if (dist < 5) {
      const h = levels[p.zone as ZoneId] - (p.zone === 'V' ? 0.92 : 0.24)
      z = Math.min(z, h + 0.1 * dist * dist)
    }
  }
  return Math.max(-2.08, -0.04 + (z + 0.04) * ease(core / 13))
}

const [west, south, east, north] = plan.frame.extent_xy
const step = 2,
  cols = (east - west) / step + 1,
  rows = (north - south) / step + 1
// Sample the same triangle as the renderer when placing each tree or pier.
export function surface() {
  const heights = new Float32Array(cols * rows)
  const values: number[] = [],
    triangles: number[] = [],
    walls: number[] = []
  let min = Infinity,
    max = -Infinity
  const side = (a: number, b: number) => {
    const ax = values[a * 3],
      ay = values[a * 3 + 1],
      bx = values[b * 3],
      by = values[b * 3 + 1]
    walls.push(
      ax,
      ay,
      heights[a],
      bx,
      by,
      heights[b],
      ax,
      ay,
      -2.35,
      bx,
      by,
      heights[b],
      bx,
      by,
      -2.35,
      ax,
      ay,
      -2.35,
    )
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = west + i * step,
        y = south + j * step,
        k = j * cols + i
      const z = sculpt(x, y)
      values.push(x, y, z)
      heights[k] = z
      min = Math.min(z, min)
      max = Math.max(z, max)
      if (i && (j === 0 || j === rows - 1)) side(k - 1, k)
      if (j && (i === 0 || i === cols - 1)) side(k - cols, k)
      if (i && j && clearance(x - 1, y - 1, plan.zones.C.rect) > 0)
        triangles.push(k - cols - 1, k - cols, k, k - cols - 1, k, k - 1)
    }
  function heightAt(x: number, y: number) {
    assertXY(x, y)
    const col = Math.max(0, Math.min(cols - 1, (x - west) / step)),
      row = Math.max(0, Math.min(rows - 1, (y - south) / step))
    const i = Math.min(cols - 2, Math.floor(col)),
      j = Math.min(rows - 2, Math.floor(row)),
      k = j * cols + i
    const u = col - i,
      v = row - j
    return (
      heights[k] * (1 - Math.max(u, v)) +
      heights[k + cols + 1] * Math.min(u, v) +
      (u > v ? heights[k + 1] * (u - v) : heights[k + cols] * (v - u))
    )
  }
  const ground = new T.Group()
  ground.name = 'Relief'
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(values, 3))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  const land = mesh(ground, geo, matte(0xe0e2d9), false)
  const cut = new T.BufferGeometry()
  cut.setAttribute('position', new T.Float32BufferAttribute(walls, 3))
  cut.computeVertexNormals()
  const wall = mesh(ground, cut, matte(0xe5e4dd), false)
  wall.material.side = T.DoubleSide
  const contours = group(ground, 'Two metre contours')
  const isolines: number[] = []
  for (let i = 0; i < triangles.length; i += 3) {
    const ids = triangles.slice(i, i + 3)
    const z = ids.map((k) => heights[k])
    for (let l = 2 * Math.ceil(Math.min(...z) / 2); l <= Math.max(...z); l += 2) {
      for (let n = 0; n < 3; n++) {
        const a = ids[n],
          b = ids[(n + 1) % 3]
        if (heights[a] < l === heights[b] < l) continue
        const t = (l - heights[a]) / (heights[b] - heights[a])
        for (let axis = 0; axis < 2; axis++)
          isolines.push(values[3 * a + axis] * (1 - t) + values[3 * b + axis] * t)
        isolines.push(l + 0.055)
      }
    }
  }
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', new T.Float32BufferAttribute(isolines, 3))
  contours.add(
    new T.LineSegments(
      lines,
      new T.LineBasicMaterial({ color: 0x52796b, opacity: 0.64, transparent: true }),
    ),
  )
  contours.visible = false
  const water = group(ground, 'Seasonal water')
  // Water planes intersect the sculpted banks. They are independent of B01's tanks.
  for (const [x, y, w, d] of [
    [-209, -81, 152, 316],
    [-42, -119, 100, 44],
  ]) {
    const pool = mesh(
      water,
      new T.PlaneGeometry(w, d),
      new T.MeshPhongMaterial({ color: 0x9fbfc1, shininess: 32 }),
      false,
    )
    pool.position.set(x, y, 0)
  }
  function season(wet: boolean) {
    water.position.z = wet ? seasonalLevels.high : seasonalLevels.low
  }
  season(true)
  return { ground, land, water, contours, heightAt, season, min, max }
}
