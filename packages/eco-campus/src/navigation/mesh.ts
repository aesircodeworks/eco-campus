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

// Cells with shared edges only. Merge equal runs on consecutive rows into convex
// rectangles. Door strips and stair flights are replaced by explicit links.
export function raster(physics: CollisionData, body: Body, size: number, includeSite: boolean) {
  const polygons: Polygon[] = [],
    steps: Transition[] = []
  const grids = plates.map((p, floor) => {
    const fullSite = includeSite && floor === 0
    const x0 = fullSite ? west : -26,
      y0 = fullSite ? south : -26
    const width = Math.ceil(((fullSite ? east : 26) - x0) / size)
    const height = Math.ceil(((fullSite ? north : 26) - y0) / size)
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
    const sampleRow = (y: number) =>
      Array.from({ length: width + 1 }, (_, col) => {
        const x = x0 + col * size
        return walkable(x, y, ground(x, y))
      })
    let lower = sampleRow(y0)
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
      const y = y0 + row * size
      const upper = sampleRow(y + size)
      let start = -1,
        z = 0
      for (let col = 0; col <= width; col++) {
        const x = x0 + col * size
        const next = ground(x + size / 2, y + size / 2)
        const ok =
          col < width &&
          lower[col] &&
          lower[col + 1] &&
          upper[col] &&
          upper[col + 1] &&
          walkable(x + size / 2, y + size / 2, next)
        if (start >= 0 && (!ok || z !== next)) {
          const left = x0 + start * size
          const above = polygons[ids[(row - 1) * width + start]]
          let id: number
          if (above && above.min.x === left && above.max.x === x && above.min.z === z) {
            id = above.id
            above.max = point(x, y + size, z)
          } else {
            id = polygons.length
            polygons.push({
              id,
              floor: p.id,
              min: point(left, y, z),
              max: point(x, y + size, z),
              neighbors: [],
              region: -1,
            })
          }
          ids.fill(id, row * width + start, row * width + col)
          if (start > 0) join(ids[row * width + start - 1], id, left, y + size / 2)
          if (row > 0)
            for (let k = start; k < col; k++)
              join(ids[(row - 1) * width + k], id, x0 + (k + 0.5) * size, y)
          start = -1
        }
        if (ok && start < 0) {
          start = col
          z = next
        }
      }
      lower = upper
    }
    return { x0, y0, width, height, ids }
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
    const col = Math.floor((p.x - g.x0) / size),
      row = Math.floor((p.y - g.y0) / size)
    if (col < 0 || row < 0 || col >= g.width || row >= g.height) return
    const poly = polygons[g.ids[row * g.width + col]]
    if (poly && Math.abs(poly.min.z - p.z) < 0.27) return poly
  }
  return { polygons, regions, at, steps }
}
