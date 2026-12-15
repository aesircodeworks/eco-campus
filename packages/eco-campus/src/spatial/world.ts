import { buildings, gap, grade, plates, polar, site, type LayerState } from '../core/site.js'
import { entrances } from '../interactions/doors/entrances.js'
import { lobbyX } from '../interactions/elevators/elevator.js'
import {
  edge,
  floors,
  liftStops,
  stair,
  stairApproach,
  stairRadius,
  type Layout,
  type Zone,
} from './collision/layout.js'

/** Feet, in EC-LOCAL metres (east, north, up). */
export type Position = Readonly<{ x: number; y: number; z: number }>
export type EntityKind =
  | 'building'
  | 'basin'
  | 'floor'
  | 'room'
  | 'zone'
  | 'door'
  | 'elevator'
  | 'stairs'
  | 'tree'
  | 'dome'
export type Entity = Readonly<{
  id: string
  kind: EntityKind
  name: string
  position: Position
  floor?: string
  building?: string
  /** Existing controller key, also used by the P03.11 viewer. */
  doorKey?: string
}>
export type Spawn = Readonly<{ position: Position; heading: number }>
export const point = (x: number, y: number, z: number): Position => ({ x, y, z })
export const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export function inZone(zone: Zone, x: number, y: number) {
  const dx = x - zone.x,
    dy = y - zone.y
  if (!zone.size) return Math.hypot(dx, dy) <= zone.radius
  const c = Math.cos(zone.angle),
    s = Math.sin(zone.angle)
  return (
    Math.abs(dx * s - dy * c) <= zone.size[0] / 2 && Math.abs(dx * c + dy * s) <= zone.size[1] / 2
  )
}

export function worldMetadata(layout: Layout, layers: LayerState) {
  const entities = new Map<string, Entity>(),
    spawns = new Map<string, Spawn>()
  function add(e: Entity) {
    if (entities.has(e.id)) throw new Error('Duplicate campus ID ' + e.id)
    entities.set(e.id, Object.freeze({ ...e, position: Object.freeze(e.position) }))
  }
  for (const b of buildings)
    add({
      id: b.id,
      name: b.name,
      position: point(b.x, b.y, b.base_z),
      kind: b.id.startsWith('W') ? 'basin' : 'building',
    })
  add({
    id: 'D01',
    name: 'Main dome',
    kind: 'dome',
    position: point(site.dome.center_xyz[0], site.dome.center_xyz[1], 0),
  })
  add({ id: 'T01', name: 'Central tree', kind: 'tree', position: point(0, 0, 0) })
  plates.forEach((p, i) => {
    const parent = { building: 'B01', floor: p.id }
    add({
      ...parent,
      id: p.id,
      name: floors[i].name,
      kind: 'floor',
      position: point(p.center[0], p.center[1], p.z),
    })
    if (liftStops[i])
      add({
        ...parent,
        id: 'lift:' + p.id,
        kind: 'elevator',
        name: 'West elevator',
        position: point(lobbyX, 0, p.z),
      })
    for (const dir of ['up', 'down'] as const) {
      if (dir === 'up' ? i === plates.length - 1 : i === 0) continue
      const a = dir === 'up' ? stair.start - stairApproach : stair.end + stairApproach
      add({
        ...parent,
        id: 'stairs:' + p.id + ':' + dir,
        kind: 'stairs',
        name: 'East stairs ' + dir,
        position: point(...polar(0, 0, stairRadius, a), p.z),
      })
    }
  })
  for (const z of layout.zones) {
    const parent = { building: 'B01', floor: plates[z.floor].id }
    add({
      ...parent,
      id: z.id,
      kind: z.size ? 'room' : 'zone',
      name: z.title,
      position: point(z.x, z.y, z.z),
    })
    if (z.doorway)
      add({
        ...parent,
        id: 'door:' + z.id,
        doorKey: z.id,
        kind: 'door',
        name: z.title + ' door',
        position: point(...z.doorway, z.z),
      })
  }
  for (const d of entrances) {
    add({
      id: d.id,
      doorKey: d.id,
      kind: 'door',
      building: 'B01',
      floor: plates[d.floor].id,
      name: d.name,
      position: point(d.x, d.y, plates[d.floor].z),
    })
    if (!d.floor)
      spawns.set(d.id === 'E01' ? 'south-entrance' : 'north-entrance', {
        position: point(...d.at(0, -2), 0),
        heading: d.angle + Math.PI / 2,
      })
  }
  function queryRadius(at: Position, radius: number, kind?: EntityKind) {
    if (!Number.isFinite(radius) || radius < 0) throw new RangeError('Invalid search radius')
    return [...entities.values()]
      .filter((e) => (!kind || e.kind === kind) && distance(at, e.position) <= radius)
      .sort(
        (a, b) => distance(at, a.position) - distance(at, b.position) || a.id.localeCompare(b.id),
      )
  }
  function locate({ x, y, z }: Position) {
    const i = plates.findIndex((p) => Math.abs(p.z - z) < 0.27)
    const radius = Math.hypot(x, y)
    const angle = Math.atan2(y, x)
    const withinFootprint = (index: number) =>
      index >= 0 && radius >= plates[index].opening_radius && radius <= edge(index, angle)
    const onPlate = withinFootprint(i)
    // A storey occupies the space above its own offset plate. Between floors
    // the stairs and lift still belong to B01 without selecting a room.
    const storey = plates.findIndex(
      (p, index) => z >= p.z && index + 1 < plates.length && z < plates[index + 1].z,
    )
    const building =
      onPlate || withinFootprint(storey)
        ? 'B01'
        : buildings.find(
            (b) =>
              b.id !== 'B01' &&
              gap(x, y, b.x, b.y) <= b.radius &&
              z >= b.base_z - 0.01 &&
              z <= b.top_z + 0.01,
          )?.id
    const zones = onPlate
      ? layout.zones.filter((zone) => zone.floor === i && inZone(zone, x, y))
      : []
    const room = zones.find((zone) => zone.size)
    const zone = room ?? zones.sort((a, b) => gap(x, y, a.x, a.y) - gap(x, y, b.x, b.y))[0]
    return { building, floor: onPlate ? plates[i].id : undefined, room: room?.id, zone: zone?.id }
  }
  function surface(at: Position) {
    const z = layout.surface(at.x, at.y, at.z, layers)
    return z === null || layout.moving.some((blocks) => blocks(at.x, at.y, z))
      ? null
      : point(at.x, at.y, z)
  }
  function move(from: Position, dx: number, dy: number) {
    if (!Number.isFinite(Math.hypot(dx, dy))) throw new RangeError('Invalid displacement')
    const feet = { ...from }
    layout.advance(feet, dx, dy, layers)
    return feet
  }
  return {
    entities: entities as ReadonlyMap<string, Entity>,
    spawns: spawns as ReadonlyMap<string, Spawn>,
    spatial: { queryRadius, locate, ground: grade, surface, move },
  }
}
