import { requireLevelIdentity } from '../core/levels.js'
import { plates, buildings, treePositions, type LayerState } from '../core/site.js'
import { clearance } from '../core/clearance.js'
import { slabDepth } from '../architecture/structure/members.js'
import { supportOpening, supportOverhead } from '../architecture/interiors/support.js'
import { entrances, type Slide } from '../interactions/doors/entrances.js'
import { opening } from '../interactions/elevators/car.js'
import type { Elevator } from '../interactions/elevators/elevator.js'
import {
  lift,
  liftStops,
  stair,
  stairHeight,
  steps,
  stepAngle,
  rise,
  type Layout,
} from '../spatial/collision/layout.js'
import { point, type Position } from '../spatial/world.js'

export type Body = { radius: number; height: number }
export const pedestrian: Readonly<Body> = Object.freeze({ radius: clearance.radius, height: 1.8 })
export function validateBody(body: Body) {
  if (
    !Number.isFinite(body.radius) ||
    !Number.isFinite(body.height) ||
    body.radius <= 0 ||
    body.height <= 0
  )
    throw new RangeError('Expected positive, finite radius and height')
}
export type Box = {
  id: string
  kind: 'fixed' | 'furniture' | 'greenery' | 'door' | 'car'
  center: Position
  size: Position
  yaw: number
}
export type Portal = {
  id: string
  floor: string
  levelIdentifier: string
  spaceIdentifier?: string
  center: Position
  yaw: number
  width: number
  tracks: number
  height: number
}
export function collisionData(
  layout: Layout,
  layers: LayerState,
  doors: ReadonlyMap<string, Slide>,
  elevator: Elevator,
) {
  const ceilings: Box[] = []
  for (const room of layout.zones) {
    if (!room.support || !room.size) continue
    for (const [part, [z, w, d, h]] of Object.entries(supportOverhead(...room.size))) {
      ceilings.push({
        id: room.id + ':' + part,
        kind: 'fixed',
        center: point(room.x, room.y, room.z + z),
        size: point(w, d, h),
        yaw: room.angle - Math.PI / 2,
      })
    }
  }
  const portals: Portal[] = entrances.map((d) => ({
    id: d.id,
    floor: plates[d.floor].id,
    levelIdentifier: requireLevelIdentity(plates[d.floor].id, 'B01').identifier,
    center: point(d.x, d.y, plates[d.floor].z),
    yaw: d.angle,
    width: d.clear,
    tracks: d.pairs,
    height: d.height,
  }))
  for (const z of layout.zones) {
    if (!z.doorway) continue
    const [x, y] = z.doorway
    portals.push({
      id: 'door:' + z.id,
      spaceIdentifier: z.spaceIdentifier,
      floor: plates[z.floor].id,
      levelIdentifier: requireLevelIdentity(plates[z.floor].id, 'B01').identifier,
      center: point(x + 0.12 * Math.cos(z.angle), y + 0.12 * Math.sin(z.angle), z.z),
      yaw: z.angle - Math.PI / 2,
      width: supportOpening,
      tracks: 2,
      height: 2.34,
    })
  }
  const fractions = new Map<string, Slide>()
  for (const p of portals) {
    const controller = doors.get(p.id.replace(/^door:/, ''))
    if (!controller) throw new Error('Missing door controller for ' + p.id)
    fractions.set(p.id, controller)
  }
  const landings = liftStops.map((p) => ({
    id: 'lift:' + p.id,
    center: point(lift.x + lift.w / 2 - 0.134, lift.y, p.z),
    floor: p.id,
    levelIdentifier: requireLevelIdentity(p.id, 'B01').identifier,
    yaw: Math.PI / 2,
    width: opening,
    tracks: 2,
    height: 2.26,
  }))
  function staticShapes() {
    const boxes: Box[] = []
    plates.forEach((p, i) =>
      layout.obstacles[i].forEach((o, j) => {
        if (
          (o.kind === 'furniture' && !layers.furniture) ||
          (o.kind === 'greenery' && !layers.trees)
        )
          return
        const h = o.height ?? (o.kind === 'fixed' ? 3.12 : 1)
        boxes.push({
          id: p.id + ':' + j,
          kind: o.kind,
          center: point(o.x, o.y, p.z + h / 2),
          size: point(2 * o.dx, 2 * o.dy, h),
          yaw: Math.atan2(o.sin, o.cos),
        })
      }),
    )
    const slabs = plates.map((p, i) => ({
      floor: p.id,
      levelIdentifier: requireLevelIdentity(p.id, 'B01').identifier,
      center: point(p.center[0], p.center[1], p.z),
      radius: p.radius,
      depth: slabDepth(i),
      atriumRadius: p.opening_radius,
      shaft: i > 0 && liftStops[i] ? { ...lift } : null,
      stairCut: i > 0 ? { ...stair } : null,
    }))
    const treads = plates.slice(0, -1).flatMap((p) =>
      Array.from({ length: steps }, (_, j) => ({
        floor: p.id,
        levelIdentifier: requireLevelIdentity(p.id, 'B01').identifier,
        inner: stair.inner,
        outer: stair.outer,
        start: stepAngle(j),
        end: stepAngle(j + 1),
        z: p.z + ((j + 1) * rise) / steps,
      })),
    )
    const footprints = buildings
      .filter((b) => !['B01', 'B05', 'B06'].includes(b.id))
      .map((b) => ({ id: b.id, x: b.x, y: b.y, radius: b.radius }))
    const trunks = layers.trees
      ? treePositions.map((t) => ({ x: t.x, y: t.y, radius: 0.23, height: t.h }))
      : []
    return { boxes, ceilings: structuredClone(ceilings), slabs, treads, footprints, trunks }
  }
  function dynamicShapes() {
    const boxes: Box[] = []
    function leaves(p: Portal, fraction: number) {
      const { x, y, z } = p.center
      for (const side of [-1, 1]) {
        // One box per side covers the union of the overlapping leaves.
        const inner = (p.width / 2) * fraction
        const outer = (p.width / 2) * (1 + fraction / p.tracks)
        const u = (side * (inner + outer)) / 2
        boxes.push({
          kind: 'door',
          id: p.id + ':' + side,
          yaw: p.yaw,
          center: point(x + u * Math.cos(p.yaw), y + u * Math.sin(p.yaw), z + p.height / 2),
          size: point(outer - inner, 0.12, p.height),
        })
      }
    }
    for (const p of portals) leaves(p, fractions.get(p.id)!.fraction)
    landings.forEach((p, i) => leaves(p, elevator.openingAt(i)))
    boxes.push({
      kind: 'car',
      id: 'lift:platform',
      yaw: 0,
      center: point(lift.x, lift.y, elevator.z - 0.05),
      size: point(1.72, 1.94, 0.1),
    })
    return boxes
  }
  function portalAt(at: Position, radius: number) {
    return portals.find((p) => {
      const dx = at.x - p.center.x,
        dy = at.y - p.center.y,
        c = Math.cos(p.yaw),
        s = Math.sin(p.yaw)
      return (
        Math.abs(at.z - p.center.z) < 0.4 &&
        Math.abs(dx * c + dy * s) < p.width / 2 + radius &&
        Math.abs(dy * c - dx * s) < radius + 0.1
      )
    })
  }
  function clear(at: Position, body: Body = pedestrian, ignoreDoors = false) {
    validateBody(body)
    const { x, y, z } = at
    if (!Number.isFinite(x + y + z)) return false
    const feet = layout.surface(x, y, z, layers, body.radius)
    if (feet === null) return false
    const head = feet + body.height
    const radius = Math.hypot(x, y),
      angle = Math.atan2(y, x)
    const onFlight =
      radius >= stair.inner && radius <= stair.outer && angle >= stair.start && angle <= stair.end
    if (onFlight) {
      // The upper plate has a cut here. Use the next flight's lowest
      // overlapping tread and allow for the sloped waist below it.
      const flight = Math.round((feet - stairHeight(angle)) / rise)
      const halfAngle = Math.asin(body.radius / radius)
      const underside = plates[flight + 1].z - slabDepth(flight + 1)
      if (
        (angle - halfAngle < stair.start || angle + halfAngle > stair.end) &&
        feet < underside &&
        head > underside
      )
        return false
      if (flight + 1 < plates.length - 1) {
        const lowAngle = Math.max(stair.start, angle - halfAngle)
        const soffit = plates[flight + 1].z + stairHeight(lowAngle) - rise / steps - 0.155
        if (head > soffit) return false
      }
    } else {
      // Include higher overhangs even where the immediately adjacent
      // offset plate does not extend over this position.
      for (let i = 1; i < plates.length; i++) {
        const p = plates[i]
        if (
          p.z > feet &&
          head > p.z - slabDepth(i) &&
          Math.hypot(x - p.center[0], y - p.center[1]) <= p.radius + body.radius
        )
          return false
      }
    }
    // Test the cylindrical body against each lower, rotated room lid and luminaire.
    for (const box of ceilings) {
      const { center, size, yaw } = box
      if (head <= center.z - size.z / 2 || feet >= center.z + size.z / 2) continue
      const dx = x - center.x,
        dy = y - center.y,
        c = Math.cos(yaw),
        s = Math.sin(yaw)
      const u = Math.max(0, Math.abs(dx * c + dy * s) - size.x / 2)
      const v = Math.max(0, Math.abs(dy * c - dx * s) - size.y / 2)
      if (u * u + v * v < body.radius * body.radius) return false
    }
    const portal = portalAt(at, body.radius)
    if (!portal) return true
    const u =
      (x - portal.center.x) * Math.cos(portal.yaw) + (y - portal.center.y) * Math.sin(portal.yaw)
    const fraction = ignoreDoors ? 1 : fractions.get(portal.id)!.fraction
    return (
      body.height <= portal.height && Math.abs(u) + body.radius <= (portal.width * fraction) / 2
    )
  }
  return { staticShapes, dynamicShapes, portals, landings, clear, portalAt }
}
export type CollisionData = ReturnType<typeof collisionData>
