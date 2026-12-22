import {
  interiorContext,
  interiorGraph,
  resolveNavigationEndpoint,
  type NavigationEndpoint,
  type NavigationInput,
  type NavigationReference,
} from '../navigation/register.js'
import type { Campus, CampusState } from '../index.js'
import { route, type RouteOptions } from './network.js'
import { requireFacilityIdentity, resolveFacilityIdentity } from '../core/facilities.js'
import { allowed, aircraft, facilities, roles, type Role } from './places.js'
export const devices = [
  'D01.vents',
  'F1.irrigation',
  'F2.irrigation',
  'E2.backup',
  'W1.treatment',
] as const
/** Equipment a session can switch on or off. */
export type Device = (typeof devices)[number]
/** A booking held by one person or party. `place` is a Facility UUID. */
export type Reservation = { actor: string; place: string; role: Role; count: number }
/** An aircraft arrival or departure recorded for one person, party or load. */
export type Transfer = {
  actor: string
  kind: keyof typeof aircraft
  phase: 'arrived' | 'departed'
  destination: string
  count: number
}
export type Snapshot = {
  schema: 'EC-P11/2'
  core: CampusState
  devices: Record<Device, boolean>
  reservations: Reservation[]
  transfers: Transfer[]
  wet: boolean
}
/** Original snapshots stored P12 register keys in reservations[].place. */
export type LegacySnapshot = Omit<Snapshot, 'schema'> & { schema: 'EC-P11/1' }
/** A completed session change. `id` names the actor, device, weather or snapshot format. */
export type Change = {
  action: 'control' | 'reserve' | 'release' | 'arrive' | 'depart' | 'restore' | 'weather'
  id: string
}
const validId = (id: string) =>
  typeof id === 'string' &&
  id.length > 0 &&
  id.length <= 160 &&
  id.trim() === id &&
  id !== '__proto__'
const quantity = (n: number) => Number.isSafeInteger(n) && n > 0
function validTransfer(t: Transfer) {
  return (
    t &&
    Object.keys(t).length === 5 &&
    typeof t.kind === 'string' &&
    validId(t.actor) &&
    validId(t.destination) &&
    Object.hasOwn(aircraft, t.kind) &&
    ['arrived', 'departed'].includes(t.phase) &&
    quantity(t.count) &&
    t.count <= (t.kind === 'passenger' ? 12 : 1)
  )
}
// Only explicit gate-to-door links join the two graphs.
const entryGates = new Map<string, NavigationReference>()
for (const link of interiorGraph.connections) {
  if (link.kind === 'door' && link.gate) entryGates.set(link.key, link.gate)
}
const exposed = ['B05', 'B06'].map(requireFacilityIdentity)
const rainClosures = new Set(exposed.map((p) => p.identifier))
export const closedInRain = (place: string) => {
  const facility = resolveFacilityIdentity(place)
  return !!facility && rainClosures.has(facility.identifier)
}
const wetBlocks = [
  ...exposed.flatMap(({ identifier }) => [identifier, identifier + '.inside']),
  'bowl',
  'forum-ramp',
  'forum-steps',
]
function validate(list: Reservation[], trips: Transfer[], wet: boolean) {
  const actors = new Set<string>(),
    loads = new Map<string, number>()
  let visitors = 0,
    cargo = 0
  for (const t of trips) {
    if (!validTransfer(t) || actors.has(t.actor)) return false
    actors.add(t.actor)
    if (t.phase === 'arrived' && t.kind === 'passenger') visitors += t.count
    if (t.phase === 'arrived' && t.kind === 'cargo') cargo++
  }
  if (visitors > 12 || cargo > 1) return false
  actors.clear()
  for (const a of list) {
    if (
      !a ||
      Object.keys(a).length !== 4 ||
      typeof a.place !== 'string' ||
      !validId(a.actor) ||
      actors.has(a.actor) ||
      !Object.hasOwn(facilities, a.place) ||
      (wet && rainClosures.has(a.place)) ||
      !roles.includes(a.role) ||
      !quantity(a.count)
    )
      return false
    const p = facilities[a.place],
      total = (loads.get(p.identifier) ?? 0) + a.count
    const trip = trips.find((t) => t.actor === a.actor)
    if (
      trip &&
      (trip.phase !== 'arrived' ||
        trip.count !== a.count ||
        (trip.kind === 'cargo') !== (a.role === 'service'))
    )
      return false
    if (!allowed(a.role, p.access) || total > p.capacity) return false
    actors.add(a.actor)
    loads.set(p.identifier, total)
  }
  return true
}
/**
 * Live state for the whole Site: weather, equipment, reservations, transfers and routes.
 *
 * The session trusts the roles and actor IDs it receives. The host must check who may act. Other
 * methods throw after `dispose`. Methods that change state also throw when called inside a listener.
 */
