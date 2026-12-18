import { floorField, type Leg } from '@aesircodeworks/eco-campus/safety'
import { lobbyX } from '@aesircodeworks/eco-campus/interactions'
import { createCampus } from '@aesircodeworks/eco-campus'
import {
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
type Destinations = Record<string, Leg>
const paths: { floor: number; dia: number; origin: number; to: Destinations }[] = []
const pitch = Number(process.argv[3] ?? 20)
function study(i: number) {
  const field = floorField(layout, i, pitch)
  for (const dia of diameters) {
    const { segment, flood } = field.profile(dia)
    // Check the full crossing from the gallery to 335 mm past the glass.
    if (i === 3 && dia === 1.2) {
      const meeting = zones.find((z) => z.floor === 3 && z.name === 'Meeting room 1')!
      assert(
        segment([11.35, 0], meeting.eye) && segment(meeting.eye, [12.2, 0]),
        'Doorway clearance',
      )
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
