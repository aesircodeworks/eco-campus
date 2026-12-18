import { spacesForLevel, subspacesForSpace } from '../core/spaces.js'
import { levelsForFacility, levelAtElevation, levelIdentities } from '../core/levels.js'
import { liftStops } from '../spatial/collision/layout.js'
import { requireZoneIdentity } from '../core/site-zones.js'
import {
  facilityIdentities,
  requireFacilityIdentity,
  resolveFacilityIdentity,
  type FacilityIdentity,
} from '../core/facilities.js'
import { domePlan } from '../architecture/buildings/B07/index.js'
import { site, plates, polar, type XYZ } from '../core/site.js'
import { freezeData, type Frozen } from '../core/register.js'
import { dimensions, expansionPlan as plan, type ZoneId } from '../expansion/plan.js'
import { levels, walkNetwork } from '../terrain/network.js'
export const roles = Object.freeze(['visitor', 'hosted', 'resident', 'service'] as const)
export type Role = (typeof roles)[number]
export type Access = 'Public' | 'Hosted' | 'Resident' | 'Private' | 'Service'
export function allowed(role: Role, access: Access) {
  return (
    roles.includes(role) &&
    (access === 'Public' ||
      (access === 'Hosted'
        ? role !== 'visitor'
        : access === 'Service'
          ? role === 'service'
          : role === 'resident'))
  )
}
type Registration = {
  id: string
  name: string
  /** Legacy drawing key. Use zoneIdentifier for parent relationships. */
  zone: ZoneId
  center: XYZ
  entry: XYZ
  size: XYZ
  access: Access
  capacity: number
  phase: string
  brief: string
}
export type Facility = FacilityIdentity &
  Frozen<
    Omit<Registration, 'id' | 'name'> & { legacyName: string; levelIdentifiers: readonly string[] }
  >
