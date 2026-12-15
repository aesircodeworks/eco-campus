import { lobbyX } from '@aesircodeworks/eco-campus/interactions'
import { createCampus } from '@aesircodeworks/eco-campus'
import {
  lift,
  liftStops,
  lastLift,
  stair,
  stairRadius as sr,
  stairApproach,
  floors,
  normalLayers,
} from '@aesircodeworks/eco-campus/spatial'
import { plates, polar, site, type Point } from '@aesircodeworks/eco-campus/core'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { writeCSV } from '../schedules/csv'
import { strict as assert } from 'node:assert'

const { layout } = createCampus()
const diameters = [0.5, 0.9, 1.2]
const ways = ['South · stair', 'South · lift', 'North · stair', 'North · lift']
const [south, north] = [site.thresholds.E01, site.thresholds.E08].map(
  (x) => x.xyz.slice(0, 2) as Point,
)
const low = polar(0, 0, sr, stair.start - stairApproach),
  high = polar(0, 0, sr, stair.end + stairApproach)
const west: Point = [lobbyX, 0]
const portals = [south, north, west, low, high]
const zones = layout.zones.map((z) => ({
  name: z.title,
  floor: z.floor,
  eye: z.eye,
  support: z.support,
}))
type Leg = { line: Point[]; why: string; available: number; length: number }
type Destinations = Record<string, Leg>
const paths: { floor: number; dia: number; origin: number; to: Destinations }[] = []
const distances = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const pitch = Number(process.argv[3] ?? 20),
  mid = 28 * pitch,
  width = 2 * mid + 1,
  grid = (x: number, y: number) =>
    Math.round(x * pitch) + mid + width * (Math.round(y * pitch) + mid)
const point = (q: number): Point => [
  ((q % width) - mid) / pitch,
  (Math.floor(q / width) - mid) / pitch,
]
// Clearance to oriented P03 footprints, inside face of railing and reserved stair sector.
function study(i: number) {
  const p = plates[i],
    obs = layout.obstacles[i].map((o) => ({ ...o }))
  const add = (x: number, y: number, w: number, d: number) =>
    obs.push({ x, y, dx: w / 2, dy: d / 2, kind: 'fixed', cos: 1, sin: 0 })
  if (liftStops[i]) {
    add(lift.x, 0, lift.w, lift.d)
    add(lift.x + lift.w / 2 + 0.1, 0, 0.2, 1.82)
  }
  function dist(x: number, y: number, o: (typeof obs)[number]) {
    const u = x - o.x,
      v = y - o.y
    return Math.hypot(
      Math.max(0, Math.abs(u * o.cos + v * o.sin) - o.dx),
      Math.max(0, Math.abs(v * o.cos - u * o.sin) - o.dy),
    )
  }
  function edges(x: number, y: number) {
    const radius = Math.hypot(x, y),
      angle = Math.atan2(y, x)
    const outside = p.radius - Math.hypot(x - p.center[0], y - p.center[1]) - (i ? 0.23 : 0)
    const rim = i ? outside : Math.max(outside, Math.min(22.8 - Math.abs(y), 2.45 - Math.abs(x)))
    const a = Math.min(stair.end, Math.max(stair.start, angle))
    const r = Math.min(stair.outer, Math.max(stair.inner, radius * Math.cos(angle - a)))
    return Math.min(
      rim,
      radius - 8.19,
      Math.hypot(x - r * Math.cos(a), y - r * Math.sin(a)) - 0.095,
    )
  }
  function clear(x: number, y: number) {
    let result = edges(x, y)
    for (const o of obs) {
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
  for (const dia of diameters) {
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
      assert(segment(start, point(center)))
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
      return (target: Point) => {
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
          assert(
            segment(pts[k], pts[b]),
            JSON.stringify([
              i,
              dia,
              k,
              b,
              pts[k],
              pts[b],
              clear(...pts[k]),
              clear(...pts[b]),
              field[grid(...pts[k])],
              field[grid(...pts[b])],
            ]),
          )
          length += distances(pts[k], pts[b])
          line.push(pts[b])
          k = b
        }
        return { line, why: '', available, length }
      }
    }
    // Extra physical check beyond the unchanged gallery viewpoint, 335 mm past the glass.
    if (i === 3 && dia === 1.2) {
      const meeting = zones.find((z) => z.floor === 3 && z.name === 'Meeting room 1')!
      assert(segment(meeting.eye, [12.2, 0]), 'Doorway clearance')
      for (const landing of [low, high])
        assert.equal(flood(landing)([12.2, 0]).why, '', 'L03 landing to inside entry')
    }
    for (const origin of i === 0 ? [0, 1] : liftStops[i] ? [2, 4] : [4]) {
      const route = flood(portals[origin])
      const to: Destinations = {}
      if (i === 0) to.lift = route(west)
      if (i < 4) to.stair = route(low)
      zones.forEach((z, id) => {
        if (z.floor === i) to[id] = route(z.eye)
      })
      paths.push({ floor: i, dia, origin, to })
    }
  }
}
for (let i = 0; i < 5; i++) study(i)

