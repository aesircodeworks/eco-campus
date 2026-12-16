import { plates, type Point } from '../core/site.js'
import type { Campus } from '../index.js'
import { floorField, head, lobby, threshold, westLink, approach } from '../safety/index.js'
import { liftStops, type Obstacle } from '../spatial/collision/layout.js'
import { overlap } from './access.js'

export const layouts = {
  empty: 'Unoccupied',
  seated: 'Occupied',
  pulled: 'Chairs out',
  cart: 'Cleaning cart',
  arrival: 'Shared arrival',
  staged: 'Staged arrival',
}
export type LayoutId = keyof typeof layouts
export const cleaningCart = { width: 0.68, length: 1.12 }
const chair = (o: Obstacle) =>
  o.kind === 'furniture' && o.dy === 0.28 && (o.dx === 0.29 || o.dx === 0.265)
function box(at: Point, w: number, d: number, owner: string): Obstacle {
  return { x: at[0], y: at[1], dx: w / 2, dy: d / 2, sin: 0, cos: 1, kind: 'fixed', owner }
}
export function occupancy(c: Campus, floor: number, id: LayoutId, diameter = 0.5) {
  if (!plates[floor] || !Object.hasOwn(layouts, id) || ![0.5, 0.9].includes(diameter))
    throw RangeError('Unknown floor, layout or probe')
  const obstacles = c.layout.obstacles[floor]
  const seats: Obstacle[] = [],
    moving: Obstacle[] = []
  const layout = obstacles.map((o) => {
    if (!chair(o) || id === 'empty') return o
    const delta = id === 'pulled' ? 0.42 : 0
    const seat = {
      ...o,
      x: o.x + o.sin * delta,
      y: o.y - o.cos * delta,
      dx: Math.max(0.33, o.dx),
      dy: 0.36,
    }
    seats.push(seat)
    return seat
  })
  const conflicts = seats.filter((o) => layout.some((b) => b !== o && overlap(o, b)))
  const from: Point[] = floor
    ? [head, westLink(floor).inside]
    : [threshold('E01'), threshold('E08')]
  if (id === 'staged') {
    if (!floor) {
      for (const y of [-19.75, 19.75]) moving.push(box([1.66, y], 0.54, 0.5, 'Waiting pocket'))
    } else if (floor < 4)
      moving.push(box([lobby[0], lobby[1] + 1.68], 0.55, 0.56, 'Waiting pocket'))
  }
  if (id === 'cart') {
    const loc: Point = floor ? [from[1][0] + 0.18, from[1][1]] : [0.16, -20.58]
    moving.push(box(loc, cleaningCart.width, cleaningCart.length, 'Cleaning cart'))
  }
  if (id === 'arrival') {
    if (floor === 0)
      for (const side of [-1, 1])
        for (const x of [-0.35, 0.35])
          for (const y of [20.55, 19.72]) {
            moving.push(
              box([x, y * side], 0.54, 0.5, side < 0 ? 'Visitor arrival' : 'Resident arrival'),
            )
          }
    else {
      const [x, y] = floor === 4 ? head : lobby
      for (const dy of [-0.42, 0.42]) moving.push(box([x, y + dy], 0.55, 0.56, 'Arrival group'))
    }
  }
  const all = layout.concat(moving)
  const field = floorField(
    { ...c.layout, obstacles: c.layout.obstacles.map((r, i) => (i === floor ? all : r)) },
    floor,
    12,
    c.physics.portals,
  )
  const profile = field.profile(diameter)
  const starting = floor && diameter === 0.9 ? [lobby] : from
  const restricted = diameter === 0.9 && !liftStops[floor]
  const entries = restricted
    ? []
    : starting.map((point, i) => {
        const trace = profile.flood(point)
        const label =
          floor === 0
            ? i
              ? 'E08'
              : 'E01'
            : diameter === 0.9
              ? 'Lift'
              : i
                ? 'West stair'
                : 'East stair'
        const link = floor && i ? westLink(floor) : undefined
        const approachOK = link ? profile.segment(point, [link.x, link.y]) : true
        return { point, trace, label, approachOK }
      })
  const zones = c.layout.zones
    .filter((z) => z.floor === floor)
    .map((z) => {
      const alternatives = entries.map((e) => {
        const leg = e.trace(z.eye)
        const ok = !leg.why && e.approachOK
        const block = leg.why === 'origin' ? e.point : z.eye
        const why = ok
          ? ''
          : !e.approachOK
            ? 'Bridge approach'
            : leg.why === 'origin' || leg.why === 'target'
              ? field.limiter(...block)
              : 'No continuous route'
        return { name: e.label, ok, why, length: ok ? leg.length : 0, line: ok ? leg.line : [] }
      })
      const best = alternatives.filter((a) => a.ok).sort((a, b) => a.length - b.length)[0]
      return { id: z.id, title: z.title, at: z.eye, alternatives, best }
    })
  const clear = zones.filter((z) => z.best).length
  const gates = floor
    ? []
    : (['E01', 'E08'] as const).map((g) => {
        const start = approach(g)
        const end = c.physics.portals.find((p) => p.id === g)!
        const u = Math.cos(end.yaw),
          v = Math.sin(end.yaw)
        const intervals = moving
          .flatMap((o) => {
            const x = o.x - end.center.x,
              y = o.y - end.center.y
            const along = x * u + y * v,
              across = y * u - x * v
            const half = o.dx * Math.abs(u) + o.dy * Math.abs(v)
            if (Math.abs(across) > o.dy * Math.abs(u) + o.dx * Math.abs(v) + 0.05) return []
            return [[Math.max(-end.width / 2, along - half), Math.min(end.width / 2, along + half)]]
          })
          .filter(([a, b]) => a < b)
          .sort((a, b) => a[0] - b[0])
        let left = -end.width / 2,
          margin = 0
        for (const [a, b] of intervals) {
          margin = Math.max(margin, a - left)
          left = Math.max(left, b)
        }
        margin = Math.max(margin, end.width / 2 - left)
        return { id: g, path: start, width: end.width, residual: margin }
      })
  return {
    id,
    floor,
    diameter,
    seats,
    conflicts,
    moving,
    zones,
    clear,
    restricted,
    gates,
    alternatives: zones.flatMap((z) => z.alternatives).filter((a) => a.ok).length,
  }
}
export type Occupancy = ReturnType<typeof occupancy>
