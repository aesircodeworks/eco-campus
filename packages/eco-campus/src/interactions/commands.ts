import { liftStops } from '../spatial/collision/layout.js'
import type { Slide } from './doors/entrances.js'
import type { Elevator } from './elevators/elevator.js'
import type { Position, worldMetadata } from '../spatial/world.js'
import { defaultRun, type Run } from '../systems/climate/climate.js'
import { seasons, type Control } from '../systems/lighting/solar.js'
export type Controls = Run & { lighting: Control }
export type Action = 'open' | 'close' | 'call' | 'go' | 'leave' | 'board' | 'dismiss'
export type EventType = 'door:opened' | 'door:closed' | 'lift:changed' | 'controls:changed'
export type CampusEvent = {
  type: EventType
  entityId: string
  phase?: Elevator['phase']
  target?: string
}
export function validControls(s: Controls) {
  return (
    !!s &&
    typeof s.auto === 'boolean' &&
    typeof s.closed === 'boolean' &&
    Number.isFinite(s.storm) &&
    s.storm >= 0 &&
    s.storm <= 100 &&
    typeof s.season === 'string' &&
    Object.hasOwn(seasons, s.season) &&
    ['auto', 'on', 'off'].includes(s.lighting) &&
    Object.keys(s).every((k) => Object.hasOwn(defaultRun(), k) || k === 'lighting')
  )
}

export function commands(
  world: ReturnType<typeof worldMetadata>,
  doors: ReadonlyMap<string, Slide>,
  elevator: Elevator,
) {
  const listeners = new Map<EventType, Set<(e: CampusEvent) => void>>()
  let disposed = false
  let dispatchDepth = 0
  let settings: Controls = { ...defaultRun(), lighting: 'auto' }
  function on(type: EventType, listener: (e: CampusEvent) => void) {
    if (disposed) return () => {}
    const set = listeners.get(type) ?? new Set()
    listeners.set(type, set)
    set.add(listener)
    return () => {
      set.delete(listener)
    }
  }
  function emit(type: EventType, entityId: string) {
    if (disposed) return
    const set = listeners.get(type)
    if (!set) return
    const event: CampusEvent =
      type === 'lift:changed'
        ? { type, entityId, phase: elevator.phase, target: liftStops[elevator.target].id }
        : { type, entityId }
    for (const fn of [...set]) {
      if (!set.has(fn) || disposed) continue
      try {
        dispatchDepth++
        fn({ ...event })
      } catch (error) {
        console.error('Campus event listener failed', type, error)
      } finally {
        dispatchDepth--
      }
    }
  }
  function configure(patch: Partial<Controls>) {
    const next = { ...settings, ...patch }
    if (!validControls(next)) throw new RangeError('Invalid environmental controls')
    if ((Object.keys(settings) as (keyof Controls)[]).every((k) => settings[k] === next[k])) return
    settings = next
    emit('controls:changed', 'B01')
  }
  function actions(id: string): Action[] {
    const e = world.entities.get(id)
    if (e?.doorKey) return [doors.get(e.doorKey)!.requested ? 'close' : 'open']
    if (e?.kind !== 'elevator') return []
    if (elevator.phase === 'parked') return ['call']
    if (elevator.phase === 'open') return e.floor === elevator.floor ? ['board', 'dismiss'] : []
    if (elevator.phase === 'inside') return e.floor === elevator.floor ? ['leave'] : ['go']
    return []
  }
  function nearby(at: Position, range = 2.5) {
    return world.spatial
      .queryRadius(at, range)
      .map((entity) => ({ entity, actions: actions(entity.id) }))
      .filter((item) => item.actions.length)
  }
  function interact(id: string, action: Action) {
    if (!actions(id).includes(action)) return false
    const e = world.entities.get(id)!
    if (action === 'open' || action === 'close') {
      doors.get(e.doorKey!)![action]()
      return true
    }
    return action === 'go' || action === 'call' ? elevator[action](e.floor!) : elevator[action]()
  }
  const tracked = [...world.entities.values()]
    .filter((e) => e.doorKey)
    .map((e) => {
      const door = doors.get(e.doorKey!)!
      return { id: e.id, door, state: door.state }
    })
  elevator.onPhaseChange = () => emit('lift:changed', 'lift:' + elevator.floor)
  // Report door transitions at the end of each door step, including guided walks.
  function observe(silent = false) {
    for (const entry of tracked) {
      const state = entry.door.state
      if (state === entry.state) continue
      entry.state = state
      if (!silent && (state === 'Open' || state === 'Closed'))
        emit(state === 'Open' ? 'door:opened' : 'door:closed', entry.id)
    }
  }
  return {
    api: {
      actions,
      interact,
      nearby,
      events: { on },
      configure,
      controls: () => ({ ...settings }),
    },
    dispatching: () => dispatchDepth > 0,
    restore: (value: Controls) => {
      settings = { ...value }
    },
    observe,
    dispose: () => {
      disposed = true
      listeners.clear()
      elevator.onPhaseChange = undefined
    },
  }
}
