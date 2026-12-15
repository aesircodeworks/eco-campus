import { plates, site, buildings, treePositions, type LayerState } from '../core/site.js'
import { slabDepth } from '../architecture/structure/members.js'
import { supportOpening } from '../architecture/interiors/support.js'
import { entrances, type Slide } from '../interactions/doors/entrances.js'
import { opening } from '../interactions/elevators/car.js'
import type { Elevator } from '../interactions/elevators/elevator.js'
import {
  lift,
  liftStops,
  stair,
  steps,
  stepAngle,
  rise,
  type Layout,
} from '../spatial/collision/layout.js'
import { point, type Position } from '../spatial/world.js'

export type Body = { radius: number; height: number }
export const pedestrian: Readonly<Body> = Object.freeze({ radius: 0.217, height: 1.8 })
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
  center: Position
  yaw: number
  width: number
  height: number
}
export function collisionData(
  layout: Layout,
  layers: LayerState,
  doors: ReadonlyMap<string, Slide>,
  elevator: Elevator,
) {
  const portals: Portal[] = entrances.map((d) => ({
    id: d.id,
    floor: plates[d.floor].id,
    center: point(d.x, d.y, plates[d.floor].z),
    yaw: d.angle,
    width: d.clear,
    height: d.height,
  }))
  for (const z of layout.zones) {
    if (!z.doorway) continue
    const [x, y] = z.doorway
    portals.push({
      id: 'door:' + z.id,
      floor: plates[z.floor].id,
      center: point(x + 0.12 * Math.cos(z.angle), y + 0.12 * Math.sin(z.angle), z.z),
      yaw: z.angle - Math.PI / 2,
      width: supportOpening,
      height: 2.34,
    })
  }
  const fractions = new Map(portals.map((p) => [p.id, doors.get(p.id.replace(/^door:/, ''))!]))
  const landings = liftStops.map((p) => ({
    id: 'lift:' + p.id,
    center: point(lift.x + lift.w / 2 - 0.134, 0, p.z),
    floor: p.id,
    yaw: Math.PI / 2,
    width: opening,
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
        const h = o.kind === 'fixed' ? 3.12 : 1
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
      center: point(p.center[0], p.center[1], p.z),
      radius: p.radius,
      depth: slabDepth(i),
      atriumRadius: site.tree.open_radius,
      shaft: liftStops[i] ? { ...lift } : null,
      stairCut: { ...stair },
    }))
    const treads = plates
      .slice(0, -1)
      .flatMap((p) =>
        Array.from({ length: steps }, (_, j) => ({
          floor: p.id,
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
    return { boxes, slabs, treads, footprints, trunks }
  }
  function dynamicShapes() {
    const boxes: Box[] = []
    function leaves(p: Portal, fraction: number) {
      const { x, y, z } = p.center
      for (const side of [-1, 1]) {
        const u = side * p.width * (0.25 + fraction / 2)
        boxes.push({
          kind: 'door',
          id: p.id + ':' + side,
          yaw: p.yaw,
          center: point(x + u * Math.cos(p.yaw), y + u * Math.sin(p.yaw), z + p.height / 2),
          size: point(p.width / 2, 0.12, p.height),
        })
      }
    }
    for (const p of portals) leaves(p, fractions.get(p.id)!.fraction)
    landings.forEach((p, i) => leaves(p, elevator.openingAt(i)))
    boxes.push({
      kind: 'car',
      id: 'lift:platform',
      yaw: 0,
      center: point(lift.x, 0, elevator.z - 0.05),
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
    if (!Number.isFinite(x + y + z) || layout.surface(x, y, z, layers, body.radius) === null)
      return false
    const i = plates.findIndex((p) => Math.abs(p.z - z) < 0.27)
    if (
      i >= 0 &&
      i + 1 < plates.length &&
      Math.hypot(x - plates[i + 1].center[0], y - plates[i + 1].center[1]) <=
        plates[i + 1].radius &&
      z + body.height > plates[i + 1].z - slabDepth(i + 1)
    )
      return false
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