export interface DestinationSession {
  /** Tree Building model supplied by the caller, who also disposes it. */
  core: Campus
  /** Returns a detached JSON snapshot, including the core model's state. */
  snapshot(): Snapshot
  /**
   * Replaces the live state with a snapshot. Accepts the original `EC-P11/1` format too.
   *
   * An invalid snapshot throws a `RangeError` and leaves the session unchanged.
   */
  restore(input: Snapshot | LegacySnapshot): void
  /**
   * Records whether a piece of equipment should run.
   *
   * @param device - Equipment ID, such as `W1.treatment`.
   * @param on - Requested state.
   * @param role - Must be `service`.
   * @returns `false` if the role or device is not accepted, or if it would open the crown vents in
   * the rain.
   */
  control(device: Device, on: boolean, role: Role): boolean
  /**
   * Sets rain or dry weather. Rain closes the crown vents, cancels bookings at B05 and B06 and
   * blocks travel there. Dry weather does not reopen the vents or restore bookings.
   */
  weather(raining: boolean): boolean
  /**
   * Books places at a Facility for one person or party.
   *
   * @param actor - Host's ID for the person or party. Each can hold one booking.
   * @param place - Facility UUID, reference code or legacy key.
   * @param role - Role asserted by the host.
   * @param count - Number of places. Defaults to 1.
   * @returns `false` if the Facility is unknown, full, closed by rain or not open to the role. Also
   * `false` if the actor already has a booking, or if the count or role differs from their arrival.
   */
  reserve(actor: string, place: string, role: Role, count?: number): boolean
  /** Cancels a booking. Returns `false` if the actor has none. */
  release(actor: string): boolean
  /**
   * Records an aircraft arrival or departure. It does not move an aircraft.
   *
   * @param action - `arrive` starts a trip and `depart` closes it.
   * @param actor - Host's ID for the person, party or load.
   * @param kind - `passenger` or `cargo`.
   * @param destination - Site identifier of the other end of the trip.
   * @param count - Up to 12 passengers or one cargo load. Defaults to 1.
   * @returns `false` if the departure does not match its arrival, the actor has already arrived or
   * still holds a booking, or the Site already has 12 passengers or one cargo load.
   */
  transfer(
    action: 'arrive' | 'depart',
    actor: string,
    kind: Transfer['kind'],
    destination: string,
    count?: number,
  ): boolean
  /**
   * Finds an exterior route using current weather and doors. Doors must be fully open.
   *
   * @returns The route, or `null` when none is available.
   */
  travel(
    from: NavigationInput,
    to: NavigationInput,
    options?: RouteOptions,
  ): ReturnType<typeof route>
  /**
   * Finds a route inside the Tree Building. It does not check roles.
   *
   * @param from - Entrance, Level, Space or navigation reference.
   * @param to - Entrance, Level, Space or navigation reference.
   * @param stepFree - Excludes stairs when `true`. Defaults to `false`.
   * @returns Door, stair and elevator link IDs in order, or `null` when no route is available. The
   * list is empty when both ends share a walkable area.
   */
  interior(from: NavigationInput, to: NavigationInput, stepFree?: boolean): string[] | null
  /** Subscribes to completed changes. Call the returned function to unsubscribe. */
  on(fn: (e: Change) => void): () => boolean
  /** Ends the session and removes its listeners. The core model stays alive. */
  dispose(): void
}

