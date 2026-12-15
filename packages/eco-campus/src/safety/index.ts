import { west, westLink, descent, westBay, eastBay, bayTurn, length } from './escape.js'
export * from './escape.js'
import { plates, polar, site, type Point } from '../core/site.js'
import { lobbyX } from '../interactions/elevators/elevator.js'
import {
  lift,
  liftStops,
  stair,
  stairRadius as radius,
  stairApproach,
  steps,
  stepAngle,
  rise,
  type Zone,
} from '../spatial/collision/layout.js'
import { railSpec } from '../architecture/buildings/B01/stairs.js'
import { terrainJourneys } from '../terrain/network.js'
import type { Campus } from '../index.js'
import type { Portal } from '../physics/index.js'
import { floorField, type Leg } from './field.js'
export { floorField, type Leg } from './field.js'

// EC-LOCAL metres. These are geometric probes, not an occupancy or fire-code model.
export const probes = {
  turn: 1.5,
  width: 0.8,
  depth: 1.2,
  walking: 0.5,
  rolling: 0.9,
  headroom: 2.1,
}
const stairPoint = (angle: number) => polar(0, 0, radius, angle)
export const foot = stairPoint(stair.start - stairApproach)
export const head = stairPoint(stair.end + stairApproach)
export const lobby: Point = [lobbyX, lift.y]
export const gates = ['E01', 'E08'] as const
export type Gate = (typeof gates)[number]
export const threshold = (gate: Gate) => site.thresholds[gate].xyz.slice(0, 2) as Point
export function approach(gate: Gate): Point[] {
  const visitor = gate === 'E01'
  const points = terrainJourneys[visitor ? 'visitor' : 'resident'].points
  const end = points.at(-1)!
  // Clip to the last four metres. The resident lane ends off-axis at the north apron.
  const previous = points.at(-2)!
  const k = Math.min(1, 4 / Math.hypot(end[0] - previous[0], end[1] - previous[1]))
  const result: Point[] = [
    [end[0] + k * (previous[0] - end[0]), end[1] + k * (previous[1] - end[1])],
    [end[0], end[1]],
  ]
  if (!visitor) result.push(threshold(gate))
  return result
}
type Field = ReturnType<typeof floorField>
export type Patch = { center: Point; corners: Point[]; fits: boolean; obstacle?: string }
// Cover the rectangle with small discs. Padding by the half-diagonal makes this
// conservative at jambs and on curved floor edges. Test both sides independently.
function patch(field: Field, p: Portal, sign: number, boarding = false): Patch {
  const { x, y } = p.center,
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const at = (u: number, v: number): Point => [x + u * c - sign * v * s, y + u * s + sign * v * c]
  const w = probes.width / 2,
    d = probes.depth
  const corners = [at(-w, 0), at(w, 0), at(w, d), at(-w, d)]
  const n = 32,
    m = 48
  let fits = p.width >= 2 * w,
    obstacle = fits ? undefined : 'the door jambs'
  const pad = Math.hypot(w / n, d / (2 * m))
  for (let i = 0; i < n && fits; i++)
    for (let j = 0; j < m; j++) {
      const probe = at(-w + ((i + 0.5) * 2 * w) / n, ((j + 0.5) * d) / m)
      if (field.clear(...probe, boarding) < pad) {
        fits = false
        obstacle = field.limiter(...probe, boarding)
        break
      }
    }
  return { center: at(0, d / 2), corners, fits, obstacle }
}

function stairReview(campus: Campus, floor: number) {
  const z = plates[floor].z
  const samples: { point: Point; height: number; fits: boolean }[] = []
  const inset = railSpec.postInset + railSpec.gripInset + railSpec.gripRadius
  const width = stair.outer - stair.inner - 2 * inset
  const arc = (i: number) => radius * (stepAngle(i + 1) - stepAngle(i))
  // Inclined centreline approximation. Count the three extra flat going lengths
  // separately, include both gallery approaches, avoid a chord across the void.
  const going = arc(0),
    landing = arc(steps / 2 - 1)
  const travel =
    steps * Math.hypot(going, rise / steps) + (landing - going) + 2 * stairApproach * radius
  for (let j = 0; j < steps; j++) {
    const height = ((j + 1) * rise) / steps
    for (const fraction of [0.01, 0.5, 0.99]) {
      const angle = stepAngle(j) + fraction * (stepAngle(j + 1) - stepAngle(j))
      for (const r of [stair.inner + inset + 0.26, radius, stair.outer - inset - 0.26]) {
        const point = polar(0, 0, r, angle)
        const fits = campus.physics.clear(
          { x: point[0], y: point[1], z: z + height },
          { radius: probes.walking / 2, height: probes.headroom },
          true,
        )
        samples.push({ point, height, fits })
      }
    }
  }
  return {
    floor,
    samples,
    width,
    going,
    landing,
    travel,
    rail: railSpec,
    risers: steps,
    riser: rise / steps,
  }
}

export type Course = { floor: number; from: string; to: string; leg: Leg }
const reverse = (leg: Leg) => ({ ...leg, line: leg.line.slice().reverse() })

