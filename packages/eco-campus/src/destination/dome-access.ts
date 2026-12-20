import { polar, TAU, type Point, type XYZ } from '../core/site.js'
import { createPresentationDome, domePlan } from '../architecture/buildings/B07/index.js'
import {
  createDomeFitOut,
  domeLayout,
  domeProbe,
  type DomeLayout,
  type DomePosition,
} from '../architecture/buildings/B07/layout.js'
import { sweepIndex, type Limit } from '../architecture/buildings/B07/sweep.js'
import { domeExitConnection, route, surfaces } from './network.js'
import { gardenExit } from '../architecture/buildings/B07/exit.js'
import { displayArc } from '../architecture/buildings/B07/garden.js'

export type DomeCondition = 'normal' | 'interrupted' | 'closed' | 'bothClosed'
const probe = { role: 'hosted', diameter: domeProbe.diameter, stepFree: true } as const
const origin: Point = [0, 0],
  gate: Point = [0, -domePlan.radius]
const sides = 96,
  first = -Math.PI / 2
const ringRadius = (domePlan.pathInner + domePlan.pathOuter) / 2
const vertex = (i: number, r = ringRadius) => polar(0, 0, r, first + (TAU * i) / sides)
const loop = Array.from({ length: sides }, (_, i) => vertex(i))
loop[0] = [0, -ringRadius]
loop[sides / 2] = [0, ringRadius]
loop.push(loop[0])

export const displayFronts = Array.from({ length: domePlan.garden.beds }, (_, i) => {
  const bearing = displayArc(i).mid - first
  const index = Math.round((bearing / TAU) * sides)
  return { name: 'Display ' + (i + 1), at: loop[index], index, angle: first + bearing }
})

// Keep exterior access subject to the real hosted graph in both directions.
// An interrupted show stops playback but does not change physical geometry.
export function domeApproach(condition: DomeCondition) {
  if (condition === 'bothClosed') return { outward: null, returning: null }
  if (condition === 'closed') {
    const trip = domeExitConnection(probe.diameter)
    if (!trip) return { outward: null, returning: null }
    const walk = gardenExit.points.slice(0, -1).map((p) => [...p] as XYZ)
    const points = [...walk, ...trip.points]
    const approach = walk.map((a, i) => ({
      a,
      b: points[i + 1],
      width: gardenExit.width,
      id: 'Garden exit',
    }))
    const spans = [...approach, ...trip.indices.map((i) => surfaces[i])]
    const limit = spans.reduce((a, b) => (a.width <= b.width ? a : b))
    return {
      outward: null,
      returning: {
        from: 'Garden exit',
        to: trip.to,
        points,
        spans,
        // No v1 Connection exists for the outbound-only portion of this study.
        indices: [...approach.map(() => null), ...trip.indices],
        paths: ['Garden exit', ...trip.paths],
        limit: limit.id,
        at: limit.a,
        width: limit.width,
        length:
          trip.length +
          approach.reduce((sum, { a, b }) => sum + Math.hypot(b[0] - a[0], b[1] - a[1]), 0),
      },
    }
  }
  function trace(from: string, to: string) {
    const trip = route(from, to, probe)
    if (!trip) return null
    const i = trip.indices.findIndex((j) => surfaces[j].width === trip.width)
    return {
      ...trip,
      limit: surfaces[trip.indices[i]].id,
      at: trip.points[i],
      spans: trip.indices.map((i) => surfaces[i]),
    }
  }
  return { outward: trace('A1', 'E07'), returning: trace('E07', 'A1') }
}

function outline(person: DomePosition) {
  const { angle, at, depth, width } = person
  return [-1, 1].flatMap((s) =>
    [-s, s].map((t) =>
      polar(...polar(...at, (s * depth) / 2, angle), (t * width) / 2, angle + Math.PI / 2),
    ),
  )
}

const length = (points: Point[]) =>
  points.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0)
const min = (limits: Limit[]) => limits.reduce((a, b) => (a.distance <= b.distance ? a : b))
const pathWidth = (domePlan.pathOuter - domePlan.pathInner) * Math.cos(Math.PI / sides)

/** Measured on demand, without camera clipping, projection films or stale
 * transforms. Physical clearances and designated lane widths stay distinct. */
