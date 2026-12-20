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
import { route, surfaces } from './network.js'

export type DomeCondition = 'normal' | 'interrupted' | 'closed'
const probe = { role: 'hosted', diameter: domeProbe.diameter, stepFree: true } as const
const origin: Point = [0, 0],
  gate: Point = [0, -domePlan.radius]
const sides = 96,
  first = -Math.PI / 2
const ringRadius = (domePlan.pathInner + domePlan.pathOuter) / 2
const vertex = (i: number, r = ringRadius) => polar(0, 0, r, first + (TAU * i) / sides)
const loop = Array.from({ length: sides }, (_, i) => vertex(i))
loop[0] = [0, -ringRadius]
loop.push(loop[0])

export const displayFronts = Array.from({ length: domePlan.garden.beds }, (_, i) => {
  const bearing =
    domePlan.garden.opening / 2 +
    ((i + 0.5) * (TAU - domePlan.garden.opening)) / domePlan.garden.beds
  const index = Math.round((bearing / TAU) * sides)
  return { name: 'Display ' + (i + 1), at: loop[index], index, angle: first + bearing }
})

// Keep exterior access subject to the real hosted graph in both directions.
// An interrupted show stops playback but does not change physical geometry.
export function domeApproach(condition: DomeCondition) {
  const options = { ...probe, blocked: condition === 'closed' ? ['E07'] : [] }
  function trace(from: string, to: string) {
    const trip = route(from, to, options)
    if (!trip) return null
    const i = trip.indices.findIndex((j) => surfaces[j].width === trip.width)
    return { ...trip, limit: surfaces[trip.indices[i]].id, at: trip.points[i] }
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
    const clear = width >= diameter && (!overhead || overhead.distance >= height)
    const turns =
      2 * turning.side.distance >= turn &&
      (!turning.overhead || turning.overhead.distance >= height)
    // The device reverses along the same axis at its occupied bay. A turn
    // there would use neighbouring seats. Check the turning area at the front.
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
  const eastTurn = polar(0, 0, 2.26, device.angle)
  for (const sign of [1, -1]) {
    const end: Point = [sign * eastTurn[0], eastTurn[1]]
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
  // Extend the centreline by half the device length. Its swept 0.90 m
  // diameter capsule contains the entire translating rectangle, including toes.
  const end = polar(...device.at, device.depth / 2, device.angle)
  const docking = approach(
    'E1 docking',
    [gate, origin, eastTurn, device.at],
    [aisle, measure(polar(0, 0, -device.depth / 2, device.angle), end, device.id)],
    false,
    device.id,
  )
  return {
    layout,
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
  return [...study.routes, study.docking].flatMap((stop) =>
    (['outward', 'returning'] as const).map((direction) => {
      const leg = legs[direction]
      const available = !!leg && stop.clear
      return {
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