/** Lightweight destination state. The caller retains ownership of the supplied B01. */
export function destinationSession(core: Campus): DestinationSession {
  const listeners = new Set<(event: Change) => void>()
  let disposed = false,
    emitting = false,
    restoring = false
  function active() {
    if (disposed) throw Error('Disposed destination session')
  }
  function ready() {
    active()
    if (emitting || restoring) throw Error('Cannot perform a reentrant destination change')
  }
  function emit(action: Change['action'], id: string) {
    emitting = true
    try {
      for (const fn of [...listeners])
        if (listeners.has(fn)) {
          try {
            fn({ action, id })
          } catch (e) {
            console.error('Destination listener failed', e)
          }
        }
    } finally {
      emitting = false
    }
    return true
  }
  let wet = false,
    reservations: Reservation[] = [],
    transfers: Transfer[] = []
  let equipment: Snapshot['devices'] = {
    'D01.vents': true,
    'F1.irrigation': false,
    'F2.irrigation': false,
    'W1.treatment': true,
    'E2.backup': true,
  }
  function snapshot(): Snapshot {
    active()
    return structuredClone({
      schema: 'EC-P11/2',
      core: core.getState(),
      devices: equipment,
      reservations,
      transfers,
      wet,
    })
  }
  function restore(input: Snapshot | LegacySnapshot) {
    ready()
    let s: Snapshot | LegacySnapshot
    try {
      s = structuredClone(input)
      // Upgrade only the private copy. Validate the complete result before changing live state.
      if (s?.schema === 'EC-P11/1' && Array.isArray(s.reservations)) {
        for (const r of s.reservations) {
          const record = resolveFacilityIdentity(r?.place)
          if (!record || record.legacyKey !== r.place) throw RangeError('Unknown legacy Facility')
          r.place = record.identifier
        }
        s = { ...s, schema: 'EC-P11/2' }
      }
    } catch {
      throw RangeError('Invalid destination snapshot')
    }
    if (
      !s ||
      s.schema !== 'EC-P11/2' ||
      typeof s.wet !== 'boolean' ||
      !s.devices ||
      Object.keys(s.devices).length !== devices.length ||
      devices.some((d) => typeof s.devices[d] !== 'boolean') ||
      (s.wet && s.devices['D01.vents']) ||
      !Array.isArray(s.reservations) ||
      !Array.isArray(s.transfers) ||
      !validate(s.reservations, s.transfers, s.wet)
    )
      throw RangeError('Invalid destination snapshot')
    // Core validates before committing. Stage the companion fields so
    // observers of the new core see the same revision of the destination.
    const previous = { equipment, wet, reservations, transfers }
    restoring = true
    try {
      equipment = s.devices
      wet = s.wet
      reservations = s.reservations
      transfers = s.transfers
      core.restoreState(s.core)
    } catch (error) {
      ;({ equipment, wet, reservations, transfers } = previous)
      throw error
    } finally {
      restoring = false
    }
    emit('restore', 'EC-P11')
  }
  function reserve(actor: string, place: string, role: Role, count = 1) {
    ready()
    const facility = resolveFacilityIdentity(place)
    if (!facility) return false
    const next = [...reservations, { actor, place: facility.identifier, role, count }]
    if (!validate(next, transfers, wet)) return false
    reservations = next
    return emit('reserve', actor)
  }
  function release(actor: string) {
    ready()
    if (!reservations.some((r) => r.actor === actor)) return false
    reservations = reservations.filter((r) => r.actor !== actor)
    return emit('release', actor)
  }
  function transfer(
    action: 'arrive' | 'depart',
    actor: string,
    kind: Transfer['kind'],
    destination: string,
    count = 1,
  ) {
    ready()
    const old = transfers.find((t) => t.actor === actor)
    if ((action !== 'arrive' && action !== 'depart') || reservations.some((r) => r.actor === actor))
      return false
    if (
      (action === 'depart' &&
        (!old ||
          old.phase !== 'arrived' ||
          old.kind !== kind ||
          old.count !== count ||
          old.destination !== destination)) ||
      (action === 'arrive' && old?.phase === 'arrived')
    )
      return false
    const next: Transfer[] = [
      ...transfers.filter((t) => t.actor !== actor),
      { actor, kind, phase: action === 'arrive' ? 'arrived' : 'departed', destination, count },
    ]
    if (!validate(reservations, next, wet)) return false
    transfers = next
    return emit(action, actor)
  }
  function control(device: Device, on: boolean, role: Role) {
    ready()
    if (
      role !== 'service' ||
      !devices.includes(device) ||
      typeof on !== 'boolean' ||
      (wet && device === 'D01.vents' && on)
    )
      return false
    equipment[device] = on
    return emit('control', device)
  }
  function weather(raining: boolean) {
    ready()
    if (typeof raining !== 'boolean') return false
    wet = raining
    if (wet) {
      const closing = equipment['D01.vents']
      equipment['D01.vents'] = false
      // Apply all closures before notifying listeners so every snapshot can be restored.
      const released = reservations.filter((r) => rainClosures.has(r.place))
      reservations = reservations.filter((r) => !rainClosures.has(r.place))
      if (closing) emit('control', 'D01.vents')
      for (const r of released) emit('release', r.actor)
    }
    return emit('weather', wet ? 'rain' : 'dry')
  }
  // A moving door can already clear the mesh probe. Live routes wait for full opening.
  function doorOpen(id: string) {
    const key = core.entities.get(id)?.doorKey
    return key !== undefined && core.doors.get(key)?.state === 'Open'
  }
  function travel(from: NavigationInput, to: NavigationInput, options: RouteOptions = {}) {
    active()
    const blocked = [...(options.blocked ?? [])]
    if (wet) blocked.push(...wetBlocks)
    for (const [door, gate] of entryGates) if (!doorOpen(door)) blocked.push(gate)
    return route(from, to, { ...options, blocked })
  }
  const portals = new Map(core.physics.portals.map((p) => [p.id, p]))
  let mesh: ReturnType<Campus['navigation']['build']> | undefined
  function interior(from: NavigationInput, to: NavigationInput, stepFree = false) {
    active()
    const origin = resolveNavigationEndpoint(interiorContext, from)
    const destination = resolveNavigationEndpoint(interiorContext, to)
    if (!origin || !destination) return null
    mesh ??= core.navigation.build()
    const links = mesh.available({ stepFree })
    // A region identifies a walkable area. The two exterior thresholds
    // need distinct approach nodes because they share that same area.
    type Node = number | string
    const edges = new Map<Node, { next: Node; id: string }[]>()
    const graph = mesh.polygons
    // All inputs for a particular point, side or Level resolve to the same frozen endpoint.
    const targets = new Map<NavigationEndpoint, Set<Node>>()
    function target(input: NavigationInput, region: Node) {
      const id = resolveNavigationEndpoint(interiorContext, input)
      if (!id) return
      if (!targets.has(id)) targets.set(id, new Set())
      targets.get(id)!.add(region)
    }
    for (const l of links) {
      const u = graph[l.from],
        v = graph[l.to]
      let start: Node = u.region,
        end: Node = v.region
      if (l.kind === 'door') {
        if (!doorOpen(l.id)) continue
        // The portal's positive local Y points inside. Select the outside
        // approach even if the bidirectional transition is stored in reverse.
        const portal = portals.get(l.id)
        if (portal) {
          const inward =
            (l.exit.y - l.entry.y) * Math.cos(portal.yaw) -
            (l.exit.x - l.entry.x) * Math.sin(portal.yaw)
          if (entryGates.has(l.id)) {
            if (inward > 0) start = l.id
            else end = l.id
          }
          target({ kind: 'side', transitionKey: l.id, side: 'outer' }, inward > 0 ? start : end)
          target({ kind: 'side', transitionKey: l.id, side: 'inner' }, inward > 0 ? end : start)
        }
      }
      if (l.kind === 'elevator' || l.kind === 'stairs') {
        const ascending = l.entry.z < l.exit.z
        target({ kind: 'side', transitionKey: l.id, side: 'lower' }, ascending ? start : end)
        target({ kind: 'side', transitionKey: l.id, side: 'upper' }, ascending ? end : start)
        target(u.floor, u.region)
        target(v.floor, v.region)
      }
      for (const [a, b] of [
        [start, end],
        [end, start],
      ]) {
        if (!edges.has(a)) edges.set(a, [])
        edges.get(a)!.push({ next: b, id: l.id })
      }
    }
    for (const d of mesh.destinations) {
      if (d.access) target(d.reference, graph[d.access.polygon].region)
    }
    const start = targets.get(origin),
      end = targets.get(destination)
    if (start === undefined || end === undefined) return null
    const seen = new Map<Node, string[]>()
    for (const region of start) seen.set(region, [])
    for (const [here, hops] of seen) {
      if (end.has(here)) return hops
      for (const e of edges.get(here) ?? [])
        if (!seen.has(e.next)) seen.set(e.next, [...hops, e.id])
    }
    return null
  }
  return {
    core,
    snapshot,
    restore,
    control,
    weather,
    reserve,
    release,
    transfer,
    travel,
    interior,
    on(fn: (e: Change) => void) {
      ready()
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    dispose() {
      disposed = true
      listeners.clear()
      mesh = undefined
    },
  }
}
