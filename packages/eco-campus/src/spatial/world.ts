import {
  addressAt,
  forumDatum,
  onDomeThreshold,
  verticalSpace,
  treeSpace,
  spaceOnPlan,
} from './space-location.js'
import { inOpenBay } from '../architecture/buildings/B01/plan.js'
import { resolveSpaceIdentity } from '../core/spaces.js'
import { levelAtElevation, requireLevelIdentity, resolveLevelIdentity } from '../core/levels.js'
import { footprintAt, siteAt, zoneAt } from '../expansion/plan.js'
import { requireZoneIdentity } from '../core/site-zones.js'
import { resolveFacilityIdentity } from '../core/facilities.js'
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
  rise,
  steps,
  type Layout,
  type Zone,
} from './collision/layout.js'

/** EC-LOCAL position in metres (x east, y north, z up), measured at the walker's feet. */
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
  siteIdentifier?: string
  zoneIdentifier?: string
  facilityIdentifier?: string
  levelIdentifier?: string
  spaceIdentifier?: string
  spatialAddress?: readonly string[]
  referenceCode?: string
  /** Existing controller key, also used by the P03.11 viewer. */
  doorKey?: string
}>
export type Spawn = Readonly<{ position: Position; heading: number }>
export const point = (x: number, y: number, z: number): Position => ({ x, y, z })
export const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export function inZone(zone: Zone, x: number, y: number) {
  const dx = x - zone.x,
    dy = y - zone.y
  if (!zone.size) return inOpenBay(zone, x, y)
  const c = Math.cos(zone.angle),
    s = Math.sin(zone.angle)
  return (
    Math.abs(dx * s - dy * c) <= zone.size[0] / 2 + 1e-9 &&
    Math.abs(dx * c + dy * s - (zone.depthOffset ?? 0)) <= zone.size[1] / 2 + 1e-9
  )
}

export function worldMetadata(layout: Layout, layers: LayerState) {
  const entities = new Map<string, Entity>(),
    spawns = new Map<string, Spawn>()
  const central = requireZoneIdentity('C')
  function add(e: Entity) {
    if (entities.has(e.id)) throw new Error('Duplicate campus ID ' + e.id)
    const facility =
      e.kind === 'building' || e.kind === 'dome' ? resolveFacilityIdentity(e.id) : undefined
    const owner = facility ?? (e.building ? resolveFacilityIdentity(e.building) : undefined)
    const level = e.floor && owner ? requireLevelIdentity(e.floor, owner.identifier) : undefined
    const space = resolveSpaceIdentity(e.kind === 'door' ? (e.doorKey ?? '') : e.id)
    entities.set(
      e.id,
      Object.freeze({
        ...e,
        siteIdentifier: central.siteIdentifier,
        zoneIdentifier: owner?.zoneIdentifier ?? central.identifier,
        ...(owner && { facilityIdentifier: owner.identifier }),
        ...(level && { levelIdentifier: level.identifier }),
        ...(space && { spaceIdentifier: space.identifier, spatialAddress: space.spatialAddress }),
        ...(space && e.kind !== 'door' && { referenceCode: space.referenceCode, name: space.name }),
        ...(level && e.kind === 'floor' && { referenceCode: level.referenceCode }),
        ...(facility && { name: facility.name, referenceCode: facility.referenceCode }),
        position: Object.freeze(e.position),
      }),
    )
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
  const spawnNames = new Map([
    ['E01', 'south-entrance'],
    ['E08', 'north-entrance'],
  ])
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
    const name = spawnNames.get(d.id)
    if (name && !d.floor)
      spawns.set(name, {
        position: point(...d.at(0, -2), 0),
        heading: d.angle + Math.PI / 2,
      })
  }
  function queryRadius(at: Position, radius: number, kind?: EntityKind) {
    if (typeof radius !== 'number' || !(radius >= 0)) throw new RangeError('Invalid search radius')
    if (![at.x, at.y, at.z].every(Number.isFinite)) throw new RangeError('Invalid search origin')
    return [...entities.values()]
      .filter((e) => (!kind || e.kind === kind) && distance(at, e.position) <= radius)
      .sort(
        (a, b) => distance(at, a.position) - distance(at, b.position) || a.id.localeCompare(b.id),
      )
  }
  const byLevel = plates.map((_, i) =>
    layout.zones.filter((z) => z.floor === i).sort((a, b) => Number(!!b.size) - Number(!!a.size)),
  )
  function locate({ x, y, z }: Position) {
    // Floor matching must not swallow the first or penultimate tread.
    const i = plates.findIndex((p) => Math.abs(p.z - z) < rise / (2 * steps))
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
    const vertical = verticalSpace(x, y, z)
    const zone = onPlate && !vertical ? byLevel[i].find((z) => inZone(z, x, y)) : undefined
    const room = zone?.size ? zone : undefined
    const planningZone = zoneAt(x, y)
    // Keep the dome footprint local to its perimeter and two ground thresholds.
    const [dx, dy, dz] = site.dome.center_xyz
    const onRim =
      Math.abs(z - dz) < 1e-6 &&
      (onDomeThreshold(x, y) || Math.abs(gap(x, y, dx, dy) - site.dome.radius) < 1e-6)
    const footprint =
      !building && planningZone && planningZone.legacyKey !== 'C' ? footprintAt(x, y) : undefined
    const key =
      building ??
      (vertical ? 'B01' : undefined) ??
      (onRim ? site.dome.id : footprint && levelAtElevation(footprint, z) ? footprint : undefined)
    const facility = key ? resolveFacilityIdentity(key) : undefined
    const level = onPlate
      ? requireLevelIdentity(plates[i].id, 'B01')
      : facility && key !== 'B01'
        ? levelAtElevation(facility.identifier, key === 'B06' ? forumDatum(x, y, z) : z)
        : undefined
    const match =
      vertical ??
      (onPlate
        ? treeSpace(i, x, y, zone?.id)
        : level && key && key !== 'B01'
          ? spaceOnPlan(key, level, x, y)
          : undefined)
    return {
      ...addressAt(match),
      spatialAddress:
        match?.spatialAddress ??
        level?.spatialAddress ??
        facility?.spatialAddress ??
        planningZone?.spatialAddress ??
        siteAt(x, y)?.spatialAddress,
      building,
      siteIdentifier: siteAt(x, y)?.identifier,
      zoneIdentifier: facility?.zoneIdentifier ?? planningZone?.identifier,
      facilityIdentifier: facility?.identifier,
      levelIdentifier: level?.identifier,
      floor: onPlate ? plates[i].id : undefined,
      room: room?.id,
      zone: zone?.id,
    }
  }
  function surface(at: Position) {
    const z = layout.surface(at.x, at.y, at.z, layers)
    return z === null || layout.moving.some((blocks) => blocks(at.x, at.y, z))
      ? null
      : point(at.x, at.y, z)
  }
  function move(from: Position, dx: number, dy: number) {
    const feet = { ...from }
    layout.advance(feet, dx, dy, layers)
    return feet
  }
  function resolveEntity(key: string) {
    return entities.get(
      resolveSpaceIdentity(key)?.legacyKey ??
        resolveLevelIdentity(key, 'B01')?.legacyKey ??
        resolveFacilityIdentity(key)?.legacyKey ??
        key,
    )
  }
  return {
    entities: entities as ReadonlyMap<string, Entity>,
    spawns: spawns as ReadonlyMap<string, Spawn>,
    spatial: { resolveEntity, queryRadius, locate, ground: grade, surface, move },
  }
}
