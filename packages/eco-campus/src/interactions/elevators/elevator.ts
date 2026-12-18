import { requireLevelIdentity, resolveLevelIdentity } from '../../core/levels.js'
import { lift, liftStops } from '../../spatial/collision/layout.js'
import { assertStep } from '../../core/validation.js'

function stopIndex(level: string | number) {
  if (typeof level === 'number') return level
  const key = resolveLevelIdentity(level, 'B01')?.legacyKey
  return liftStops.findIndex((p) => p.id === key)
}

export const lobbyX = -9.59
const waitingX = lobbyX + 0.38
const carX = lift.x - 0.21
export const ease = (t: number) => t * t * (3 - 2 * t)
type Phase =
  | 'parked'
  | 'travel'
  | 'opening'
  | 'open'
  | 'boarding'
  | 'inside'
  | 'closing'
  | 'leaving'
  | 'shutting'

const doorTime = 1.02
const durations: Record<Exclude<Phase, 'travel'>, number> = {
  parked: 0,
  opening: doorTime,
  open: 0,
  boarding: 2.4,
  inside: 0,
  closing: doorTime,
  leaving: 1.5,
  shutting: doorTime,
}
function travelTime(from: number, to: number) {
  return 1 + Math.abs(liftStops[from].z - liftStops[to].z) / 3.6
}
function phaseDuration(phase: Phase, stop: number, target: number) {
  return phase === 'travel' ? travelTime(stop, target) : durations[phase]
}

export type LiftState = {
  phase: Phase
  stop: number
  target: number
  aboard: boolean
  time: number
  queued: number | null
}
// One visitor, one request at a time. Door leaves and passenger view are driven
// by a single clock. The walking collision map never grants access to an empty shaft.
export class Elevator {
  phase: Phase = 'parked'
  stop = 0
  target = 0
  z = liftStops[0].z
  door = 0
  aboard = false
  private time = 0
  private duration = 0
  private queued: number | null = null
  snapshot(): LiftState {
    const { phase, stop, target, aboard, time, queued } = this
    return { phase, stop, target, aboard, time, queued }
  }
  restore(s: LiftState) {
    const valid = (index: number) => Number.isInteger(index) && !!liftStops[index]
    if (!s || !valid(s.stop) || !valid(s.target) || typeof s.aboard !== 'boolean')
      throw new RangeError('Invalid lift state')
    const { phase, stop, target, aboard, time, queued } = s
    if (typeof phase !== 'string' || (phase !== 'travel' && !Object.hasOwn(durations, phase)))
      throw new RangeError('Invalid lift phase')
    const duration = phaseDuration(phase, stop, target)
    if (
      !Number.isFinite(time) ||
      time < 0 ||
      (duration ? time >= duration : time !== 0) ||
      (queued !== null &&
        (!valid(queued) || queued === stop || (phase !== 'boarding' && phase !== 'inside'))) ||
      (phase === 'travel' || phase === 'closing') !== (target !== stop) ||
      (phase !== 'travel' &&
        phase !== 'opening' &&
        aboard !== ['inside', 'closing', 'leaving'].includes(phase))
    )
      throw new RangeError('Invalid lift phase')
    this.stop = stop
    this.target = target
    this.aboard = aboard
    this.queued = queued
    this.start(phase, true)
    this.time = time
    this.z = liftStops[stop].z
    this.door = ['open', 'boarding', 'inside', 'leaving'].includes(phase) ? 1 : 0
    if (duration) this.tick(0)
  }
  get floor() {
    return liftStops[this.stop].id
  }
  get levelIdentifier() {
    return requireLevelIdentity(this.floor, 'B01').identifier
  }
  get moving() {
    return this.duration > 0 || this.queued !== null
  }
  get progress() {
    return this.duration ? Math.min(1, this.time / this.duration) : 0
  }
  openingAt(index: number) {
    return index === this.stop ? this.door : 0
  }
  onPhaseChange?: () => void
  private start(phase: Phase, silent = false) {
    this.phase = phase
    this.time = 0
    this.duration = phaseDuration(phase, this.stop, this.target)
    if (!silent) this.onPhaseChange?.()
  }
  private dispatch() {
    this.start(this.stop === this.target ? 'opening' : 'travel')
  }
  call(level: string | number) {
    const index = stopIndex(level)
    if (!liftStops[index] || this.phase !== 'parked') return false
    this.target = index
    this.dispatch()
    return true
  }
  dismiss() {
    if (this.phase !== 'open' || this.aboard) return false
    this.start('shutting')
    return true
  }
  board() {
    if (this.phase !== 'open') return false
    this.start('boarding')
    return true
  }
  go(level: string | number) {
    const index = stopIndex(level)
    if (!liftStops[index] || index === this.stop) return false
    if (this.phase === 'open') {
      this.queued = index
      return this.board()
    }
    if (this.phase !== 'inside') return false
    this.queued = null
    this.target = index
    this.start('closing')
    return true
  }
  leave() {
    if (this.phase !== 'inside') return false
    this.queued = null
    this.start('leaving')
    return true
  }
  // Leaving the guided view parks the model at the last completed stop.
  reset() {
    this.queued = null
    this.aboard = false
    this.target = this.stop
    this.z = liftStops[this.stop].z
    this.door = 0
    this.start('parked')
  }
  // The inside event can be a save point between boarding and closing.
  // Consume its queue on the next tick after restore, never during restore.
  private departIfQueued() {
    if (this.phase === 'inside' && this.queued !== null) this.go(this.queued)
  }
  tick(dt: number) {
    assertStep(dt)
    this.departIfQueued()
    if (!this.moving) return false
    this.time += dt
    const t = ease(this.progress)
    switch (this.phase) {
      case 'travel':
        this.z = liftStops[this.stop].z * (1 - t) + liftStops[this.target].z * t
        break
      case 'opening':
        this.door = t
        break
      case 'shutting':
      case 'closing':
        this.door = 1 - t
        break
    }
    if (this.progress < 1) return true
    const rest = this.time - this.duration
    switch (this.phase) {
      case 'boarding':
        this.aboard = true
        this.start('inside')
        this.departIfQueued()
        break
      case 'closing':
        this.dispatch()
        break
      case 'travel':
        this.stop = this.target
        this.start('opening')
        break
      case 'opening':
        this.start(this.aboard ? 'inside' : 'open')
        break
      case 'leaving':
        this.aboard = false
        this.start('shutting')
        break
      case 'shutting':
        this.start('parked')
        break
    }
    if (rest > 0) this.tick(rest)
    return true
  }
  // Walk through the open doorway before turning to face the atrium.
  view(lobby: number) {
    const p = this.progress
    let x = this.aboard ? carX : waitingX,
      turn = this.aboard ? 1 : 0
    if (this.phase === 'boarding') {
      x = waitingX + (carX - waitingX) * ease(Math.min(1, p / 0.66))
      turn = ease(Math.max(0, (p - 0.5) * 2))
    } else if (this.phase === 'leaving') x = carX + (lobbyX - carX) * ease(p)
    else if (this.phase === 'shutting' || this.phase === 'parked') {
      turn = 1
      x = lobbyX
    }
    return {
      x,
      y: 0,
      z: this.aboard ? this.z : liftStops[lobby].z,
      yaw: Math.PI * (turn - 0.5),
      pitch: -0.11,
    }
  }
}
