import type { NavigationTransition } from './register.js'
import { plates, grade, west, south, east, north, site } from '../core/site.js'
import { clearance } from '../core/clearance.js'
import { lift, liftStops, stair } from '../spatial/collision/layout.js'
import { point, type Position } from '../spatial/world.js'
import { type Body, type CollisionData } from '../physics/index.js'

export type Polygon = {
  id: number
  floor: string
  min: Position
  max: Position
  neighbors: number[]
  region: number
}
export type Transition = {
  transition?: NavigationTransition
  kind: 'door' | 'stairs' | 'elevator' | 'step'
  id: string
  from: number
  to: number
  entry: Position
  exit: Position
  stepFree: boolean
}
export type BuildOptions = { body?: Body; cellSize?: number; includeSite?: boolean }

// Shared axis breaks keep adjacent cells aligned where the fine building
// grid meets the wider site grid. Explicit resolutions remain uniform.
function axis(min: number, max: number, size: number, outer: number) {
  const edges: number[] = []
  function add(from: number, to: number, step: number) {
    for (let i = 0; i < Math.ceil((to - from) / step); i++) edges.push(from + i * step)
  }
  if (size === outer) add(min, max, size)
  else {
    add(min, -26, outer)
    add(-26, 26, size)
    add(26, max, outer)
  }
  edges.push(max)
  return edges
}

function cell(edges: number[], value: number) {
  if (!(value >= edges[0] && value < edges[edges.length - 1])) return -1
  let low = 0,
    high = edges.length - 1
  while (high - low > 1) {
    const mid = (low + high) >>> 1
    if (edges[mid] <= value) low = mid
    else high = mid
  }
  return low
}

// A corner of a rotated obstacle or a circular rim can cross a cell without
// covering any of its five samples. Scan only cells in each obstacle's bounds.
function blockedCells(
  xs: number[],
  ys: number[],
  floor: number,
  body: Body,
  shapes: ReturnType<CollisionData['staticShapes']>,
  portals: CollisionData['portals'],
) {
  const width = xs.length - 1
  const mask = new Uint8Array(width * (ys.length - 1))
  const level = plates[floor]
  const radius = body.radius
  const extra = radius - clearance.radius
  function mark(
    x: number,
    y: number,
    rx: number,
    ry: number,
    overlaps: (u: number, v: number, hx: number, hy: number) => boolean,
  ) {
    const first = cell(xs, Math.max(xs[0], x - rx))
    const bottom = cell(ys, Math.max(ys[0], y - ry))
    if (first < 0 || bottom < 0) return
    for (let j = bottom; j < ys.length - 1 && ys[j] < y + ry; j++) {
      const hy = (ys[j + 1] - ys[j]) / 2
      for (let i = first; i < width && xs[i] < x + rx; i++) {
        const hx = (xs[i + 1] - xs[i]) / 2
        if (overlaps(xs[i] + hx - x, ys[j] + hy - y, hx, hy)) mask[j * width + i] = 1
      }
    }
  }
  function box(x: number, y: number, dx: number, dy: number, yaw: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const absCos = Math.abs(c),
      absSin = Math.abs(s)
    // The scan bounds cover the two grid axes. Test both obstacle axes too.
    mark(
      x,
      y,
      dx * absCos + dy * absSin,
      dx * absSin + dy * absCos,
      (u, v, hx, hy) =>
        Math.abs(u * c + v * s) < dx + hx * absCos + hy * absSin &&
        Math.abs(v * c - u * s) < dy + hx * absSin + hy * absCos,
    )
  }
  function disc(x: number, y: number, r: number) {
    mark(
      x,
      y,
      r,
      r,
      (u, v, hx, hy) =>
        Math.max(0, Math.abs(u) - hx) ** 2 + Math.max(0, Math.abs(v) - hy) ** 2 < r * r,
    )
  }
  for (const { center, size, yaw } of shapes.boxes) {
    if (Math.abs(center.z - size.z / 2 - level.z) < 1e-6)
      box(center.x, center.y, size.x / 2 + radius, size.y / 2 + radius, yaw)
  }
  for (const { center, size, yaw } of shapes.ceilings) {
    if (level.z < center.z + size.z / 2 && level.z + body.height > center.z - size.z / 2)
      box(center.x, center.y, size.x / 2 + radius, size.y / 2 + radius, yaw)
  }
  for (const p of portals)
    if (p.floor === level.id) box(p.center.x, p.center.y, p.width / 2 + radius, radius + 0.1, p.yaw)
  if (liftStops[floor])
    box(
      lift.x,
      lift.y,
      lift.w / 2 + clearance.shaft + extra,
      lift.d / 2 + clearance.shaft + extra,
      0,
    )
  disc(0, 0, site.tree.open_radius + clearance.atrium + extra)
  // Stair travel uses links. Find the point of the cell inside the stair sector
  // nearest the origin, including where a radial edge meets the outer arc.
  const reach = stair.outer + clearance.stair + Math.max(0, extra)
  const lowerSlope = Math.tan(-stair.start)
  const upperSlope = Math.tan(stair.end)
  mark(0, 0, reach, reach, (u, v, hx, hy) => {
    const y = Math.max(0, Math.abs(v) - hy)
    const x = Math.max(u - hx, y / (v < 0 ? lowerSlope : upperSlope))
    return x <= u + hx && x * x + y * y < reach * reach
  })
  for (const b of shapes.footprints) disc(b.x, b.y, b.radius + clearance.footprint + extra)
  for (const t of shapes.trunks) disc(t.x, t.y, clearance.trunk + extra)
  for (const slab of shapes.slabs)
    if (slab.center.z > level.z && level.z + body.height > slab.center.z - slab.depth)
      disc(slab.center.x, slab.center.y, slab.radius + radius)
  return mask
}

