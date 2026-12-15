import data from '../../assets/geometry/EC-MP-X01.json' with { type: 'json' }
import { site } from '../core/site.js'

export const expansionPlan = data
export type ZoneId = keyof typeof expansionPlan.zones
export type FootprintId = keyof typeof expansionPlan.footprints
export type LocationId = ZoneId | FootprintId

export function dimensions(rect: number[]) {
  const [west, south, east, north] = rect
  return { x: (west + east) / 2, y: (south + north) / 2, width: east - west, depth: north - south }
}

// Keep chainage analytic on the forum arc, including when the viewer scrubs backwards.
export function journey(...sections: { points: number[][]; arcLength?: number }[]) {
  const points: number[][] = []
  const distances: number[] = []
  let length = 0
  for (const { points: segment, arcLength } of sections) {
    segment.forEach(([x, y], i) => {
      const prev = points.at(-1)
      if (prev) {
        const d = Math.hypot(x - prev[0], y - prev[1])
        if (d < 1e-7) return
        length += i && arcLength ? arcLength / (segment.length - 1) : d
      }
      points.push([x, y])
      distances.push(length)
    })
  }
  function at(metres: number) {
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
export const journeys = {
  visitor: journey({ points: T1.xy }, P01, forum, P03),
  resident: journey({ points: R1.xy }, ...north),
  freight: journey({ points: S3.xy }, { points: S4.xy }, ...north),
  field: journey({ points: T2.xy }),
}
export type JourneyId = keyof typeof journeys