/** @deprecated Use facilities by UUID or resolveFacility. The original id is a drawing key. */
export type Place = Facility & { readonly id: string }
const register: Registration[] = []
const briefs: Record<string, [string, Access, number, string]> = {
  B01: [
    'P03.18',
    'Public',
    46,
    'Ground floor demonstration at E01. E08 separates deliveries and residents. L03 is the final lift stop.',
  ],
  B02: [
    'P05',
    'Public',
    12,
    'Twelve focus seats around a clear spine. Felt screens and ceiling absorbers separate paired desks. Rear cabinet for filtered supply, data and power. Test sound isolation.',
  ],
  B03: [
    'P06',
    'Hosted',
    12,
    'Hosted demonstration benches on the south side. Staff prepare samples to the north. Transfer in sealed cases via E03, P07 and T2. Keep both groups apart by time.',
  ],
  B04: [
    'P07',
    'Public',
    12,
    'Four tables for three. Counter service on the south flank. Collect rain at the outer ring and keep the centre aisle clear.',
  ],
  B05: [
    'P07',
    'Public',
    12,
    'Shared drafting tables under two adjustable shades. Retract in storms, close exposed seats and move meetings to the Connect Lounge. Edge slots need a receiver.',
  ],
  B06: [
    'P08',
    'Public',
    36,
    'East ramp descends to the stage. West stair is a second approach. Keep P02 open at grade. Close the bowl in rain pending a sump, backup and discharge review.',
  ],
  B07: [
    'P12',
    'Hosted',
    domePlan.seats + domePlan.hosts,
    'Immersive presentation dome. Twelve audience seats and two hosts. Permanent perimeter garden, central presentation floor and switchable projection shell.',
  ],
  A1: [
    'P10.3',
    'Public',
    12,
    'Twelve lounge seats, reception and baggage storage west of the service bay. Wet arrivals use the covered walk via G01.',
  ],
  A2: [
    'P10.3',
    'Hosted',
    12,
    'Open-air apron with separate passenger and cargo transfer positions. Verify the aircraft geometry, door sill and clearance in the external project.',
  ],
  B1: [
    'P10.5',
    'Hosted',
    14,
    'Covered demonstration and sampling deck. Continue west to the gauges. Use the E01 demonstration in severe weather.',
  ],
  B2: ['P10.5', 'Hosted', 2, 'Rain gauges and weather mast. Staff supervision required.'],
  V1: [
    'P10.4',
    'Resident',
    34,
    'Common lodge with shared kitchen, dining and lounge. Private walks link homes and care.',
  ],
  V2: ['P10.4', 'Private', 6, 'Care rooms to the west. Laundry and linen storage to the east.'],
  F1: ['P10.6', 'Service', 6, 'Growing beds, irrigation manifolds and a centre harvest aisle.'],
  F2: ['P10.6', 'Service', 6, 'Growing beds, irrigation manifolds and a centre harvest aisle.'],
  F3: ['P10.6', 'Service', 4, 'Wash and sort before cold storage. Outbound carts use S5.'],
  S1: [
    'P10.2',
    'Service',
    8,
    'Incoming loads stop at S9 for receiving, sorting and dry storage. Keep a clear turning apron.',
  ],
  S2: ['P10.2', 'Service', 4, 'Workshop benches and spares. Use S10 independently of stores.'],
  E1: [
    'P10.7',
    'Service',
    3,
    'North-facing solar rows with maintenance aisles. Energy passes to E2 via E3.',
  ],
  E2: [
    'P10.7',
    'Service',
    4,
    'Battery racks and standby switchgear. Verify critical circuits and reserve fuel.',
  ],
  W1: [
    'P10.7',
    'Service',
    4,
    'Separated reuse and treatment tanks. Water quality and wastewater discharge remain open.',
  ],
  W2: [
    'P10.7',
    'Service',
    2,
    'Storm storage only. No routine release or automatic credit for spare capacity.',
  ],
  W3: [
    'P10.7',
    'Service',
    4,
    'Sort organics, returns and outbound waste for separate collection via S8.',
  ],
}
for (const q of Object.values(site.allocations)) {
  if (!q.entry) continue
  const [phase, access, capacity, brief] = briefs[q.id]
  register.push({
    id: q.id,
    name: q.id === 'B07' ? 'Immersive dome' : q.name,
    zone: 'C',
    center: [q.x, q.y, q.base_z],
    entry: [...q.entry] as XYZ,
    size: [q.radius * 2, q.radius * 2, q.top_z - q.base_z],
    phase,
    access,
    capacity,
    brief,
  })
}
register.push({
  id: 'D01',
  name: 'Main dome',
  zone: 'C',
  center: [0, -10, 0],
  entry: [0, -80, 0],
  size: [140, 140, 48],
  phase: 'P04',
  access: 'Public',
  capacity: 46,
  brief:
    'Two gate openings, a ventilated crown and north solar field. Only the original 12° sector feeds B01. The other sectors need independent outfalls.',
})
const spurs: Record<string, string> = {
  A1: 'T1',
  A2: 'A3',
  B1: 'T2',
  B2: 'B3',
  V1: 'R1',
  V2: 'R3',
  F1: 'F4',
  F2: 'F5',
  F3: 'S5',
  S1: 'S9',
  S2: 'S10',
  E1: 'E3',
  E2: 'S6',
  W1: 'S7',
  W2: 'W4',
  W3: 'S8',
}
for (const [id, q] of Object.entries(plan.footprints)) {
  const zone = q.zone as ZoneId,
    { x, y, width, depth } = dimensions(q.rect)
  const spur = walkNetwork.filter((n) => n.id === (spurs[id] ?? 'D' + id.slice(1)))
  const entry = ['A1', 'A2', 'V1', 'V2'].includes(id) ? spur[0].a : spur.at(-1)!.b
  const [phase, access, capacity, brief] = briefs[id] ?? [
    'P10.4',
    'Private',
    2,
    'Two individual rooms, shared entry, washroom and a shaded terrace. Access from the private walk.',
  ]
  register.push({
    id,
    name: id.startsWith('H') ? 'Paired home' : q.name,
    zone,
    center: [x, y, levels[zone]],
    entry: [...entry],
    size: [width, depth, 3.6],
    phase,
    access,
    capacity,
    brief,
  })
}
// Join the frozen identities to their original drawings without rewriting either geometry source.
const byIdentifier: Record<string, Facility> = Object.create(null)
const byLegacyKey: Record<string, Place> = Object.create(null)
for (const { id, name: legacyName, ...geometry } of register) {
  const identity = requireFacilityIdentity(id)
  if (
    identity.legacyKey !== id ||
    identity.zoneKey !== geometry.zone ||
    byIdentifier[identity.identifier]
  )
    throw Error('Invalid Facility registration ' + id)
  const levelIdentifiers = Object.freeze(
    levelsForFacility(identity.identifier).map((l) => l.identifier),
  )
  if (
    !levelAtElevation(identity.identifier, geometry.entry[2]) ||
    !levelAtElevation(identity.identifier, geometry.center[2])
  )
    throw Error('Unregistered Facility elevation ' + id)
  const facility = freezeData({ ...identity, ...geometry, legacyName, levelIdentifiers })
  byIdentifier[identity.identifier] = facility
  byLegacyKey[id] = Object.freeze({ ...facility, id })
}
if (register.length !== Object.keys(facilityIdentities).length)
  throw Error('Incomplete Facility register')