// Cells with shared edges only. Merge equal runs on consecutive rows into convex
// rectangles. Door strips and stair flights are replaced by explicit links.
export function raster(
  physics: CollisionData,
  body: Body,
  size: number,
  includeSite: boolean,
  outerSize = size,
) {
  const polygons: Polygon[] = [],
    steps: Transition[] = []
  const shapes = physics.staticShapes()
  const grids = plates.map((p, floor) => {
    const fullSite = includeSite && floor === 0
    const xs = fullSite ? axis(west, east, size, outerSize) : axis(-26, 26, size, size)
    const ys = fullSite ? axis(south, north, size, outerSize) : axis(-26, 26, size, size)
    const width = xs.length - 1,
      height = ys.length - 1
    const ids = new Int32Array(width * height).fill(-1)
    const blocked = blockedCells(xs, ys, floor, body, shapes, physics.portals)
    const ground = (x: number, y: number) => (floor ? p.z : grade(x, y))
    function walkable(x: number, y: number, z: number) {
      if (floor && Math.hypot(x - p.center[0], y - p.center[1]) > p.radius) return false
      return physics.clear(point(x, y, z), body, true)
    }
    const sampleRow = (y: number) => xs.map((x) => walkable(x, y, ground(x, y)))
    let lower = sampleRow(ys[0])
    const connected = new Set<string>()
    function join(a: number, b: number, midX: number, midY: number) {
      if (a < 0 || b < 0 || a === b) return
      const key = Math.min(a, b) + ':' + Math.max(a, b)
      if (connected.has(key)) return
      connected.add(key)
      const u = polygons[a],
        v = polygons[b]
      if (u.min.z === v.min.z) {
        u.neighbors.push(b)
        v.neighbors.push(a)
      } else if (Math.abs(u.min.z - v.min.z) <= 0.27) {
        steps.push({
          kind: 'step',
          id: 'grade:' + key,
          from: a,
          to: b,
          entry: point(midX, midY, u.min.z),
          exit: point(midX, midY, v.min.z),
          stepFree: false,
        })
      }
    }
    for (let row = 0; row < height; row++) {
      const y = ys[row],
        top = ys[row + 1],
        midY = (y + top) / 2
      const upper = sampleRow(top)
      let start = -1,
        z = 0
      for (let col = 0; col <= width; col++) {
        const x = xs[col],
          midX = col < width ? (x + xs[col + 1]) / 2 : x
        const next = ground(midX, midY)
        const ok =
          col < width &&
          !blocked[row * width + col] &&
          lower[col] &&
          lower[col + 1] &&
          upper[col] &&
          upper[col + 1] &&
          walkable(midX, midY, next)
        if (start >= 0 && (!ok || z !== next)) {
          const left = xs[start]
          const above = polygons[ids[(row - 1) * width + start]]
          let id: number
          if (above && above.min.x === left && above.max.x === x && above.min.z === z) {
            id = above.id
            above.max = point(x, top, z)
          } else {
            id = polygons.length
            polygons.push({
              id,
              floor: p.id,
              min: point(left, y, z),
              max: point(x, top, z),
              neighbors: [],
              region: -1,
            })
          }
          ids.fill(id, row * width + start, row * width + col)
          if (start > 0) join(ids[row * width + start - 1], id, left, midY)
          if (row > 0)
            for (let k = start; k < col; k++)
              join(ids[(row - 1) * width + k], id, (xs[k] + xs[k + 1]) / 2, y)
          start = -1
        }
        if (ok && start < 0) {
          start = col
          z = next
        }
      }
      lower = upper
    }
    return { xs, ys, width, ids }
  })
  let regions = 0
  for (const poly of polygons) {
    if (poly.region >= 0) continue
    const stack = [poly.id]
    poly.region = regions
    while (stack.length) {
      const current = polygons[stack.pop()!]
      for (const id of current.neighbors)
        if (polygons[id].region < 0) {
          polygons[id].region = regions
          stack.push(id)
        }
    }
    regions++
  }
  function at(p: Position): Polygon | undefined {
    const g = grids[p.z < 0 ? 0 : plates.findIndex((l) => Math.abs(p.z - l.z) < 0.27)]
    if (!g) return
    const col = cell(g.xs, p.x),
      row = cell(g.ys, p.y)
    if (col < 0 || row < 0) return
    const poly = polygons[g.ids[row * g.width + col]]
    if (poly && Math.abs(poly.min.z - p.z) < 0.27) return poly
  }
  return { polygons, regions, at, steps }
}