export function studyDomeAccess(layout: DomeLayout) {
  const arrangement = domeLayout(layout)
  const model = createPresentationDome(),
    fit = createDomeFitOut(arrangement)
  const index = sweepIndex()
  try {
    model.root.position.set(0, 0, 0)
    model.root.rotation.set(0, 0, 0)
    index.add(model.root.getObjectByName('B07 / E07')!, 'E07 frame')
    index.add(model.root.getObjectByName('B07 / Garden exit')!, 'Garden exit frame')
    index.add(model.root.getObjectByName('B07 / Fronds')!, 'Foliage')
    index.add(model.canopy, 'Shell')
    model.root
      .getObjectByName('B07 / Botanical garden')!
      .children.slice(0, domePlan.garden.beds)
      .forEach((bed, i) => index.add(bed, 'Display ' + (i + 1)))
    index.add(fit.seating, 'Chair')
    for (const p of arrangement.people) {
      const vertices = outline(p).map(([x, y]): XYZ => [x, y, p.height])
      index.face(p.id, vertices)
    }
  } finally {
    fit.dispose()
    model.dispose()
  }
  const { diameter, height, turn } = domeProbe
  const measure = (a: Point, b: Point, ignore?: string) =>
    index.measure(a, b, diameter / 2, height, ignore)
  const aisle = measure(gate, origin)
  const entry = measure(gate, loop[0])
  const around = loop.slice(1).map((p, i) => measure(loop[i], p))
  const gardenGap = min(
    loop
      .slice(1)
      .map(
        (_, i) =>
          index.measure(
            vertex(i, domePlan.pathOuter),
            vertex(i + 1, domePlan.pathOuter),
            0,
            Infinity,
            'Shell',
          ).side,
      ),
  )
  const closestDisplay = displayFronts.reduce((a, b) => {
    const distance = (p: Point) =>
      Math.hypot(p[0] - gardenGap.obstacle[0], p[1] - gardenGap.obstacle[1])
    return distance(a.at) < distance(b.at) ? a : b
  })
  function approach(
    name: string,
    points: Point[],
    segments: typeof around,
    onLoop = false,
    moving?: string,
  ) {
    const end = points[points.length - 1]
    const side = min(segments.map((s) => s.side))
    const heads = segments.flatMap((s) => (s.overhead ? [s.overhead] : []))
    const overhead = heads.length ? min(heads) : null
    const lane = onLoop ? pathWidth : domePlan.aisle
    const width = Math.min(lane, 2 * side.distance)
    const turning = index.measure(end, end, turn / 2, height, moving)
    const clear = width >= (moving ? turn : diameter) && (!overhead || overhead.distance >= height)
    const turns =
      2 * turning.side.distance >= turn &&
      (!turning.overhead || turning.overhead.distance >= height)
    return {
      name,
      points,
      length: length(points),
      width,
      lane,
      side,
      overhead,
      turning,
      clear,
      turns,
    }
  }
  const routes = [approach('Centre', [gate, origin], [aisle])]
  const device = arrangement.people.find((p) => p.kind === 'device')!
  const bankFront = polar(0, 0, 2.26, device.angle)
  for (const sign of [1, -1]) {
    const end: Point = [sign * bankFront[0], bankFront[1]]
    routes.push(
      approach(
        sign > 0 ? 'East bank' : 'West bank',
        [gate, origin, end],
        [aisle, measure(origin, end)],
      ),
    )
  }
  for (const { name, index: i } of displayFronts) {
    const forward = i <= sides / 2
    const points = forward ? loop.slice(0, i + 1) : loop.slice(i).reverse()
    const segments = forward ? around.slice(0, i) : around.slice(i)
    routes.push(approach(name, [gate, ...points], [entry, ...segments], true))
  }
  routes.push(approach('Garden loop', [gate, ...loop], [entry, ...around], true))
  // Sweep the full circumscribed disc through every turn, including the
  // direction change from the entrance aisle and the alternate garden arc.
  const deviceSweep = (p: Point[]) =>
    p.slice(1).map((b, i) => index.measure(p[i], b, turn / 2, height, device.id))
  const inbound = [gate, origin, device.at]
  const docking = approach('E1 docking', inbound, deviceSweep(inbound), false, device.id)
  // Store the traces in gate-to-subject order like the hosted approaches.
  // Only their reversed direction is available to the caller. A failed
  // E07 and the P12 spur are never traversed, even for the loop itself.
  const secondary: Point = [0, domePlan.radius]
  const mid = sides / 2
  const exitEntry = measure(secondary, loop[mid])
  function escape(name: string, i: number, tail: Point[] = [], moving?: string) {
    const arc = i < mid ? loop.slice(i, mid + 1).reverse() : loop.slice(mid, i + 1)
    const points = [secondary, ...arc, ...tail]
    if (moving) return approach(name, points, deviceSweep(points), true, moving)
    const segments = i < mid ? around.slice(i, mid).reverse() : around.slice(mid, i)
    const legs = [exitEntry, ...segments]
    for (let j = 0; j < tail.length; j++) {
      const a = points[arc.length + j],
        b = tail[j]
      legs.push(measure(a, b))
    }
    return approach(name, points, legs, true)
  }
  const exits = [
    ...routes.slice(0, 3).map((r) => escape(r.name, 0, r.points.slice(1))),
    ...displayFronts.map((d) => escape(d.name, d.index)),
    escape('Garden loop', 0),
    escape(
      docking.name,
      Math.round(((device.angle - first) * sides) / TAU),
      [device.at],
      device.id,
    ),
  ]
  return {
    layout,
    exits,
    arrangement,
    routes,
    docking,
    gardenGap,
    closestDisplay: closestDisplay.name,
    pathWidth,
  }
}
export type DomeStudyResult = ReturnType<typeof studyDomeAccess>

export function domeRouteTable(study: DomeStudyResult, condition: DomeCondition) {
  const legs = domeApproach(condition)
  return [...study.routes, study.docking].flatMap((hosted, i) =>
    (['outward', 'returning'] as const).map((direction) => {
      const alternate =
        direction === 'returning' && (condition === 'closed' || condition === 'bothClosed')
      const stop = alternate ? study.exits[i] : hosted
      const leg = legs[direction]
      const available = !!leg && stop.clear && stop.turns
      return {
        alternate,
        stop,
        direction,
        leg,
        available,
        distance: available ? leg.length + stop.length : null,
        points: direction === 'outward' ? stop.points : [...stop.points].reverse(),
      }
    }),
  )
}
