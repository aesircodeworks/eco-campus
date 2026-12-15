import { plates, grade, west, south, east, north } from '../core/site.js'
import { stair } from '../spatial/collision/layout.js'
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
  const grids = plates.map((p, floor) => {
    const fullSite = includeSite && floor === 0
    const xs = fullSite ? axis(west, east, size, outerSize) : axis(-26, 26, size, size)
    const ys = fullSite ? axis(south, north, size, outerSize) : axis(-26, 26, size, size)
    const width = xs.length - 1,
      height = ys.length - 1
    const ids = new Int32Array(width * height).fill(-1)
    const portals = physics.portals.filter((d) => d.floor === p.id)
    const ground = (x: number, y: number) => (floor ? p.z : grade(x, y))
    function walkable(x: number, y: number, z: number) {
      if (floor && Math.hypot(x - p.center[0], y - p.center[1]) > p.radius) return false
      const angle = Math.atan2(y, x)
      if (angle >= stair.start && angle <= stair.end && Math.hypot(x, y) < stair.outer + 0.2)
        return false
      const at = point(x, y, z)
      if (!physics.clear(at, body, true)) return false
      for (const door of portals) {
        const u = x - door.center.x,
          v = y - door.center.y
        if (Math.abs(u) > door.width + 1 || Math.abs(v) > door.width + 1) continue
        const c = Math.cos(door.yaw),
          s = Math.sin(door.yaw)
        if (
          Math.abs(u * c + v * s) < door.width / 2 + body.radius &&
          Math.abs(v * c - u * s) < body.radius + 0.1
        )
          return false
      }
      return true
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
