import { bayCount, bayPoint, openingBay } from '../../interactions/doors/entrances.js'
import { edge, facadeRadius, rad } from '../../spatial/collision/layout.js'
import { plates, site, TAU, type XYZ } from '../../core/site.js'
import { solar, type Season } from '../lighting/solar.js'
import { sector, shellPoint } from '../irrigation/water.js'

// All coefficients are scenario assumptions. Each hour uses an independent
// one-hour building response from the same baseline, with battery carry-over.
export const design = {
  moduleWidth: 1.12,
  moduleLength: 2,
  efficiency: 0.21,
  acYield: 0.84,
  storage: 180,
  limit: 55,
  transfer: 0.94,
  start: 0.5,
  baseline: 25,
  cop: 3.4,
  glass: 0.32,
  heatCapacity: 0.034,
  clearHeight: 4.57,
}
export const scenarios = {
  breeze: {
    temperature: 23,
    speed: 3,
    bearing: 270,
    hour: 10,
    season: 'equinox' as Season,
    closed: false,
  },
  heat: {
    temperature: 34,
    speed: 1.5,
    bearing: 45,
    hour: 15,
    season: 'december' as Season,
    closed: false,
  },
  purge: {
    temperature: 19,
    speed: 1,
    bearing: 180,
    hour: 21,
    season: 'june' as Season,
    closed: false,
  },
}
export function initialEnergy() {
  return {
    ...scenarios.breeze,
    vents: 80,
    shade: 65,
    stack: true,
    canopy: true,
    green: true,
    solar: true,
    battery: true,
  }
}
export type Energy = ReturnType<typeof initialEnergy>
export const plant: XYZ = [21.2, 33.5, 0]
export const branches = plates.slice(0, 4).map((p, i) => {
  let area = 0
  // Approximate occupied ring inside the glazed façade, excluding the void.
  for (let k = 0; k < 720; k++)
    area +=
      (Math.PI * (facadeRadius(i, ((k + 0.5) * TAU) / 720) ** 2 - p.opening_radius ** 2)) / 720
  const bays = []
  for (let k = 0; k < bayCount; k++) {
    if (openingBay(i, k)) continue
    const [u, v] = bayPoint(i, k),
      [a, b] = bayPoint(i, k + 1)
    const x = (u + a) / 2,
      y = (v + b) / 2,
      turn = Math.atan2(b - v, a - u)
    const angle = Math.atan2(y, x)
    bays.push({
      i,
      k,
      x,
      y,
      z: p.z + 3.82,
      turn,
      angle,
      w: Math.hypot(a - u, b - v) - 0.08,
      nx: Math.sin(turn),
      ny: -Math.cos(turn),
      overhang: edge(i + 1, angle) - Math.hypot(x, y),
      vent: k % 3 === 1,
    })
  }
  return { i, area, id: p.id, bays, vents: bays.filter((b) => b.vent) }
})
export type Bay = (typeof branches)[number]['bays'][number]
export const modules = Array.from({ length: 10 }, (_, j) => {
  const t = (34 + 2.45 * j) * rad
  return Array.from({ length: 50 }, (_, k) => {
    const a = (41 + 2 * k) * rad
    const [x, y, z] = shellPoint(a, t)
    const u = Math.cos(t) / site.dome.radius,
      v = Math.sin(t) / site.dome.height
    const n = Math.hypot(u, v)
    const normal: XYZ = [(u * Math.cos(a)) / n, (u * Math.sin(a)) / n, v / n]
    const at: XYZ = [x + 0.2 * normal[0], y + 0.2 * normal[1], z + 0.2 * normal[2]]
    return { a, t, at, normal, row: j, col: k }
  }).filter((m) => Math.abs(m.a - sector.center) > sector.span / 2 + rad)
}).flat()
export const moduleKW = design.moduleWidth * design.moduleLength * design.efficiency
export const nameplate = modules.length * moduleKW
const dot = (a: XYZ, b: XYZ) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function ventPair(i: number, bearing: number) {
  const toward = (b: Bay) => b.nx * Math.sin(bearing * rad) + b.ny * Math.cos(bearing * rad)
  const byWind = [...branches[i].vents].sort((a, b) => toward(b) - toward(a))
  return [byWind[0], byWind.at(-1)!]
}
// The independent Energy study retains its original one-hour baseline.
export type ThermalStep = {
  sun?: ReturnType<typeof solar>
  sunFactor: number
  initial: number[]
  dt: number
  lamps: number
}
export function intakeTemperature(
  temperature: number,
  closed: boolean,
  sz: number,
  exposureFactor: number,
) {
  return temperature + (closed ? 4 : 1) * Math.max(0, sz) * exposureFactor
}
export function hourResult(s: Energy, h: number, step?: ThermalStep) {
  const sun = step?.sun ?? solar(h, s.season)
  const [sx, sy, sz] = sun.direction
  const exposureFactor = step?.sunFactor ?? 1
  const beam = sz > 0 ? 0.92 * Math.sqrt(sz) * exposureFactor : 0
  const pv = s.solar
    ? modules.reduce((v, m) => v + Math.max(0, dot(m.normal, sun.direction)), 0) *
      moduleKW *
      design.acYield *
      beam
    : 0
  const busy = h >= 8 && h < 19
  const speed = s.speed * (s.closed ? 0.13 : 0.8)
  const outside = intakeTemperature(s.temperature, s.closed, sz, exposureFactor)
  const floors = branches.map(({ area, bays, vents, i }) => {
    const open = (vents.reduce((v, b) => v + b.w, 0) * 1.04 * 0.52 * s.vents) / 100
    const exposure = (b: Bay) => b.nx * Math.sin(s.bearing * rad) + b.ny * Math.cos(s.bearing * rad)
    const inlet = vents.reduce((v, b) => v + Math.max(0, exposure(b)) * b.w, 0)
    const outlet = vents.reduce((v, b) => v + Math.max(0, -exposure(b)) * b.w, 0)
    const cross = (0.55 * speed * Math.min(inlet, outlet) * 0.52 * 1.04 * s.vents) / 100
    const stackHead = 20 - plates[i].z - 3.82
    const startTemp = step?.initial[i] ?? design.baseline
    const delta = Math.max(0, startTemp + 2 * Math.max(0, sz) * exposureFactor - outside)
    const stack = s.stack
      ? 0.58 *
        Math.min(4, open * 0.19) *
        Math.sqrt((2 * 9.81 * stackHead * delta) / (273 + outside)) *
        (s.closed ? 0.18 : 1)
      : 0
    const flow = Math.hypot(cross, stack)
    const ach = (flow * 3600) / (area * design.clearHeight)
    const sectors = Array<number>(12).fill(0)
    for (const b of bays) {
      const facing = Math.max(0, b.nx * sx + b.ny * sy)
      const lit = Math.max(0, 4.05 - (b.overhang * Math.max(0, sz)) / Math.max(0.01, facing))
      const sunward = beam * facing * lit * b.w * design.glass
      sectors[Math.floor(b.k / 8)] +=
        sunward *
        (s.closed ? 0.55 : 0.82) *
        (1 - (0.72 * s.shade) / 100) *
        (s.canopy ? 1 - 0.045 * (i + 1) : 1)
    }
    const solarGain = sectors.reduce((a, b) => a + b, 0)
    const roof = i === 3 ? Math.max(0, sz) * exposureFactor * area * (s.green ? 0.009 : 0.031) : 0
    const internal = (busy ? 0.014 : 0.002) * area + (step?.lamps ?? 0) * 0.003 * area
    const envelope = 0.0025 * area * (outside - startTemp)
    const air = 1.2 * flow * (outside - startTemp)
    const gain = solarGain + roof + internal + envelope + air
    const dt = step?.dt ?? 1
    const free = startTemp + (gain * dt) / (area * design.heatCapacity)
    const removed = step
      ? Math.min(area * 0.032, Math.max(0, ((free - 26) * area * design.heatCapacity) / dt))
      : Math.max(0, gain)
    const temperature = step ? free - (removed * dt) / (area * design.heatCapacity) : free
    const zones = sectors.map(
      (v) => temperature + ((v * 12 - solarGain) * dt) / (area * design.heatCapacity),
    )
    const cooling = removed / design.cop
    return {
      area,
      startTemp,
      free,
      gain,
      removed,
      temperature,
      ach,
      flow,
      open,
      cross,
      stack,
      solarGain,
      roof,
      cooling,
      air,
      zones,
    }
  })
  const sum = (fn: (f: (typeof floors)[number]) => number) => floors.reduce((t, f) => t + fn(f), 0)
  const area = sum((f) => f.area)
  const ach = sum((f) => f.ach * f.area) / area
  const temperature = sum((f) => f.temperature * f.area) / area
  const cooling = sum((f) => f.cooling)
  const base = area * (busy ? 0.013 : 0.0025)
  const demand = base + cooling
  return { h, sun, pv, ach, temperature, outside, floors, cooling, base, demand }
}
export function dayResult(s: Energy) {
  const size = s.battery ? design.storage : 0
  let state = size * design.start
  const hours = Array.from({ length: 24 }, (_, h) => {
    const r = hourResult(s, h)
    const start = state
    const power = dispatch(r.pv, r.demand, start, size, 1)
    state = power.state
    return { ...r, ...power }
  })
  const total = (k: 'pv' | 'grid' | 'demand' | 'surplus' | 'cooling') =>
    hours.reduce((v, h) => v + h[k], 0)
  return {
    hours,
    now: hours[s.hour],
    pv: total('pv'),
    demand: total('demand'),
    grid: total('grid'),
    surplus: total('surplus'),
    cooling: total('cooling'),
  }
}
export type Day = ReturnType<typeof dayResult>

// All powers AC in kW, stored energy in kWh, interval in hours.
export function dispatch(pv: number, demand: number, start: number, size: number, dt: number) {
  const charge = Math.min(
    Math.max(0, pv - demand),
    design.limit,
    (size - start) / (design.transfer * dt),
  )
  const discharge = Math.min(Math.max(0, demand - pv), design.limit, (start * design.transfer) / dt)
  const state = Math.max(
    0,
    Math.min(size, start + charge * dt * design.transfer - (discharge * dt) / design.transfer),
  )
  const net = demand + charge - pv - discharge
  return { start, state, charge, discharge, grid: Math.max(0, net), surplus: Math.max(0, -net) }
}
