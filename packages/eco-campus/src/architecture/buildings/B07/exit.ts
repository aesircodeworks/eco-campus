import { polar, site, type XYZ } from '../../../core/site.js'

// One exit-only connection to the existing P05 vertex at 20 degrees.
// The approach follows the outside of B07 at grade and never touches P12.
const dome = site.allocations.B07
const [x, y] = dome.entry
const axis = Math.atan2(dome.y - y, dome.x - x)
const at = (r: number, a: number): XYZ => [...polar(dome.x, dome.y, r, a), 0]
const [east, north] = site.paths.P05.points[20]
export const gardenExit = {
  width: 2.4,
  points: [
    at(dome.radius, axis),
    at(12.6, axis),
    ...Array.from({ length: 9 }, (_, i) => at(12.6, ((22 - 15 * i) * Math.PI) / 180)),
    [east, north, 0] as XYZ,
  ],
} as const
