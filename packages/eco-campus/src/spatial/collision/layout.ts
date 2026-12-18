import { serviceArea } from '../../systems/plumbing/shafts.js'
import { clearance } from '../../core/clearance.js'
import {
  plates,
  site,
  polar,
  canStand,
  grade,
  width,
  depth,
  type Point,
  type LayerState,
} from '../../core/site.js'

export const floors = [
  { name: 'Lobby & café', short: 'Lobby' },
  { name: 'Coworking', short: 'Work' },
  { name: 'Design studios', short: 'Studio' },
  { name: 'Offices & meetings', short: 'Office' },
  { name: 'Roof garden', short: 'Roof' },
]
export const rad = Math.PI / 180
export const steps = 28
export const stair = { inner: 8.36, outer: 10.46, start: -0.54, end: 0.54 }
export const lift = { x: -12, y: 0, w: 2.36, d: 2.68 }
export const liftStops = plates.filter((p) => p.id !== 'RF')
export const lastLift = liftStops.length - 1
export const rise = plates[1].z - plates[0].z
const tread = (stair.end - stair.start) / (steps + 3)
export const stepAngle = (n: number) => stair.start + tread * (n + (n >= steps / 2 ? 3 : 0))
export const stairRadius = (stair.inner + stair.outer) / 2
export const stairApproach = 0.094
export function stairHeight(a: number) {
  if (a < stair.start) return 0
  let n = 1
  while (n < steps && a >= stepAngle(n)) n++
  return (n * rise) / steps
}
const stairArea = 0.5 * (stair.outer ** 2 - stair.inner ** 2) * (stair.end - stair.start)
export const coreArea = (i: number) =>
  i === 0 ? 0 : stairArea + (liftStops[i] ? lift.w * lift.d : 0)
export const netArea = (i: number) =>
  Math.PI * (plates[i].radius ** 2 - plates[i].opening_radius ** 2) - coreArea(i) - serviceArea
export function edge(i: number, a: number) {
  const {
    radius,
    center: [x, y],
  } = plates[i]
  return (
    x * Math.cos(a) +
    y * Math.sin(a) +
    Math.sqrt(radius ** 2 - (x * Math.sin(a) - y * Math.cos(a)) ** 2)
  )
}
export const facadeRadius = (i: number, a: number) => Math.min(edge(i, a), edge(i + 1, a)) - 0.86
export const wallPoint = (i: number, a: number) => polar(0, 0, facadeRadius(i, a), a)
export interface Zone {
  id: string
  spaceIdentifier: string
  /** The original title remains the frozen drawing and route label. */
  spaceName: string
  referenceCode: string
  floor: number
  title: string
  detail: string
  x: number
  y: number
  z: number
  angle: number
  eye: Point
  radius: number
  support?: 'Restroom' | 'Storage' | 'Service'
  /** Preserve coordinated air terminals when a room's centre moves. */
  serviceAnchor?: Point
  depthOffset?: number
  size?: Point
  doorway?: Point
  aim?: Point
}
export type Obstacle = {
  x: number
  y: number
  dx: number
  dy: number
  cos: number
  sin: number
  owner?: string
  height?: number
  kind: 'fixed' | 'furniture' | 'greenery'
}
export function collisionMap(safetyStudy = false) {
  const obstacles: Obstacle[][] = floors.map(() => [])
  const zones: Zone[] = []
  const moving: ((x: number, y: number, z: number) => boolean)[] = []
  function add(
    i: number,
    x: number,
    y: number,
    w: number,
    d: number,
    a = 0,
    kind: Obstacle['kind'] = 'fixed',
    owner?: string,
    height?: number,
  ) {
    obstacles[i].push({
      x,
      y,
      dx: w / 2,
      dy: d / 2,
      cos: Math.cos(a),
      sin: Math.sin(a),
      kind,
      owner,
      height,
    })
  }
  function clear(
    i: number,
    x: number,
    y: number,
    flags: LayerState,
    radius: number = clearance.radius,
  ) {
    for (const o of obstacles[i]) {
      if ((o.kind === 'furniture' && !flags.furniture) || (o.kind === 'greenery' && !flags.trees))
        continue
      const u = x - o.x,
        v = y - o.y
      if (
        Math.abs(u * o.cos + v * o.sin) < o.dx + radius &&
        Math.abs(v * o.cos - u * o.sin) < o.dy + radius
      )
        return false
    }
    return true
  }
  // At either landing, use the closest continuous stair flight to the previous feet position.
  // No side entry to a flight and no crossing the open atrium or terrace rails.
  function surface(
    x: number,
    y: number,
    previous: number,
    flags: LayerState,
    radius: number = clearance.radius,
  ): number | null {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(previous)) return null
    const extra = radius - clearance.radius
    const r = Math.hypot(x, y),
      a = Math.atan2(y, x)
    if (r < site.tree.open_radius + clearance.atrium + extra || !canStand(x, y, flags.trees, extra))
      return null
    const i = Math.min(plates.length - 1, Math.max(0, Math.round(previous / rise)))
    if (
      liftStops[i] &&
      Math.abs(x - lift.x) < lift.w / 2 + clearance.shaft + extra &&
      Math.abs(y - lift.y) < lift.d / 2 + clearance.shaft + extra
    )
      return null
    if (a >= stair.start && a <= stair.end && r < stair.outer + clearance.stair + extra) {
      if (r < stair.inner + 0.22 + extra || r > stair.outer - 0.22 - extra) return null
      const elevation = stairHeight(a)
      const flight = Math.round((previous - elevation) / rise)
      const next = flight * rise + elevation
      return flight >= 0 && flight < 4 && Math.abs(next - previous) < 0.26 ? next : null
    }
    if (i && r > edge(i, a) - 0.43 - extra) return null
    if (!clear(i, x, y, flags, radius)) return null
    const z = i ? plates[i].z : grade(x, y)
    return Math.abs(previous - z) < 0.27 ? z : null
  }
  function advance(
    at: { x: number; y: number; z: number },
    dx: number,
    dy: number,
    flags: LayerState,
  ) {
    if (![at.x, at.y, at.z, dx, dy].every(Number.isFinite))
      throw new RangeError('Expected finite movement coordinates')
    const distance = Math.hypot(dx, dy)
    if (distance > Math.hypot(width, depth))
      throw new RangeError('Displacement exceeds the site diagonal')
    const count = Math.max(1, Math.ceil(distance / 0.095))
    for (let k = 0; k < count; k++) {
      const u = dx / count,
        v = dy / count
      for (const [mx, my] of [
        [u, v],
        [u, 0],
        [0, v],
      ]) {
        if (!mx && !my) continue
        const z = surface(at.x + mx, at.y + my, at.z, flags)
        if (z === null || moving.some((blocks) => blocks(at.x + mx, at.y + my, z))) continue
        at.x += mx
        at.y += my
        at.z = z
        break
      }
    }
  }
  return { safetyStudy, obstacles, zones, add, clear, surface, advance, moving }
}
export type Layout = ReturnType<typeof collisionMap>
export const normalLayers: LayerState = {
  dome: false,
  trees: true,
  people: true,
  labels: true,
  facade: true,
  furniture: true,
}