const arc = Array.from({ length: 51 }, (_, j) =>
  polar(
    0,
    0,
    sr,
    stair.start - stairApproach + ((stair.end - stair.start + 2 * stairApproach) * j) / 50,
  ),
)
for (let i = 0; i < 4; i++) {
  const at = { x: low[0], y: low[1], z: plates[i].z }
  for (const q of arc) {
    layout.advance(at, q[0] - at.x, q[1] - at.y, normalLayers)
    assert(Math.hypot(at.x - q[0], at.y - q[1]) < 1e-5)
  }
  assert.equal(at.z, plates[i + 1].z)
}
// The CSV and plan viewer use the same sequence of horizontal legs.
// A lift trip to the garden has a west-to-east transfer on L03.
const trips = ways.map((_, mode) =>
  zones.map(({ floor }, id) => {
    const liftTo = mode % 2 ? Math.min(floor, lastLift) : 0
    const legs = []
    for (let f = 0; f <= floor; f++) {
      if (f > 0 && f < liftTo) continue
      const source = f === 0 ? Math.floor(mode / 2) : f === liftTo ? 2 : 4
      const key = f === floor ? id : f === 0 && liftTo ? 'lift' : 'stair'
      legs.push({ f, source, key })
    }
    return legs
  }),
)
const data = {
  trips,
  zones,
  paths,
  diameters,
  ways,
  arc,
  portals,
  floors: floors.map((f, i) => ({ ...f, ...plates[i] })),
}
const filename = process.argv[2] || 'dist/routes.json'
const output = dirname(filename)
mkdirSync(output, { recursive: true })
writeFileSync(
  filename,
  JSON.stringify(data, (_, v) => (typeof v === 'number' ? +v.toFixed(5) : v)),
)
const rows: (string | number)[][] = [
  [
    'Entry',
    'Transfer',
    'Diameter (m)',
    'Level',
    'Viewpoint',
    'Plan result',
    'Limiting segment',
    'Clearance radius at viewpoint (m)',
  ],
]
for (const d of diameters)
  for (const entrance of [0, 1])
    for (const up of [4, 2]) {
      const missed: string[] = []
      for (const [id, z] of zones.entries()) {
        if (!z.floor && up === 2) continue // No vertical transfer for ground destinations.
        let reason = '',
          issue = '',
          available = 0
        const mode = entrance * 2 + (up === 4 ? 0 : 1)
        for (const { f: i, source, key } of trips[mode][id]) {
          const p = paths.find((p) => p.floor === i && p.dia === d && p.origin === source)!
          const leg = p.to[key]
          if (leg.why && !reason) {
            reason = leg.why === 'grid' ? 'No path found' : 'Tight endpoint'
            issue = plates[i].id
            missed.push(z.name)
          }
          available = leg.available
        }
        rows.push([
          entrance ? 'E08 North' : 'E01 South',
          z.floor
            ? up === 4
              ? 'East stair'
              : z.floor > lastLift
                ? 'West lift to L03 + east stair'
                : 'West lift'
            : 'Same level',
          d,
          plates[z.floor].id,
          z.name,
          reason || 'Plan linked',
          issue,
          available,
        ])
      }
      console.log(d, ways[entrance * 2 + (up === 4 ? 0 : 1)], 'missed', missed)
      assert.deepEqual(missed, [])
    }
writeCSV(output, 'Route-Checks', rows)
