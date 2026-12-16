import { series } from './weather2024.js'
import { siteSun } from '../systems/stormwater/weather.js'
import { advanceWater, firstState, steps, dt, totalArea } from '../systems/climate/climate.js'
import { schedule } from '../systems/electrical/schedule.js'
import {
  design,
  intakeTemperature,
  hourResult,
  initialEnergy,
  dispatch,
  branches,
} from '../systems/energy/energy.js'
import type { XYZ } from '../core/site.js'
export const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
const bound = (v: number) => Math.max(0, Math.min(1, v))
const parseSeries = () =>
  series.split('\n').map((s) => (s ? s.split(',').map((v) => Number(v) / 10) : null))
let cache: ReturnType<typeof parseSeries> | undefined
const readings = () => (cache ??= parseSeries())
export function observation(i: number) {
  const data = readings()
  if (!Number.isInteger(i) || i < 0 || i >= data.length) throw RangeError('Invalid hour')
  let index = i
  if (!data[i])
    for (let hours = 24; hours < data.length; hours += 24) {
      if (data[i - hours]) {
        index = i - hours
        break
      }
      if (data[i + hours]) {
        index = i + hours
        break
      }
    }
  const [rain, temperature, humidity, speed, bearing, radiation] = data[index]!
  return { rain, temperature, humidity, speed, bearing, radiation, imputed: index !== i, index }
}
const totals = () => ({
  hours: 0,
  gaps: 0,
  rain: 0,
  measuredRain: 0,
  radiation: 0,
  hot: 0,
  daylight: 0,
  occupied: 0,
  pv: 0,
  cooling: 0,
  load: 0,
  grid: 0,
  surplus: 0,
  charge: 0,
  discharge: 0,
  harvest: 0,
  irrigation: 0,
  unmet: 0,
  excess: 0,
  diverted: 0,
  peak: 0,
  peakHour: 0,
  maxStorage: 0,
  temperature: 0,
  humidity: 0,
})
type Totals = ReturnType<typeof totals>
const add = (a: Totals, b: Totals) => {
  if (b.peak > a.peak) {
    a.peak = b.peak
    a.peakHour = b.peakHour
  }
  a.maxStorage = Math.max(a.maxStorage, b.maxStorage)
  for (const k of Object.keys(a) as (keyof Totals)[])
    if (k !== 'peak' && k !== 'peakHour' && k !== 'maxStorage') a[k] += b[k]
}
const rad = Math.PI / 180
export type PowerSample = {
  index: number
  dt: number
  pv: number
  load: number
  ghi: number
  rain: number
  temperature: number
}
export function annual(
  { auto = true, closed = false, zeroGapRain = false, wind = 1 } = {},
  sample?: (p: PowerSample) => void,
) {
  if (!Number.isFinite(wind) || wind < 0 || wind > 2) throw RangeError('Invalid wind multiplier')
  const state = firstState()
  const monthly = months.map(totals)
  const total = totals()
  const base = initialEnergy()
  const first = Date.UTC(2024, 0, 1)
  const data = readings()
  const capacity = branches.map((_, i) =>
    schedule
      .filter((s) => s.group === 'cooling' && s.floor === i)
      .reduce((sum, s) => sum + s.kW, 0),
  )
  const ordinary = schedule.filter((s) => s.group !== 'cooling')
  const initialLocal = state.tank
  for (let i = 0; i < data.length; i++) {
    const w = observation(i),
      rate = w.imputed && zeroGapRain ? 0 : w.rain
    const h = i % 24,
      month = new Date(first + i * 3600000).getUTCMonth()
    const sun = siteSun('2024-01-01', i + 0.5)
    const alt = sun.altitude * rad,
      bearing = sun.bearing * rad
    const direction: XYZ = [
      Math.sin(bearing) * Math.cos(alt),
      Math.cos(bearing) * Math.cos(alt),
      Math.sin(alt),
    ]
    const sz = Math.max(0, direction[2])
    // Scale the existing illustrative beam model with hourly global radiation.
    // Limit low-sun amplification. No direct/diffuse or canopy reconstruction.
    const ghi = w.radiation / 3600
    const factor = sz > 0 ? bound(ghi / Math.max(0.08, 0.92 * sz ** 1.5)) : 0
    const daylight = bound(ghi / 0.32),
      busy = h >= 8 && h < 19
    const lamps = auto ? Math.max(1 - daylight, rate > 0 ? 0.35 : 0) : 1
    const sky = {
      direction,
      altitude: sun.altitude,
      azimuth: sun.azimuth,
      beam: factor,
      daylight,
      automatic: 1 - daylight,
    }
    const bucket = monthly[month]
    bucket.hours++
    bucket.temperature += w.temperature
    bucket.humidity += w.humidity
    if (w.imputed) bucket.gaps++
    else bucket.measuredRain += rate
    bucket.radiation += ghi
    bucket.rain += rate
    if (busy) {
      bucket.occupied++
      if (ghi >= 0.12) bucket.daylight++
    }
    for (let j = 0; j < steps; j++) {
      const clock = h + j * dt
      const water = advanceWater(state, { h: clock, rate }, closed)
      Object.assign(state, {
        tank: water.tank,
        gallery: water.gallery,
        vault: water.vault,
        flush: water.flush,
        dry: water.dry,
        depth: water.depth,
      })
      bucket.harvest += water.harvest
      bucket.diverted += water.diverted
      bucket.excess += water.excess
      bucket.irrigation += water.reuse
      bucket.unmet += water.unmet
      bucket.maxStorage = Math.max(bucket.maxStorage, water.tank + water.gallery + water.vault)
      const mean = branches.reduce((n, b, k) => n + state.temperatures[k] * b.area, 0) / totalArea
      const intake = intakeTemperature(w.temperature, closed, sz, factor)
      const vents = auto
        ? rate
          ? 0
          : Math.round((0.08 + 0.84 * bound((mean - intake) / 3) * bound((mean - 21) / 2)) * 100)
        : 80
      const settings = {
        ...base,
        temperature: w.temperature,
        bearing: w.bearing,
        speed: w.speed * wind,
        closed,
        hour: clock,
        vents,
        shade: auto ? Math.round(bound((daylight - 0.12) * 1.32) * 100) : 65,
        stack: !auto || (!rate && mean > intake && mean > 21),
      }
      const result = hourResult(settings, clock, {
        sun: sky,
        sunFactor: factor,
        lamps,
        initial: state.temperatures,
        dt,
      })
      let load = 0
      for (const b of ordinary) {
        const x = b.emergency
          ? b.kW
          : b.group === 'fans'
            ? b.kW * (busy ? 1 - (0.65 * vents) / 100 : 0.15)
            : b.group === 'lift'
              ? busy
                ? b.kW * 0.12
                : 0.08
              : b.group === 'sockets'
                ? b.kW * (busy ? 0.75 : 0.12)
                : b.group === 'reuse'
                  ? (water.reuse * 0.4) / dt
                  : b.group === 'recovery'
                    ? (water.returned * 0.4) / dt
                    : b.kW * lamps
        load += Math.min(b.kW, x)
      }
      for (const [floor, f] of result.floors.entries()) {
        const kw = Math.min(capacity[floor], f.cooling)
        load += kw
        bucket.cooling += kw * dt
        state.temperatures[floor] =
          f.temperature +
          ((f.cooling - kw) * design.cop * dt) / (branches[floor].area * design.heatCapacity)
      }
      if (busy && state.temperatures.some((t) => t > 28)) bucket.hot += dt
      sample?.({ index: i, dt, pv: result.pv, load, ghi, rain: rate, temperature: w.temperature })
      const power = dispatch(result.pv, load, state.battery, design.storage, dt)
      state.battery = power.state
      bucket.load += load * dt
      bucket.pv += result.pv * dt
      for (const k of ['charge', 'discharge', 'grid', 'surplus'] as const)
        bucket[k] += power[k] * dt
      if (load > bucket.peak) {
        bucket.peak = load
        bucket.peakHour = i + j * dt
      }
    }
  }
  for (const t of monthly) add(total, t)
  const finalLocal = state.tank + state.gallery + state.vault
  return {
    auto,
    closed,
    wind,
    zeroGapRain,
    total,
    monthly,
    finalLocal,
    finalBattery: state.battery,
    waterError: initialLocal + total.harvest - total.irrigation - total.excess - finalLocal,
    energyError:
      total.grid + total.pv + total.discharge - total.charge - total.surplus - total.load,
  }
}
export type Year = ReturnType<typeof annual>
export function yearCSV(years: Year[]) {
  const names = Object.keys(totals()) as (keyof Totals)[]
  return [
    [
      'automatic',
      'D01_closed',
      'wind_multiplier',
      'dry_gaps',
      'month',
      ...names.map((k) =>
        k === 'temperature' ? 'mean_temperature_C' : k === 'humidity' ? 'mean_humidity_pct' : k,
      ),
    ],
    ...years.flatMap((y) =>
      [...y.monthly, y.total].map((row, i) => [
        y.auto,
        y.closed,
        y.wind,
        y.zeroGapRain,
        months[i] ?? 'Annual',
        ...names.map(
          (k) =>
            +(k === 'temperature' || k === 'humidity' ? row[k] / row.hours : row[k]).toFixed(5),
        ),
      ]),
    ),
  ]
    .map((r) => r.join(','))
    .join('\r\n')
}