export const facilities: Readonly<Record<string, Facility>> = Object.freeze(byIdentifier)
/** @deprecated Original P12 keys only. Use facilities or resolveFacility for new code. */
export const places: Readonly<Record<string, Place>> = Object.freeze(byLegacyKey)

export function resolveFacility(key: string): Facility | undefined {
  const identity = resolveFacilityIdentity(key)
  return identity && facilities[identity.identifier]
}

export function requireFacility(key: string): Facility {
  return facilities[requireFacilityIdentity(key).identifier]
}

/** Old and current names are searchable, never unique. In particular all 17 homes share a name. */
export function findFacilitiesByName(name: string): Facility[] {
  return Object.values(facilities).filter((p) => p.name === name || p.legacyName === name)
}

export function facilitiesInZone(key: string): Facility[] {
  const zone = requireZoneIdentity(key)
  return Object.values(facilities).filter((f) => f.zoneIdentifier === zone.identifier)
}

export const destinationFrame = plan.frame
/** @deprecated Original MP-X01 drawings. Use siteZones by UUID or resolveZone. */
export const destinationZones = plan.zones
/** All 46 Levels. Use identifier for identity. The original five drawing IDs remain readable. */
export const destinationLevels = Object.freeze(
  Object.values(levelIdentities).map((level) => {
    const plate = plates.find((p) => p.id === level.legacyKey)
    const [x, y] = facilities[level.facilityIdentifier].center
    return Object.freeze({
      ...level,
      spaceIdentifiers: Object.freeze(spacesForLevel(level.identifier).map((s) => s.identifier)),
      id: level.legacyKey ?? level.identifier,
      z: level.elevationM,
      center: Object.freeze(plate ? [...plate.center] : [x, y]),
      lift: liftStops.some((stop) => stop.id === level.legacyKey),
    })
  }),
)
/** Aligned columns for the viewer and verification Facility exports. */
export function descendantColumns(levels: readonly string[]) {
  const spaces = levels.flatMap((level) => spacesForLevel(level))
  const parts = spaces.flatMap((space) => subspacesForSpace(space.identifier))
  return [spaces, parts].flatMap((records) => [
    JSON.stringify(records.map((r) => r.identifier)),
    JSON.stringify(records.map((r) => r.referenceCode)),
  ])
}
export const displayPoint = ([x, y, z]: Readonly<XYZ>): XYZ => [x, z, -y]
export const localPoint = ([x, y, z]: Readonly<XYZ>): XYZ => [x, -z, y]
export const forumRamp = freezeData<XYZ[]>([
  [0, -56, 0],
  ...Array.from({ length: 49 }, (_, i): XYZ => [
    ...polar(0, -44, 10, -Math.PI / 2 + (Math.PI * i) / 48),
    (-1.5 * i) / 48,
  ]),
  [0, -38, -1.5],
  [0, -44, -1.5],
])
export const forumStair = freezeData(
  Array.from({ length: 7 }, (_, i): XYZ => [-12 + i, -44, -i * 0.25]),
)
export const aircraft = freezeData({
  passenger: {
    door: [0, -192, 1.52] as XYZ,
    heading: 0,
    axis: [0, 1, 0] as XYZ,
    departureAxis: [0, -1, 0] as XYZ,
    arrival: 'A2',
    lobby: 'A1',
    return: 'A2',
  },
  cargo: {
    door: [24, -192, 1.52] as XYZ,
    heading: 0,
    axis: [0, 1, 0] as XYZ,
    departureAxis: [0, -1, 0] as XYZ,
    arrival: 'cargo',
    lobby: 'dispatch',
    return: 'cargo',
  },
})
// A door pose expressed in aircraft-local EC axes. Heading increases clockwise from north.
export function alignDoor(kind: keyof typeof aircraft, offset: Readonly<XYZ>, heading: number) {
  if (
    !Object.hasOwn(aircraft, kind) ||
    !Number.isFinite(heading) ||
    !Array.isArray(offset) ||
    offset.length !== 3 ||
    ![...offset].every(Number.isFinite)
  )
    throw RangeError('Invalid pose')
  const port = aircraft[kind],
    a = ((port.heading - heading) * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a)
  const [x, y, z] = offset
  return {
    origin: [port.door[0] - c * x - s * y, port.door[1] + s * x - c * y, port.door[2] - z] as XYZ,
    heading: port.heading - heading,
  }
}
