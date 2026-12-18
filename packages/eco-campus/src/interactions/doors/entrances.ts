import { rise, wallPoint } from '../../spatial/collision/layout.js'
import { assertStep } from '../../core/validation.js'
import { TAU, type Point } from '../../core/site.js'

// The wrap-around pair at the east terrace is one opening across the angle origin.
export const bayCount = 96
const openings: [string, string, number, number, number][] = [
  ['E01', 'South entrance', 0, 70, 4],
  ['E08', 'North entrance', 0, 22, 4],
  ['D11', 'East terrace', 1, 95, 2],
  ['D12', 'North terrace', 1, 23, 2],
  ['D13', 'South terrace', 1, 71, 2],
  ['D21', 'Northwest terrace', 2, 33, 2],
  ['D22', 'Southwest terrace', 2, 67, 2],
  ['D23', 'Southeast terrace', 2, 74, 2],
]
export const bayPoint = (i: number, k: number) => wallPoint(i, (k * TAU) / bayCount)
export const entrances = openings.map(([id, name, floor, first, count]) => {
  const [ax, ay] = bayPoint(floor, first),
    [bx, by] = bayPoint(floor, first + count)
  const width = Math.hypot(bx - ax, by - ay)
  const angle = Math.atan2(by - ay, bx - ax)
  const c = Math.cos(angle),
    s = Math.sin(angle)
  // Recess D13 at the shallow edge of L01, keeping the original two bay endpoints.
  const recess = id === 'D13' ? 1.25 : 0
  const x = (ax + bx) / 2 - s * recess,
    y = (ay + by) / 2 + c * recess
  // Local +X follows the chord. +Y points into the building.
  const at = (u: number, v: number): Point => [x + c * u - s * v, y + s * u + c * v]
  const local = (px: number, py: number): Point => [
    (px - x) * c + (py - y) * s,
    (py - y) * c - (px - x) * s,
  ]
  const pairs = floor ? 2 : 1
  const clear = floor ? Math.floor((((width - 0.09) * 2) / 3) * 100) / 100 : 2.6
  const height = floor ? 2.45 : 2.8
  return {
    id,
    name,
    floor,
    first,
    count,
    x,
    y,
    width,
    angle,
    at,
    local,
    pairs,
    clear,
    height,
    recess,
  }
})
export type Entrance = (typeof entrances)[number]
export const openingBay = (floor: number, k: number) =>
  entrances.some((d) => d.floor === floor && (k - d.first + bayCount) % bayCount < d.count)

export class Slide {
  progress = 0
  requested = false
  open() {
    this.requested = true
  }
  close() {
    this.requested = false
  }
  get fraction() {
    const t = this.progress
    return t * t * (3 - 2 * t)
  }
  get state() {
    if (this.progress === 1) return 'Open'
    if (this.progress === 0) return 'Closed'
    return this.requested ? 'Opening' : 'Closing'
  }
  advance(dt: number) {
    assertStep(dt)
    const before = this.progress
    this.progress = Math.max(0, Math.min(1, before + dt / (this.requested ? 0.88 : -1.15)))
    return this.progress !== before
  }

  offset(halfWidth: number, track: number, pairs: number) {
    return (halfWidth / pairs) * (track + 0.5 + (pairs - track) * this.fraction)
  }
}

export class Door extends Slide {
  private dwell = 0
  held = false
  override open() {
    this.held = true
    super.open()
  }
  override close() {
    this.held = false
    this.dwell = 0
    super.close()
  }
  constructor(readonly spec: Entrance) {
    super()
  }
  get gap() {
    return this.spec.clear * this.fraction
  }
  update(dt: number, walk?: { x: number; y: number; z: number }, manual = false) {
    assertStep(dt)
    const d = this.spec
    if (walk) {
      const [u, v] = d.local(walk.x, walk.y)
      const near =
        Math.abs(walk.z - rise * d.floor) < 0.45 &&
        Math.abs(u) < d.clear / 2 + 0.55 &&
        Math.abs(v) < (d.floor ? 1.55 : 2.45)
      this.dwell = near ? 1.15 : Math.max(0, this.dwell - dt)
      this.requested = this.held || this.dwell > 0
    } else {
      this.dwell = 0
      if (!manual) this.requested = this.held
    }
    return this.advance(dt)
  }
  // Use the actual moving edge of the leading panel for each walking substep.
  blocks(x: number, y: number, z: number) {
    const d = this.spec
    if (Math.abs(z - rise * d.floor) > 0.45 || this.progress === 1) return false
    const [u, v] = d.local(x, y)
    return Math.abs(v) < 0.32 && Math.abs(u) < d.width / 2 && Math.abs(u) + 0.217 > this.gap / 2
  }
}
