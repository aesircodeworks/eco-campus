import {
  expansionPlan as plan,
  journey,
  journeys as original,
  type ZoneId,
} from '../expansion/plan.js'
import type { XYZ } from '../core/site.js'
import { freezeData, type Frozen } from '../core/register.js'
import { assertXY } from '../core/validation.js'
import { projectOnSpan } from './projection.js'

// Heights refer to the top of the deck, in EC-LOCAL metres. The P01 paving remains at zero.
export const levels: Readonly<Record<ZoneId, number>> = Object.freeze({
  C: 0,
  A: 1.52,
  B: 0.82,
  V: 2.2,
  S: 0.4,
  E: 0.4,
  F: 0.4,
  W: 1.52,
})
export const lanes = freezeData({
  resident: { x: -1.5, width: 1.8 },
  freight: { x: 1, width: 2.8 },
} as const)
const paths = plan.paths
const residential = paths.R1.xy.slice(0, -1).concat([[lanes.resident.x, 82]])
const supply = paths.S4.xy.slice(0, -2).concat([
  [lanes.freight.x, 95],
  [lanes.freight.x, 82],
])
const approach = (lane: keyof typeof lanes) => [82, 70, 60, 22].map((y) => [lanes[lane].x, y])

export const terrainJourneys = freezeData({
  visitor: original.visitor,
  field: original.field,
  resident: journey({ points: residential }, { points: approach('resident') }),
  freight: journey({ points: paths.S3.xy }, { points: supply }, { points: approach('freight') }),
})
export type JourneyKey = keyof typeof terrainJourneys
const unit = (x: number) => Math.max(0, Math.min(x, 1))
// The freight approach and the receiving ramp cross the same northings at different heights.
export function deckLevel(
  key: Exclude<JourneyKey, 'freight'> | keyof typeof plan.paths,
  y: number,
  x?: number,
): number
export function deckLevel(key: string, y: number, x: number): number
export function deckLevel(key: string, y: number, x?: number) {
  if (!Number.isFinite(y) || (x !== undefined && !Number.isFinite(x)))
    throw new RangeError('Invalid deck coordinates')
  if (key === 'freight') {
    if (x === undefined) throw new RangeError('Freight deck height requires x')
    key = x <= lanes.freight.x + 0.001 ? 'S4' : 'S3'
  }
  if (key === 'visitor' || key === 'T1') return levels.A * unit((-90 - y) / 76)
  if (key === 'field' || key === 'T2' || key === 'B3') return levels.B
  if (key === 'resident' || key === 'R1') return levels.V * unit((y - 82) / 71)
  if (key === 'S4') return levels.S * unit((y - 82) / 13)
  if (key === 'S3') return levels.S + (levels.A - levels.S) * unit((95 - y) / 103)
  if (key === 'A3' || key === 'W4' || key === 'S7' || key === 'S8') return levels.A
  if (/^(D|L|R)/.test(key)) return levels.V
  return levels.S
}

type Corridor = { id: string; xy: readonly (readonly number[])[]; width: number; access: string }
const corridors: Corridor[] = Object.entries(paths)
  .filter(([id]) => id !== 'J1')
  .map(([id, p]) => ({
    id,
    xy: id === 'R1' ? residential : id === 'S4' ? supply : p.xy,
    width: p.width_m,
    access: p.access,
  }))
for (const id of ['resident', 'freight'] as const) {
  corridors.push({
    id,
    xy: approach(id),
    width: lanes[id].width,
    access: id === 'freight' ? 'Service' : 'Resident',
  })
}
// Carry the visitor through the P01 south entrance and around the forum, never across the bowl.
corridors.push({
  id: 'visitor',
  xy: original.visitor.points.slice(paths.T1.xy.length - 1),
  width: 4,
  access: 'Public',
})

type MutableSpan = {
  id: string
  a: XYZ
  b: XYZ
  width: number
  access: string
  length: number
  grade: number
  /** Two adjacent triangles making up a sloped walkable strip. */
  vertices: [XYZ, XYZ, XYZ, XYZ]
  neighbors: number[]
}
export type Span = Frozen<MutableSpan>

