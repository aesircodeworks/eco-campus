import { initialEnergy, design, hourResult, dispatch, branches } from '../energy/energy.js'
import {
  collect,
  capacity,
  detention,
  bufferCapacity,
  assumptions,
  zones,
} from '../irrigation/water.js'
import { solar, type Season } from '../lighting/solar.js'

export const steps = 6
export const dt = 1 / steps
export const moments = [
  { h: 9, title: 'Sunny morning', short: 'Morning' },
  { h: 14, title: 'Hot afternoon', short: 'Heat' },
  { h: 16 + 1 / 3, title: 'Tropical storm', short: 'Storm' },
  { h: 18, title: 'Cool evening', short: 'Evening' },
  { h: 22, title: 'Night', short: 'Night' },
]
export const defaultRun = () => ({
  closed: false,
  auto: true,
  storm: 60,
  season: 'equinox' as Season,
})
export type Run = ReturnType<typeof defaultRun>
export const totalArea = branches.reduce((n, b) => n + b.area, 0)
const dose = zones.reduce((n, z) => n + (z.area * assumptions.dose) / 1000, 0)
const bound = (value: number) => Math.min(1, Math.max(0, value))
// Illustrative repeatable weather. Adjacent keys interpolate in solar time.
// Hour, outdoor air, wind speed, wind from bearing, cloud fraction
const front = [
  [0, 20, 1.6, 180, 0.18],
  [5, 18, 1, 200, 0.07],
  [7, 20, 1.4, 255, 0.04],
  [9, 23, 3, 270, 0.06],
  [12, 31, 2, 288, 0.09],
  [14, 35, 2.8, 304, 0.12],
  [14.83, 33, 5, 320, 0.63],
  [15.5, 26, 7, 315, 0.91],
  [16, 24, 8.5, 294, 0.99],
  [16.5, 23, 6.2, 284, 0.93],
  [17, 22, 4, 270, 0.77],
  [18, 21, 2.7, 236, 0.28],
  [19, 20, 2, 214, 0.15],
  [22, 19, 1.5, 180, 0.07],
  [24, 20, 1.6, 180, 0.18],
]
export function weather(t: number, run: Run) {
  const h = t % 24
  const j = front.findIndex((row) => row[0] > h)
  const a = front[j - 1],
    b = front[j]
  const mix = (k: number) => a[k] + ((b[k] - a[k]) * (h - a[0])) / (b[0] - a[0])
  const wet = run.storm > 0
  const rate = h >= 15 && h < 17 ? run.storm * (h < 15.5 || h >= 16.5 ? 0.3 : 0.7) : 0
  const cloud = wet ? mix(4) : Math.min(0.15, mix(4))
  const speed = wet ? mix(2) : Math.min(mix(2), 3)
  const temperature = wet || h < 14 || h > 19 ? mix(1) : 35 - 3 * (h - 14)
  const sun = solar(h, run.season)
  const factor = 1 - 0.94 * cloud
  const daylight = Math.max(0, sun.direction[2]) * factor
  const lamps = Math.max(sun.automatic, rate > 0 ? 0.45 * bound(1 - daylight * 3) : 0)
  const period = rate > 0 ? 2 : sun.altitude < -12 ? 4 : h < 11 ? 0 : temperature > 26 ? 1 : 3
  return { h, rate, temperature, speed, bearing: mix(3), cloud, daylight, lamps, factor, period }
}
export function firstState() {
  return {
    tank: capacity * 0.4,
    gallery: 0,
    vault: 0,
    flush: assumptions.firstFlush,
    dry: 24,
    depth: 0,
    temperatures: branches.map(() => design.baseline),
    battery: design.storage * design.start,
  }
}
type State = ReturnType<typeof firstState>
export function advanceWater(
  s: State,
  w: Pick<ReturnType<typeof weather>, 'rate' | 'h'>,
  closed: boolean,
  pumps = { reuse: true, recovery: true },
) {
  const mm = w.rate * dt,
    wet = mm > 0
  const c = collect(closed, mm, s.flush)
  const dry = wet ? 0 : s.dry + dt
  // A six-hour gap separates events. Charge first flush just once, even when rain intensity changes.
  const flush =
    dry >= 6 ? assumptions.firstFlush : Math.max(0, s.flush - (c.diverted * 1000) / c.area)
  const captured = Math.min(c.harvest, capacity - s.tank)
  const overflow = c.harvest - captured
  const held = Math.min(detention - s.gallery, overflow)
  const buffered = Math.min(bufferCapacity - s.vault, overflow - held)
  const excess = overflow - held - buffered
  const scheduled = (w.h >= 6 && w.h < 6.5) || (w.h >= 19 && w.h < 19.5)
  const hold = wet || (!closed && s.dry < 12)
  const demand = scheduled && !hold ? dose * 2 * dt : 0
  const reuse = pumps.reuse ? Math.min(s.tank + captured, demand) : 0
  const returned =
    wet || !pumps.recovery ? 0 : Math.min(s.vault, 1.5 * dt, capacity - s.tank - captured + reuse)
  const drained = !wet && s.vault - returned < 1e-7 ? Math.min(s.gallery, 1.5 * dt) : 0
  const tank = s.tank + captured - reuse + returned
  const gallery = s.gallery + held - drained
  const vault = s.vault + buffered - returned + drained
  const depth = s.depth + mm
  return {
    ...c,
    loss: c.gross - c.runoff,
    mm,
    hold,
    scheduled,
    demand,
    reuse,
    unmet: demand - reuse,
    returned,
    drained,
    captured,
    held,
    overflow,
    buffered,
    excess,
    tank,
    gallery,
    vault,
    flush,
    dry,
    depth,
  }
}
const totals = () => ({
  pv: 0,
  grid: 0,
  load: 0,
  surplus: 0,
  cooling: 0,
  rain: 0,
  reuse: 0,
  excess: 0,
  harvest: 0,
  returned: 0,
  unmet: 0,
})
export function advance(state: State, run: Run, t: number) {
  const w = weather(t, run)
  const water = advanceWater(state, w, run.closed)
  const mean = state.temperatures.reduce(
    (n, temp, i) => n + (temp * branches[i].area) / totalArea,
    0,
  )
  const intake = w.temperature + (run.closed ? 4 : 1) * w.daylight
  const wet = w.rate > 0
  const shade = run.auto ? Math.round(bound((w.daylight - 0.12) * 1.32) * 100) : 65
  const vents = run.auto
    ? wet
      ? 0
      : Math.round((0.08 + 0.84 * bound((mean - intake) / 3) * bound((mean - 21) / 2)) * 100)
    : 80
  const stack = !run.auto || (!wet && mean > intake && mean > 21)
  const settings = {
    ...initialEnergy(),
    temperature: w.temperature,
    hour: w.h,
    season: run.season,
    closed: run.closed,
    bearing: w.bearing,
    speed: w.speed,
    vents,
    shade,
    stack,
  }
  const h = hourResult(settings, w.h, {
    sunFactor: w.factor,
    lamps: w.lamps,
    initial: state.temperatures,
    dt,
  })
  const lamps = w.lamps * 0.003 * totalArea
  const pump = ((water.returned + water.reuse) * 0.4) / dt
  const demand = h.demand + lamps + pump
  const power = dispatch(h.pv, demand, state.battery, design.storage, dt)
  const next: State = {
    tank: water.tank,
    gallery: water.gallery,
    vault: water.vault,
    dry: water.dry,
    flush: water.flush,
    depth: water.depth,
    temperatures: h.floors.map((f) => f.temperature),
    battery: power.state,
  }
  return { t, w, settings, h, water, lamps, pump, demand, power, next, state, mean }
}
export function simulate(run: Run, hours: 24 | 48 = 48) {
  let state = firstState()
  const total = totals()
  const frames = Array.from({ length: hours * steps }, (_, i) => {
    const frame = advance(state, run, i / steps)
    const { h, power, water } = frame
    total.pv += h.pv * dt
    total.grid += power.grid * dt
    total.load += frame.demand * dt
    total.surplus += power.surplus * dt
    total.cooling += h.cooling * dt
    total.rain += water.mm
    total.reuse += water.reuse
    total.excess += water.excess
    total.harvest += water.harvest
    total.returned += water.returned
    total.unmet += water.unmet
    state = frame.next
    return { ...frame, total: { ...total } }
  })
  return { frames, total, final: state }
}
export type Frame = ReturnType<typeof simulate>['frames'][number]