/** Snapshot of the furnished model with doors assumed fully open. No controller changes. */
export function reviewSafety(campus: Campus) {
  const { layout, physics } = campus
  const platform = physics.dynamicShapes().find((b) => b.id === 'lift:platform')!
  const flights = plates.slice(0, -1).map((_, i) => stairReview(campus, i))
  function survey(floor: number) {
    const field = floorField(layout, floor, 12, physics.portals)
    const turn = (center: Point) => {
      const diameter = 2 * field.clear(...center)
      return { center, diameter, fits: diameter >= probes.turn, obstacle: field.limiter(...center) }
    }
    const plate = plates[floor]
    const zones = layout.zones
      .filter((z) => z.floor === floor)
      .map((zone) => {
        // Keep all recorded destinations, including the lift-side viewpoints.
        // The short approach reaches a turning pad clear of the shaft corner.
        const offset =
          layout.safetyStudy && (zone.title === 'Materials' || zone.title === 'Archive')
        const pad: Point = offset ? [zone.eye[0], zone.eye[1] + 0.48] : zone.eye
        const t = turn(pad)
        const approachFits = !offset || field.profile(probes.rolling).segment(zone.eye, pad)
        return {
          zone,
          turn: { ...t, fits: t.fits && approachFits },
          atEye: turn(zone.eye),
          approachFits,
        }
      })
    const doors = physics.portals
      .filter((p) => p.floor === plate.id)
      .map((portal) => {
        const patches = [patch(field, portal, -1), patch(field, portal, 1)]
        return { portal, patches, fits: patches.every((p) => p.fits) }
      })
    const landing = physics.landings.find((p) => p.floor === plate.id)
    function boarding(p: Portal) {
      // Check the open landing from the sill. The car platform is tested separately.
      const outside = patch(field, p, -1, true)
      const platformFits = platform.size.x >= probes.depth && platform.size.y >= probes.width
      return {
        portal: p,
        turn: turn(lobby),
        outside,
        platformFits,
        platform: platform.size,
        fits: outside.fits && p.width >= probes.width && platformFits,
      }
    }
    const board = landing ? boarding(landing) : undefined
    const walk = field.profile(probes.walking),
      roll = field.profile(probes.rolling)
    const link = layout.safetyStudy && floor ? westLink(floor) : undefined
    const east = layout.safetyStudy && floor ? eastBay(floor) : undefined
    const linkOpen = !!link && roll.segment(link.inside, [link.x, link.y])
    const approachWest = link && roll.flood(link.inside)
    const toEast = east && roll.flood(bayTurn(east))
    const westTurn = bayTurn(westBay)
    const bayEast = east && turn(bayTurn(east))
    function toBay(zone: Zone, side: 'east' | 'west') {
      if (zone.floor !== floor || !link || !toEast || !approachWest || !bayEast) return null
      const viaWest = side === 'west'
      const leg = reverse((viaWest ? approachWest : toEast)(zone.eye))
      const connected = !leg.why && (viaWest ? linkOpen : bayEast.fits)
      const route = connected
        ? [...leg.line, ...(viaWest ? [...link.line.slice(1), westTurn] : [])]
        : []
      return {
        side,
        route,
        bay: viaWest ? westBay : east!,
        turn: viaWest ? westTurn : bayEast.center,
        distance: connected ? length(route) : null,
      }
    }
    const exits = gates.map((gate) => threshold(gate))
    const origin = floor ? [head] : exits
    const arrivals = floor ? [lobby] : exits
    const evacuation = origin.map((pt) => walk.flood(pt))
    const mobility = liftStops[floor] ? arrivals.map((pt) => roll.flood(pt)) : []
    return {
      floor,
      plate,
      zones,
      doors,
      board,
      toBay,
      link,
      linkOpen,
      bayEast,
      landings: [...(floor ? [turn(head)] : []), ...(floor < flights.length ? [turn(foot)] : [])],
      egress: (gate: Gate, pt: Point) => reverse(evacuation[floor ? 0 : gates.indexOf(gate)](pt)),
      access: (gate: Gate, pt: Point) => mobility[floor ? 0 : gates.indexOf(gate)]?.(pt),
    }
  }
  const levels = plates.map((_, i) => survey(i))
  function evacuation(zone: Zone, gate: Gate) {
    const courses: Course[] = []
    let distance = 0,
      continuous = true
    for (let i = zone.floor; i >= 0; i--) {
      const first = i === zone.floor
      const leg = levels[i].egress(gate, first ? zone.eye : foot)
      courses.push({
        floor: i,
        from: first ? zone.title : 'Stair foot',
        to: i ? 'East stair' : gate,
        leg,
      })
      if (leg.why || (i && flights[i - 1].samples.some((s) => !s.fits))) continuous = false
      distance += leg.length + (i ? flights[i - 1].travel : 0)
    }
    return { courses, distance: continuous ? distance : null }
  }
  function access(zone: Zone, gate: Gate) {
    const courses: Course[] = []
    if (liftStops[zone.floor]) {
      if (zone.floor)
        courses.push({
          floor: 0,
          from: gate,
          to: 'Lift lobby',
          leg: levels[0].access(gate, lobby)!,
        })
      courses.push({
        floor: zone.floor,
        from: zone.floor ? 'Lift lobby' : gate,
        to: zone.title,
        leg: levels[zone.floor].access(gate, zone.eye)!,
      })
    }
    const connected =
      courses.length > 0 &&
      courses.every((c) => !c.leg.why && (!zone.floor || levels[c.floor].board?.fits))
    return { courses, connected }
  }
  // An upper origin leaves the plate once. No downstream leg uses the
  // original staircase, passenger lift or the ground-floor B01 doors.
  function westExit(zone: Zone) {
    const l = levels[zone.floor]
    const path = l.toBay(zone, 'west')
    if (!l.link || !path) return null
    const bridge: Point[] =
      path.distance === null
        ? []
        : [...path.route.slice(0, -1), [west.near + west.landing / 2, west.axis]]
    const runs = Array.from({ length: zone.floor }, (_, j) => descent(zone.floor - j))
    return {
      bridge,
      runs,
      distance: bridge.length ? length(bridge) + runs.reduce((a, r) => a + length(r), 0) : null,
    }
  }
  return { levels, flights, evacuation, access, westExit }
}
export type SafetyReview = ReturnType<typeof reviewSafety>
