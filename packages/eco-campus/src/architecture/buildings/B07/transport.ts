import { polar, type Point } from '../../../core/site.js'
import { carrier, domePlan, domeSeats } from './index.js'
import { parking } from './layout.js'

export type CarrierPose = { center: Point; angle: number }
type Rect = CarrierPose & { depth: number; width: number }

const handlerBack = carrier.handlerOffset + carrier.handlerDepth / 2
const cart = (pose: CarrierPose): Rect => ({ ...pose, depth: carrier.depth, width: carrier.width })
function handling(pose: CarrierPose): Rect {
  // Include the handler and the space to reach the pedal at the full chair width.
  const front = carrier.depth / 2
  return {
    angle: pose.angle,
    center: polar(...pose.center, (front - handlerBack) / 2, pose.angle),
    width: carrier.width,
    depth: handlerBack + front,
  }
}

export function corners({ center, angle, depth, width }: Rect) {
  return [-1, 1].flatMap((s) =>
    [-s, s].map((t) =>
      polar(...polar(...center, (s * depth) / 2, angle), (t * width) / 2, angle + Math.PI / 2),
    ),
  )
}

// Project both oriented rectangles on their four possible separating axes.
// A positive result is a conservative lower bound on edge clearance.
export function separation(a: Rect, b: Rect) {
  const radius = (box: Rect, axis: number) =>
    (box.depth * Math.abs(Math.cos(box.angle - axis)) +
      box.width * Math.abs(Math.sin(box.angle - axis))) /
    2
  return Math.max(
    ...[a.angle, b.angle].flatMap((angle) =>
      [angle, angle + Math.PI / 2].map(
        (axis) =>
          Math.abs(
            (a.center[0] - b.center[0]) * Math.cos(axis) +
              (a.center[1] - b.center[1]) * Math.sin(axis),
          ) -
          radius(a, axis) -
          radius(b, axis),
      ),
    ),
  )
}

const bank = domeSeats.map(({ id, at, angle }) => ({
  id,
  angle,
  center: polar(...at, carrier.postOffset, angle),
}))
const bays = parking.map(({ id, at }) => ({ id, angle: Math.PI / 2, center: at }))
// Start with the chair released for accessible seating. Fill the last row
// from its centre out so that the two northernmost chairs can still withdraw.
const order = ['E1', 'W6', 'E2', 'W5', 'W4', 'E3', 'E4', 'W1', 'E6', 'W2', 'E5', 'W3']
const origin: Point = [0, 0]
const entry: Rect = {
  center: [0, -(domePlan.radius + domePlan.stage) / 2],
  angle: Math.PI / 2,
  width: domePlan.aisle,
  depth: domePlan.radius - domePlan.stage,
}

// The handler walks in from E07, facing the rack for the final approach.
// On release, retrace the bay approach on foot. Reserve room for a full
// turn at each bend but never require a turn between adjacent racks.
function serviceApproach(points: Point[], chairs: CarrierPose[]) {
  const turns = Math.hypot(carrier.handlerWidth, carrier.handlerDepth)
  const envelopes: Rect[] = points
    .slice(1, -1)
    .map((center) => ({ center, angle: 0, width: turns, depth: turns }))
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    envelopes.push({
      center: [(x + u) / 2, (y + v) / 2],
      angle: Math.atan2(v - y, u - x),
      width: carrier.handlerWidth,
      depth: Math.hypot(u - x, v - y) + carrier.handlerDepth,
    })
  }
  const gap = Math.min(...envelopes.flatMap((r) => chairs.map((c) => separation(r, cart(c)))))
  return { points, gap }
}

function sweep(start: CarrierPose, end: Point): Rect {
  const box = handling(start)
  const dx = end[0] - start.center[0],
    dy = end[1] - start.center[1]
  // All translations are straight, either along or across the rack.
  return {
    ...box,
    center: [box.center[0] + dx / 2, box.center[1] + dy / 2],
    depth: box.depth + Math.abs(dx * Math.cos(box.angle) + dy * Math.sin(box.angle)),
    width: box.width + Math.abs(dy * Math.cos(box.angle) - dx * Math.sin(box.angle)),
  }
}