function makeNetwork() {
  // Split lanes at every spur. Junctions such as the gauge and the house paths
  // fall inside a long segment and would otherwise have no graph connection.
  const nodes = corridors.flatMap((c) => c.xy)
  const spans: MutableSpan[] = []
  const links = new Map<string, number[]>()
  for (const { id, xy, width, access } of corridors)
    for (let i = 1; i < xy.length; i++) {
      const [x, y] = xy[i - 1],
        [u, v] = xy[i]
      const length = Math.hypot(u - x, v - y),
        dx = (u - x) / length,
        dy = (v - y) / length
      const chain = [0, length]
      for (const [px, py] of nodes) {
        const pos = (px - x) * dx + (py - y) * dy
        if (pos > 1e-6 && pos < length - 1e-6 && Math.abs((px - x) * dy - (py - y) * dx) < 1e-6)
          chain.push(pos)
      }
      chain.sort((a, b) => a - b)
      const point = (s: number): XYZ => [
        x + dx * s,
        y + dy * s,
        deckLevel(id, y + dy * s, x + dx * s),
      ]
      const corner = ([px, py, z]: XYZ, side: number): XYZ => {
        const u = px - (dy * side * width) / 2,
          v = py + (dx * side * width) / 2
        return [u, v, id === 'T1' ? deckLevel(id, v, u) : z]
      }
      for (let k = 1; k < chain.length; k++) {
        const len = chain[k] - chain[k - 1]
        if (len < 1e-6) continue
        const a = point(chain[k - 1]),
          b = point(chain[k])
        const index = spans.length
        const span: MutableSpan = {
          id,
          a,
          b,
          width,
          access,
          length: len,
          grade: (b[2] - a[2]) / len,
          vertices: [corner(a, 1), corner(a, -1), corner(b, -1), corner(b, 1)],
          neighbors: [],
        }
        for (const p of [a, b]) {
          const key = p.map((n) => Math.round(n * 1e5)).join(',')
          const incident = links.get(key) ?? []
          for (const j of incident) {
            span.neighbors.push(j)
            spans[j].neighbors.push(index)
          }
          incident.push(index)
          links.set(key, incident)
        }
        spans.push(span)
      }
    }
  return spans
}
export const walkNetwork: readonly Span[] = freezeData(makeNetwork())
export function nearest(span: Span, x: number, y: number) {
  assertXY(x, y)
  if (
    !Number.isFinite(span.length) ||
    span.length <= 0 ||
    !span.a.every(Number.isFinite) ||
    !span.b.every(Number.isFinite)
  )
    throw new RangeError('Invalid deck span')
  return projectOnSpan(span, x, y)
}

// Constrain a step to its connected deck and a margin from the rails. Substeps prevent
// teleporting through corners, over gaps, or from the resident lane into the cart lane.
export function stepOnDeck(
  index: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius = 0.32,
) {
  if (
    !walkNetwork[index] ||
    ![x, y, dx, dy, radius].every(Number.isFinite) ||
    radius < 0 ||
    Math.hypot(dx, dy) > 20
  )
    throw new RangeError('Invalid deck step')
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.18))
  let z = 0
  for (let i = 0; i < count; i++) {
    const tx = x + dx / count,
      ty = y + dy / count
    let best = Infinity,
      closest = Infinity,
      hit = index,
      sx = x,
      sy = y
    for (const n of [index, ...walkNetwork[index].neighbors]) {
      const p = walkNetwork[n]
      const u = (p.b[0] - p.a[0]) / p.length,
        v = (p.b[1] - p.a[1]) / p.length
      const half = p.width / 2 - radius - 0.12
      if (half < 0) continue
      const s = Math.min(p.length, Math.max(0, (tx - p.a[0]) * u + (ty - p.a[1]) * v))
      const h = Math.min(half, Math.max(-half, (ty - p.a[1]) * u - (tx - p.a[0]) * v))
      const a = p.a[0] + s * u - h * v,
        b = p.a[1] + s * v + h * u
      const dist = Math.hypot(a - tx, b - ty)
      // At a bend both rectangles can contain the step. Follow the nearer centreline
      // so a change of grade takes effect as soon as we turn onto the ramp.
      if (dist + 1e-8 < best || (Math.abs(dist - best) < 1e-8 && Math.abs(h) < closest - 1e-8)) {
        best = dist
        closest = Math.abs(h)
        sx = a
        sy = b
        hit = n
        z = p.id === 'T1' ? deckLevel('T1', b, a) : p.a[2] + s * p.grade
      }
    }
    if (!Number.isFinite(best)) throw new RangeError('Insufficient deck width')
    index = hit
    x = sx
    y = sy
  }
  return { index, x, y, z }
}
