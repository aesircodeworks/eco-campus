import { plates, site, type Point, type XYZ } from '../core/site.js'
import { rise } from '../spatial/collision/layout.js'

// EC-LOCAL. A bridge starts on solid slab. All four join a common landing
// outside P05. The grade spur terminates on the actual P01 path centreline.
export const west = {
  width: 1.8,
  going: 0.3,
  risers: 14,
  near: -36.1,
  far: -40,
  landing: 2,
  north: 11.3,
  south: 9.5,
  axis: 10.4,
  discharge: site.paths.P05.points.find(([x, y]) => x < -27 && y < 9.6)! as Point,
}
export const eastBay = (i: number): Point => [i === 1 ? 7.95 : 6.95, 8.12]
export const westBay: Point = [-32.65, 12.15]
export const bayTurn = ([x, y]: Point): Point => [x, y - 1.25]
export const bayCorners = ([x, y]: Point): Point[] => [
  [x - 0.6, y - 0.4],
  [x + 0.6, y - 0.4],
  [x + 0.6, y + 0.4],
  [x - 0.6, y + 0.4],
]
export const westDoor = (i: number, k: number) => (i === 1 || i === 3) && (k === 45 || k === 46)
export function westLink(i: number) {
  const p = plates[i]
  const y = [0, 2.2, 6.25, 1.96, 0][i]
  const rim = (v: number) => p.center[0] - Math.sqrt(p.radius ** 2 - (v - p.center[1]) ** 2)
  const x = rim(y)
  // Follow the terrace gap at L02. The other three bridges clear the
  // projecting L02 plate vertically, with no intermediate supports on it.
  const inside: Point = [x + 1.5, y]
  const line: Point[] = [inside, [x, y], [-25.9, y], [-30, west.axis], [-32.65, west.axis]]
  return { inside, line, x, y, rim }
}

export function descent(level: number) {
  const { near, far, landing, north, south, axis, discharge } = west
  const x = near + landing / 2,
    u = far - landing / 2
  const z = plates[level].z,
    h = z - rise / 2,
    lower = z - rise
  const line: XYZ[] = [
    [x, axis, z],
    [x, north, z],
    [near, north, z],
    [far, north, h],
    [u, north, h],
    [u, south, h],
    [far, south, h],
    [near, south, lower],
    [x, south, lower],
  ]
  if (level === 1) line.push([-32.65, south, 0], [...discharge, 0])
  else line.push([x, axis, lower])
  return line
}
export function length(line: (Point | XYZ)[]) {
  return line
    .slice(1)
    .reduce(
      (sum, q, i) =>
        sum + Math.hypot(q[0] - line[i][0], q[1] - line[i][1], (q[2] ?? 0) - (line[i][2] ?? 0)),
      0,
    )
}
