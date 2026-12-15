import { westLink, west } from './escape.js'
import { plates, type Point } from '../core/site.js'
import { lift, liftStops, stair, type Layout } from '../spatial/collision/layout.js'
import type { Portal } from '../physics/index.js'
export type Leg = { line: Point[]; why: string; available: number; length: number }
const distances = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
// Shared with the P03.11 horizontal route audit. Each flood is local to one plate.
// Only the safety study adds fully open door leaves to the original footprint set.
export function floorField(
  layout: Layout,
  i: number,
  pitch: number,
  portals: readonly Portal[] = [],
) {
  if (!Number.isInteger(pitch) || pitch < 4 || pitch > 60 || !plates[i])
    throw new RangeError('Invalid floor or grid density')
  const mid = 28 * pitch,
    width = 2 * mid + 1,
    grid = (x: number, y: number) =>
      Math.round(x * pitch) + mid + width * (Math.round(y * pitch) + mid)
  const point = (q: number): Point => [
    ((q % width) - mid) / pitch,
    (Math.floor(q / width) - mid) / pitch,
  ]
  // Clearance to oriented P03 footprints, inside face of railing and reserved stair sector.

  const p = plates[i],
    obs = layout.obstacles[i].map((o) => ({ ...o }))
  const add = (x: number, y: number, w: number, d: number) =>
    obs.push({ x, y, dx: w / 2, dy: d / 2, kind: 'fixed', cos: 1, sin: 0 })
  const liftIndex = obs.length
  if (liftStops[i]) {
    add(lift.x, 0, lift.w, lift.d)
    add(lift.x + lift.w / 2 + 0.1, 0, 0.2, 1.82)
  }
  for (const p of portals) {
    if (p.floor !== plates[i].id) continue
    const cos = Math.cos(p.yaw),
      sin = Math.sin(p.yaw)
    const dx = p.width / (4 * p.tracks)
    for (const side of [-1, 1]) {
      const offset = side * (p.width / 2 + dx)
      obs.push({
        x: p.center.x + offset * cos,
        y: p.center.y + offset * sin,
        dx,
        dy: 0.06,
        cos,
        sin,
        kind: 'fixed',
        owner: p.id,
      })
    }
  }
  function dist(x: number, y: number, o: (typeof obs)[number]) {
    const u = x - o.x,
      v = y - o.y
    return Math.hypot(
      Math.max(0, Math.abs(u * o.cos + v * o.sin) - o.dx),
      Math.max(0, Math.abs(v * o.cos - u * o.sin) - o.dy),
    )
  }
  const link = i > 0 && layout.safetyStudy ? westLink(i) : undefined
  function edges(x: number, y: number) {
    const radius = Math.hypot(x, y),
      angle = Math.atan2(y, x)
    const outside = p.radius - Math.hypot(x - p.center[0], y - p.center[1]) - (i ? 0.23 : 0)
    const rim = i ? outside : Math.max(outside, Math.min(22.8 - Math.abs(y), 2.45 - Math.abs(x)))
    const a = Math.min(stair.end, Math.max(stair.start, angle))
    const r = Math.min(stair.outer, Math.max(stair.inner, radius * Math.cos(angle - a)))
    return Math.min(
      link
        ? Math.max(
            rim,
            Math.min(west.width / 2 - Math.abs(y - link.y), x - link.x + 1.5, link.x + 2.5 - x),
          )
        : rim,
      radius - 8.19,
      Math.hypot(x - r * Math.cos(a), y - r * Math.sin(a)) - 0.095,
    )
  }
  function clear(x: number, y: number, boarding = false) {
    let result = edges(x, y)
    for (const o of obs) {
      // The open, aligned car is the sole case in which the free-walk
      // exclusion around the empty shaft is replaced by a portal check.
      if (boarding && liftStops[i] && (o === obs[liftIndex] || o === obs[liftIndex + 1])) continue
      if (Math.abs(x - o.x) > o.dx + o.dy + result || Math.abs(y - o.y) > o.dx + o.dy + result)
        continue
      result = Math.min(result, dist(x, y, o))
    }
    return result
  }
  const field = new Float32Array(width ** 2)
  for (let k = 0; k < field.length; k++) field[k] = edges(...point(k))
  for (const o of obs) {
    const w = Math.abs(o.cos) * o.dx + Math.abs(o.sin) * o.dy + 1.5,
      h = Math.abs(o.sin) * o.dx + Math.abs(o.cos) * o.dy + 1.5
    for (let y = Math.floor((o.y - h) * pitch); y <= Math.ceil((o.y + h) * pitch); y++)
      for (let x = Math.floor((o.x - w) * pitch); x <= Math.ceil((o.x + w) * pitch); x++) {
        const k = x + mid + width * (y + mid)
        field[k] = Math.min(field[k], dist(x / pitch, y / pitch, o))
      }
  }
  function profile(dia: number) {
    const r = dia / 2
    function segment(a: Point, b: Point) {
      const n = Math.max(1, Math.ceil(distances(a, b) * pitch))
      for (let j = 0; j <= n; j++) {
        const x = a[0] + ((b[0] - a[0]) * j) / n,
          y = a[1] + ((b[1] - a[1]) * j) / n
        if (clear(x, y) < r + distances(a, b) / (2 * n)) return false
      }
      return true
    }
    function flood(start: Point) {
      const from = new Int32Array(width ** 2),
        queue = new Int32Array(width ** 2)
      const center = grid(...start)
      if (!segment(start, point(center)))
        return (target: Point) => ({
          line: [] as Point[],
          why: 'origin',
          available: clear(...target),
          length: 0,
        })
      queue[0] = center
      from[center] = -1
      for (let j = 0, size = 1; j < size; j++) {
        const k = queue[j]
        for (const v of [k + 1, k - 1, k - width, k + width]) {
          if (!from[v] && field[v] >= r + 0.501 / pitch) {
            from[v] = k
            queue[size++] = v
          }
        }
      }
      return (target: Point): Leg => {
        let end = grid(...target)
        const available = +clear(...target).toFixed(3)
        const failure = (why: string) => ({ line: [], why, available, length: 0 })
        if (available < r) return failure('endpoint')
        if (!from[end] || !segment(point(end), target)) {
          const candidates: number[] = []
          for (let x = -4; x <= 4; x++)
            for (let y = -4; y <= 4; y++) {
              const v = end + x + y * width
              if (from[v]) candidates.push(v)
            }
          const adjacent = candidates
            .sort((a, b) => distances(point(a), target) - distances(point(b), target))
            .find((k) => segment(point(k), target))
          if (!adjacent) return failure('grid')
          end = adjacent
        }
        const pts: Point[] = [target]
        for (let k = end; k !== -1; k = from[k]) pts.push(point(k))
        pts.push(start)
        pts.reverse()
        const line = [start]
        let length = 0
        for (let k = 0; k < pts.length - 1;) {
          let b = k + 1
          for (let probe = k + 2; probe < pts.length; probe += 4) {
            if (!segment(pts[k], pts[probe])) break
            b = probe
          }
          if (segment(pts[k], target)) b = pts.length - 1
          if (!segment(pts[k], pts[b])) throw new Error('Discontinuous route on ' + p.id)
          length += distances(pts[k], pts[b])
          line.push(pts[b])
          k = b
        }
        return { line, why: '', available, length }
      }
    }
    return { segment, flood }
  }
  function limiter(x: number, y: number, boarding = false) {
    const distance = clear(x, y, boarding)
    const o = obs.find(
      (box, index) =>
        !(boarding && liftStops[i] && (index === liftIndex || index === liftIndex + 1)) &&
        dist(x, y, box) === distance,
    )
    if (!o) return 'a floor edge or stair reserve'
    const what =
      o.kind === 'greenery' ? 'planting' : o.kind === 'fixed' ? 'fixed geometry' : 'furniture'
    return o.owner ? what + ' at ' + o.owner : what
  }
  return { clear, limiter, profile }
}
