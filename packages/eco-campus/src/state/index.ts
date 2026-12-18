import { advance, firstState, steps } from '../systems/climate/climate.js'
import { assertStep } from '../core/validation.js'
import { Door, type Slide } from '../interactions/doors/entrances.js'
import { validControls, type Controls, type commands } from '../interactions/commands.js'
import type { Elevator, LiftState } from '../interactions/elevators/elevator.js'

export const modelRevision = 'P03.11' as const
type Climate = ReturnType<typeof firstState>
export type CampusState = {
  schema: 1
  revision: typeof modelRevision
  doors: Record<string, { progress: number; requested: boolean; held?: boolean }>
  lift: LiftState
  controls: Controls
  climate: Climate
  elapsedSeconds: number
  /** Rounding error carried between fractional steps. Absent on exact boundaries. */
  timeError?: number
}
function validClimate(state: Climate) {
  const initial = firstState()
  return (
    state &&
    Object.keys(state).length === Object.keys(initial).length &&
    Object.keys(initial).every((key) => {
      const field = state[key as keyof Climate]
      if (key === 'temperatures')
        return (
          Array.isArray(field) &&
          field.length === initial.temperatures.length &&
          field.every(Number.isFinite)
        )
      return typeof field === 'number' && Number.isFinite(field) && field >= 0
    })
  )
}

export function persistence(
  doors: Map<string, Slide>,
  lift: Elevator,
  interactions: ReturnType<typeof commands>,
  refresh: () => void,
) {
  let climate = firstState(),
    elapsedSeconds = 0,
    timeError = 0
  function getState(): CampusState {
    return {
      schema: 1,
      revision: modelRevision,
      controls: interactions.api.controls(),
      lift: lift.snapshot(),
      elapsedSeconds,
      ...(timeError ? { timeError } : {}),
      climate: structuredClone(climate),
      doors: Object.fromEntries(
        [...doors].map(([key, d]) => [
          key,
          {
            progress: d.progress,
            requested: d.requested,
            ...(d instanceof Door && d.held ? { held: true } : {}),
          },
        ]),
      ),
    }
  }
  function restoreState(input: CampusState) {
    if (interactions.dispatching())
      throw new Error('Call restoreState after the event listener returns')
    const s = structuredClone(input)
    if (
      !s ||
      s.schema !== 1 ||
      s.revision !== modelRevision ||
      !s.doors ||
      Object.keys(s.doors).length !== doors.size ||
      !validControls(s.controls) ||
      !validClimate(s.climate) ||
      !Number.isSafeInteger(Math.trunc(s.elapsedSeconds)) ||
      !Number.isFinite(s.elapsedSeconds) ||
      (s.timeError !== undefined &&
        (!Number.isFinite(s.timeError) ||
          Math.abs(s.timeError) > Number.EPSILON * s.elapsedSeconds)) ||
      s.elapsedSeconds < 0
    )
      throw new RangeError('Invalid campus snapshot')
    for (const id of doors.keys()) {
      const d = s.doors[id]
      if (
        !d ||
        typeof d.requested !== 'boolean' ||
        (d.held !== undefined &&
          (typeof d.held !== 'boolean' || !(doors.get(id) instanceof Door))) ||
        !Number.isFinite(d.progress) ||
        d.progress < 0 ||
        d.progress > 1
      )
        throw new RangeError('Invalid door ' + id)
    }
    // Validate the lift before touching any door, scene object or study.
    lift.restore(s.lift)
    for (const [id, d] of doors) {
      if (d instanceof Door) {
        d.close()
        d.held = s.doors[id].held ?? false
      }
      d.progress = s.doors[id].progress
      d.requested = s.doors[id].requested
    }
    climate = s.climate
    elapsedSeconds = s.elapsedSeconds
    timeError = s.timeError ?? 0
    interactions.restore(s.controls)
    refresh()
    interactions.observe(true)
  }
  // The host chooses the study time scale independently of animation seconds.
  const interval = 3600 / steps
  function advanceEnvironment(seconds: number) {
    assertStep(seconds)
    if (seconds > 86400 * 7 || !Number.isSafeInteger(Math.trunc(elapsedSeconds + seconds)))
      throw new RangeError('Expected 0 to 7 days per step')
    if (seconds === 0) return structuredClone(climate)
    // Compensated summation keeps small host deltas when the clock is large.
    // Canonicalize a tick within floating-point precision, never a partial
    // step just after the last boundary.
    const delta = seconds - timeError
    let end = elapsedSeconds + delta
    const boundary = Math.round(end / interval) * interval
    let error = end - elapsedSeconds - delta
    if (boundary > elapsedSeconds && Math.abs(end - boundary) <= Number.EPSILON * end) {
      end = boundary
      error = 0
    }
    const run = interactions.api.controls()
    for (let i = Math.floor(elapsedSeconds / interval); i < Math.floor(end / interval); i++) {
      climate = advance(climate, run, i / steps).next
    }
    elapsedSeconds = end
    timeError = error
    return structuredClone(climate)
  }
  return { getState, restoreState, advanceEnvironment }
}
