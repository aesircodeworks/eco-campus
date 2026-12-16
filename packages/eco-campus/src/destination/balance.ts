import { annual, months } from '../coordination/annual.js'
import { csv } from '../coordination/geometry.js'
import { modules, dispatch, design } from '../systems/energy/energy.js'
import { domeArea, assumptions } from '../systems/irrigation/water.js'
import { site, type XYZ } from '../core/site.js'
import { transferPath } from '../systems/stormwater/index.js'
import { route } from './network.js'
export const corridors: Record<string, XYZ[]> = {
  'Storm transfer': transferPath,
  'Power reserve': [
    [195, 145, -1],
    [195, 99, -1],
    [5, 99, -1],
    [5, 36, -1],
    [21.2, 33.5, -1],
  ],
  'Water reserve': [
    [161, -8, -1.6],
    [132, -8, -1.6],
    [132, 102, -1.6],
    [63, 102, -1.6],
    [63, 127, -1.6],
  ],
}
export function domeRunoff(rainMM: number) {
  if (!Number.isFinite(rainMM) || rainMM < 0) throw RangeError('Invalid rain depth')
  const area = Math.PI * site.dome.radius ** 2
  const runoff = (area * rainMM * assumptions.domeYield) / 1000
  const connected = (runoff * domeArea) / area
  return { area, runoff, connected, unassigned: runoff - connected, modules: modules.length }
}
export function laneCheck(width = 1.12, length = 2.4, turnRadius = 2.2) {
  if (![width, length, turnRadius].every((n) => Number.isFinite(n) && n > 0))
    throw RangeError('Invalid cart')
  const cart = route('dispatch', 'cart-lane', { role: 'service' })!
  if (cart.width === null) throw Error('Missing freight corridor')
  const shoulder = (cart.width - width) / 2
  const turningDiameter = 2 * Math.hypot(turnRadius + width / 2, length / 2)
  return {
    width,
    length,
    shoulder,
    turningDiameter,
    apron: 8,
    turnMargin: (8 - turningDiameter) / 2,
    separation: 2.5 - width / 2 - 0.9,
    straight: 60,
  }
}
export const assumptionsP10 = {
  growingArea: 8 * 4.5 * 49,
  kgPerM2: 8,
  foodKg: 1.5,
  waterL: 95,
  coldKg: 480,
  fieldKW: 22 * 14 * 3.6 * 0.21,
  storage: 600,
  criticalKW: 24,
  backupKW: 35,
}
const bucket = () => ({
  load: 0,
  pv: 0,
  charge: 0,
  discharge: 0,
  import: 0,
  spill: 0,
  peak: 0,
  criticalGap: 0,
  backup: 0,
  minStorage: Infinity,
  endStorage: 0,
  fullHours: 0,
  irrigation: 0,
  farmKWh: 0,
  water: 0,
  grey: 0,
  solid: 0,
  organics: 0,
  unassigned: 0,
})
type Totals = ReturnType<typeof bucket>
export function balance({
  visitors = 12,
  yieldFactor = 1,
  solarFactor = 1,
  backup = true,
  closed = true,
} = {}) {
  if (
    !Number.isInteger(visitors) ||
    visitors < 0 ||
    visitors > 12 ||
    ![yieldFactor, solarFactor].every((n) => Number.isFinite(n) && n >= 0 && n <= 2)
  )
    throw RangeError('Invalid scenario')
  const u = assumptionsP10,
    people = 34 + visitors,
    total = bucket(),
    monthly = months.map(bucket)
  let battery = u.storage * 0.5
  const index = Array.from({ length: 8784 }, (_, i) =>
    new Date(Date.UTC(2024, 0, 1, i)).getUTCMonth(),
  )
  const reference = annual({ closed }, ({ index: i, dt, pv, load, ghi, rain, temperature }) => {
    const h = i % 24,
      busy = h >= 7 && h < 20
    const farm = 3.6 + (busy ? 3.1 : 0) + 0.4 * Math.max(0, temperature - 27)
    const other = 14 + people * (busy ? 0.32 : 0.15) + (busy ? 13 : 2)
    const demand = load + farm + other
    const supply = (pv + ghi * u.fieldKW * design.acYield) * solarFactor
    const power = dispatch(supply, demand, battery, u.storage, dt)
    battery = power.state
    const standby = backup ? Math.min(power.grid, u.backupKW) : 0
    const unserved = Math.max(
      0,
      Math.min(demand, u.criticalKW) - supply - power.discharge - standby,
    )
    const water = (people * u.waterL) / 24000
    const irrigation = (u.growingArea * (0.035 + ghi * 0.42)) / 1000
    const runoff = closed ? domeRunoff(rain).unassigned * dt : 0
    for (const v of [monthly[index[i]], total]) {
      v.load += demand * dt
      v.pv += supply * dt
      v.farmKWh += farm * dt
      v.charge += power.charge * dt
      v.discharge += power.discharge * dt
      v.import += (power.grid - standby) * dt
      v.backup += standby * dt
      v.spill += power.surplus * dt
      v.criticalGap += unserved * dt
      v.peak = Math.max(v.peak, demand)
      v.minStorage = Math.min(v.minStorage, battery)
      v.endStorage = battery
      if (battery >= u.storage - 0.01) v.fullHours += dt
      v.irrigation += irrigation * dt
      v.water += water * dt
      v.grey += water * 0.8 * dt
      v.solid += (people * 0.85 * dt) / 24
      v.organics += (people * 0.85 * 0.55 * dt) / 24
      v.unassigned += runoff
    }
  })
  const crop = u.growingArea * u.kgPerM2 * yieldFactor,
    demand = people * u.foodKg * 366
  return {
    people,
    solarFactor,
    yieldFactor,
    backup,
    closed,
    total,
    monthly,
    reference,
    crop,
    demand,
    foodImports: Math.max(0, demand - crop),
    coldDays: u.coldKg / (people * u.foodKg),
    energyError:
      total.pv +
      total.backup +
      total.import +
      total.discharge -
      total.load -
      total.spill -
      total.charge,
  }
}
export function balanceCSV(s: ReturnType<typeof balance>) {
  const keys = Object.keys(s.total) as (keyof Totals)[]
  return csv([
    [
      'people',
      'pv_factor',
      'crop_factor',
      'backup',
      'closed',
      'month',
      'rain_mm',
      'B01_kWh',
      'annual_crop_kg',
      'annual_food_imports_kg',
      ...keys,
    ],
    ...[...s.monthly, s.total].map((r, i) => {
      const b = s.reference.monthly[i] ?? s.reference.total
      return [
        s.people,
        s.solarFactor,
        s.yieldFactor,
        s.backup,
        s.closed,
        months[i] ?? 'Year',
        b.rain,
        b.load,
        s.crop,
        s.foodImports,
        ...keys.map((k) => r[k]),
      ]
    }),
  ])
}
