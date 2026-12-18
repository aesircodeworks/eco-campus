import {
  siteIdentity,
  zoneIdentities,
  requireZoneIdentity,
  resolveZoneIdentity,
  type ZoneIdentity,
} from '../core/site-zones.js'
import data from '../../assets/geometry/EC-MP-X01.json' with { type: 'json' }
import { site } from '../core/site.js'
import { freezeData } from '../core/register.js'
import { assertXY } from '../core/validation.js'

export const expansionPlan = freezeData(data)
export type ZoneId = keyof typeof expansionPlan.zones
export type FootprintId = keyof typeof expansionPlan.footprints
export type LocationId = ZoneId | FootprintId

export type SiteZone = ZoneIdentity &
  Readonly<{
    legacyName: string
    rect: readonly number[]
    area_m2: number
  }>

const byIdentifier: Record<string, SiteZone> = Object.create(null)
for (const [key, drawing] of Object.entries(data.zones)) {
  const zone = requireZoneIdentity(key)
  if (zone.legacyKey !== key) throw Error('Unexpected Zone drawing key ' + key)
  byIdentifier[zone.identifier] = Object.freeze({
    ...zone,
    legacyName: drawing.name,
    rect: Object.freeze([...drawing.rect]),
    area_m2: drawing.area_m2,
  })
}
if (Object.keys(byIdentifier).length !== Object.keys(zoneIdentities).length)
  throw Error('Missing Zone drawing')

export const siteZones: Readonly<Record<string, SiteZone>> = Object.freeze(byIdentifier)
const allZones = Object.values(siteZones)

export function resolveZone(key: string): SiteZone | undefined {
  const zone = resolveZoneIdentity(key)
  return zone && siteZones[zone.identifier]
}

export function findZonesByName(name: string) {
  return allZones.filter((z) => z.name === name || z.legacyName === name)
}

function contains([west, south, east, north]: readonly number[], x: number, y: number) {
  return x >= west && x <= east && y >= south && y <= north
}

const footprintKeys = Object.keys(data.footprints) as FootprintId[]
/** Horizontal drawing hit only. A Level additionally needs a matching elevation. */
export function footprintAt(x: number, y: number) {
  return footprintKeys.find((key) => contains(data.footprints[key].rect, x, y))
}

/** EC-LOCAL plan bounds. Forest outside the registered Zone rectangles has Site identity only. */
export function siteAt(x: number, y: number) {
  return contains(data.frame.extent_xy, x, y) ? siteIdentity : undefined
}

export function zoneAt(x: number, y: number) {
  return allZones.find((zone) => contains(zone.rect, x, y))
}

export function dimensions(rect: readonly number[]) {
  const [west, south, east, north] = rect
  return { x: (west + east) / 2, y: (south + north) / 2, width: east - west, depth: north - south }
}

// Keep chainage analytic on the forum arc, including when the viewer scrubs backwards.
export function journey(
  ...sections: { points: readonly (readonly number[])[]; arcLength?: number }[]
) {
  const points: number[][] = []
  const distances: number[] = []
  let length = 0
  for (const { points: segment, arcLength } of sections) {
    if (arcLength !== undefined && (!Number.isFinite(arcLength) || arcLength <= 0))
      throw new RangeError('Expected a positive finite arc length')
    segment.forEach(([x, y], i) => {
      assertXY(x, y)
      const prev = points.at(-1)
      if (prev) {
        const d = Math.hypot(x - prev[0], y - prev[1])
        if (d < 1e-7) return
        length += i && arcLength ? arcLength / (segment.length - 1) : d
        if (!Number.isFinite(length)) throw new RangeError('Invalid journey length')
      }
      points.push([x, y])
      distances.push(length)
    })
  }
  if (points.length < 2) throw new RangeError('A journey needs at least two distinct points')
  function at(metres: number) {
    if (!Number.isFinite(metres)) throw new RangeError('Invalid journey distance')
    const target = Math.max(0, Math.min(metres, length))
    const i = Math.max(
      1,
      distances.findIndex((d) => d >= target),
    )
    const t = (target - distances[i - 1]) / (distances[i] - distances[i - 1])
    const [x, y] = points[i - 1]
    return [x + (points[i][0] - x) * t, y + (points[i][1] - y) * t]
  }
  return { points, distances, length, at }
}
const { T1, T2, R1, J1, S3, S4 } = data.paths
const { P01, P02, P03, P13 } = site.paths
const {
  center: [cx, cy],
  radius,
} = P02.parameters
const forum = {
  points: Array.from({ length: 97 }, (_, i) => [
    cx + radius * Math.sin((i * Math.PI) / 96),
    cy - radius * Math.cos((i * Math.PI) / 96),
  ]),
  arcLength: Math.PI * radius,
}
const north = [{ points: J1.xy }, P13]
export const journeys = freezeData({
  visitor: journey({ points: T1.xy }, P01, forum, P03),
  resident: journey({ points: R1.xy }, ...north),
  freight: journey({ points: S3.xy }, { points: S4.xy }, ...north),
  field: journey({ points: T2.xy }),
})
export type JourneyId = keyof typeof journeys
