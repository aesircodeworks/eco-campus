import { interiorContext, resolveNavigationPoint, navigationTransition } from './register.js'
import { requireLevelIdentity } from '../core/levels.js'
import { plates, polar } from '../core/site.js'
import { opening } from '../interactions/elevators/car.js'
import { pedestrian, validateBody, type CollisionData } from '../physics/index.js'
import {
  liftStops,
  stair,
  stairRadius,
  stepAngle,
  steps as treadCount,
  rise,
  type Layout,
} from '../spatial/collision/layout.js'
import { point, distance, type Position, type worldMetadata } from '../spatial/world.js'
import { raster, type Transition, type BuildOptions } from './mesh.js'
export type { BuildOptions, Transition, Polygon } from './mesh.js'

export function navigation(
  world: ReturnType<typeof worldMetadata>,
  physics: CollisionData,
  layout: Layout,
) {
  function occupancy(positions: Iterable<Position>) {
    const counts = new Map(layout.zones.map((z) => [z.id, 0]))
    for (const p of positions) {
      const id = world.spatial.locate(p).zone
      if (id) counts.set(id, counts.get(id)! + 1)
    }
    return counts
  }
  function build({
    body: profile = pedestrian,
    cellSize: requestedSize,
    includeSite = false,
  }: BuildOptions = {}) {
    const body = { ...profile }
    validateBody(body)
    const cellSize = requestedSize ?? (body.radius >= 0.36 ? 0.1 : 0.25)
    if (requestedSize === null || !Number.isFinite(cellSize) || cellSize < 0.1 || cellSize > 0.5)
      throw new RangeError('Use 0.1 to 0.5 metre cells')
    const outerCellSize =
      includeSite && requestedSize === undefined && cellSize < 0.25 ? 0.5 : cellSize
    const { polygons, regions, at, steps } = raster(
      physics,
      body,
      cellSize,
      includeSite,
      outerCellSize,
    )
    const links: Transition[] = [...steps]
    function connect(kind: Transition['kind'], id: string, entry: Position, exit: Position) {
      const a = at(entry),
        b = at(exit)
      if (!a || !b || a === b) return
      const transition = navigationTransition(id)
      if (!transition || transition.kind !== kind)
        throw Error('Unknown navigation transition ' + id)
      links.push({
        kind,
        id,
        from: a.id,
        to: b.id,
        entry,
        exit,
        stepFree: transition.stepFree,
        transition,
      })
    }
    const anchor = (id: string) => world.entities.get(id)!.position
    for (const p of physics.portals) {
      if (p.width < body.radius * 2 || p.height < body.height) continue
      function approach(sign: number) {
        // Angled terrace openings can be several diagonals from the first
        // complete cell. Never bridge a blocked sample to reach one.
        const limit = body.radius + 0.1 + 5 * Math.SQRT2 * cellSize
        for (let d = 0; d <= limit; d += 0.05) {
          const pt = point(
            p.center.x - sign * d * Math.sin(p.yaw),
            p.center.y + sign * d * Math.cos(p.yaw),
            p.center.z,
          )
          if (!physics.clear(pt, body, true)) break
          if (at(pt)) return pt
        }
      }
      const a = approach(-1),
        b = approach(1)
      if (a && b) connect('door', p.id, a, b)
    }
    function flightClear(base: number) {
      // Headroom can change at every riser, independent of the floor raster.
      // Sample just inside each end of every tread and along the long landing.
      for (let j = 0; j < treadCount; j++) {
        const start = stepAngle(j),
          end = stepAngle(j + 1)
        const count = Math.ceil(((end - start) * stairRadius) / 0.05)
        const z = base + ((j + 1) * rise) / treadCount
        for (let k = 0; k <= count; k++) {
          const a = start + 1e-8 + ((end - start - 2e-8) * k) / count
          if (!physics.clear(point(...polar(0, 0, stairRadius, a), z), body, true)) return false
        }
      }
      return true
    }
    if (body.radius * 2 < stair.outer - stair.inner) {
      for (let i = 0; i < plates.length - 1; i++) {
        if (!flightClear(plates[i].z)) continue
        const id = 'stairs:' + plates[i].id + ':up'
        connect('stairs', id, anchor(id), anchor('stairs:' + plates[i + 1].id + ':down'))
      }
    }
    if (body.radius * 2 <= opening && body.height <= 2.26) {
      for (const [i, p] of liftStops.entries())
        for (const q of liftStops.slice(i + 1))
          connect(
            'elevator',
            'lift:' + p.id + ':' + q.id,
            anchor('lift:' + p.id),
            anchor('lift:' + q.id),
          )
    }
    // No routing decisions: hosts choose among these bidirectional links.
    const gates = new Map(physics.portals.map((p) => [p.id, p]))
    function available({
      stepFree = false,
      allowClosedDoors = false,
    }: { stepFree?: boolean; allowClosedDoors?: boolean } = {}) {
      return links.filter(
        (link) =>
          (!stepFree || link.stepFree) &&
          (link.kind !== 'door' ||
            allowClosedDoors ||
            physics.clear(gates.get(link.id)!.center, body)),
      )
    }
    function nearestPoint(p: Position, range: number, accept?: (q: Position) => boolean) {
      if (!Number.isFinite(range) || range < 0) throw new RangeError('Invalid snap distance')
      let found: { polygon: number; position: Position } | undefined
      for (const poly of polygons) {
        if (Math.abs(poly.min.z - p.z) > 0.27) continue
        const pt = point(
          Math.min(poly.max.x - 1e-6, Math.max(poly.min.x + 1e-6, p.x)),
          Math.min(poly.max.y - 1e-6, Math.max(poly.min.y + 1e-6, p.y)),
          poly.min.z,
        )
        const d = distance(pt, p)
        if (d <= range && (!accept || accept(pt))) {
          found = { polygon: poly.id, position: pt }
          range = d
        }
      }
      return found
    }
    function nearest(p: Position, range = 1) {
      return nearestPoint(p, range)
    }
    const destinations = layout.zones.map((z) => {
      const registration = resolveNavigationPoint(interiorContext, z.spaceIdentifier)
      if (!registration || registration.reference.subjectIdentifier !== z.spaceIdentifier)
        throw Error('Unknown interior activity ' + z.id)
      const target = point(z.eye[0], z.eye[1], z.z)
      return {
        id: z.id,
        reference: registration.reference,
        spaceIdentifier: z.spaceIdentifier,
        referenceCode: z.referenceCode,
        floor: plates[z.floor].id,
        levelIdentifier: requireLevelIdentity(plates[z.floor].id, 'B01').identifier,
        target,
        // A coarse grid can omit part of a room. Never substitute a
        // gallery or neighbouring room for a missing destination anchor.
        access: nearestPoint(
          target,
          1,
          (p) =>
            world.spatial.locate(p).spaceIdentifier === z.spaceIdentifier &&
            physics.clear(p, body, true),
        ),
      }
    })
    return {
      polygons,
      regions,
      at,
      nearest,
      links,
      available,
      destinations,
      body,
      cellSize,
      outerCellSize,
    }
  }
  return { build, occupancy }
}
export type NavigationMesh = ReturnType<ReturnType<typeof navigation>['build']>
export {
  exteriorContext,
  interiorContext,
  interiorGraph,
  navigationTransition,
  resolveNavigationEndpoint,
  resolveNavigationPoint,
  type NavigationContext,
  type NavigationEndpoint,
  type NavigationInput,
  type NavigationPoint,
  type NavigationReference,
  type NavigationReferenceDocument,
  type NavigationRole,
  type NavigationTransition,
} from './register.js'