function transferPlan(id: string, i: number) {
  const source = bank.find((c) => c.id === id)!
  const destination = bays.find((c) => c.id === id)!
  const parked = order.slice(0, i)
  const fixed = bank
    .filter((c) => c.id !== id)
    .map((c) => (parked.includes(c.id) ? bays.find((b) => b.id === c.id)! : c))
  const align: Point = [destination.center[0], 0]
  const path = [source.center, origin, align, destination.center]
  const angle = destination.angle
  // A circumscribed square contains every orientation throughout the pivot.
  const pivotDiameter = 2 * Math.hypot(handlerBack, carrier.width / 2)
  const swept = [
    sweep(source, origin),
    { center: origin, angle, depth: pivotDiameter, width: pivotDiameter },
    sweep({ center: origin, angle }, align),
    sweep({ center: align, angle }, destination.center),
  ]
  const clearance = (box: Rect) => Math.min(...swept.map((r) => separation(r, box)))
  const nearest = fixed
    .map((c) => ({ id: c.id, gap: clearance(cart(c)) }))
    .sort((a, b) => a.gap - b.gap)[0]
  const entryGap = clearance(entry)
  const gate: Point = [0, -domePlan.radius]
  const operator = (pose: CarrierPose) => polar(...pose.center, -carrier.handlerOffset, pose.angle)
  const approach = serviceApproach([gate, origin, operator(source)], [...fixed, source])
  const release = serviceApproach(
    [operator(destination), ...(align[0] ? [align] : []), origin, gate],
    [...fixed, destination],
  )
  const serviceGap = Math.min(approach.gap, release.gap)
  const loopGap =
    domePlan.pathInner * Math.cos(Math.PI / 96) -
    Math.max(...swept.flatMap((r) => corners(r).map(([x, y]) => Math.hypot(x, y))))
  const distance = path
    .slice(1)
    .reduce((total, p, j) => total + Math.hypot(p[0] - path[j][0], p[1] - path[j][1]), 0)
  return {
    id,
    source,
    destination,
    fixed,
    path,
    swept,
    nearest,
    entryGap,
    loopGap,
    distance,
    approach: approach.points,
    release: release.points,
    serviceGap,
    clear: Math.min(nearest.gap, entryGap, loopGap, serviceGap) > 0,
  }
}
export const seatTransfers = order.map(transferPlan)
export const transferDistance = seatTransfers.reduce((sum, m) => sum + m.distance, 0)
export const storageArea = parking.length * carrier.bay ** 2

// Fractional values run a single chair through consecutive manoeuvres.
// Reversing the same timeline returns every part along the verified sweep.
export function transferFrame(position: number, reverse = false) {
  if (!Number.isFinite(position) || position < 0 || position > seatTransfers.length)
    throw RangeError('Invalid chair transfer position')
  const index = Math.max(
    0,
    Math.min(reverse ? Math.ceil(position) - 1 : Math.floor(position), seatTransfers.length - 1),
  )
  const move = seatTransfers[index]
  const { source, destination, path } = move
  const t = position - index
  const progress = (a: number, b: number) => {
    const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  const roll = 1 - progress(0.08, 0.4),
    pivot = progress(0.4, 0.58),
    align = progress(0.58, 0.7),
    dock = progress(0.7, 0.92)
  const lift = progress(0, 0.08) - progress(0.92, 1)
  const center: Point = [
    source.center[0] * roll + path[2][0] * align,
    source.center[1] * roll + destination.center[1] * dock,
  ]
  const angle = source.angle + (destination.angle - source.angle) * pivot
  const active = { id: move.id, center, angle }
  const phase =
    t === 0 || t === 1
      ? 'Locked'
      : t < 0.08 || t > 0.92
        ? 'Foot lock'
        : t < 0.4
          ? 'Bank approach'
          : t < 0.58
            ? 'Centre pivot'
            : t < 0.7
              ? 'Bay alignment'
              : 'Storage approach'
  const stored = Math.floor(position)
  const moving = Number(t > 0 && t < 1)
  const handler = polar(...center, -carrier.handlerOffset, angle)
  return {
    position,
    move,
    active,
    handler,
    phase,
    lift,
    stored,
    moving,
    inBanks: bank.length - stored - moving,
    footprint: cart(active),
    chairs: [...move.fixed, active],
  }
}
export type TransferFrame = ReturnType<typeof transferFrame>
