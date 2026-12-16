import { dimensions, expansionPlan } from '../../expansion/plan.js'
import { levels } from '../../terrain/network.js'
import type { XYZ } from '../../core/site.js'
import { advanceWater, dt, firstState, steps } from '../climate/climate.js'
import { capacity, detention, bufferCapacity, vault, links } from '../irrigation/water.js'
import { schedule } from '../electrical/schedule.js'
import { conditions, scenarios, station, type EventId } from './weather.js'
export * from './weather.js'

export const faults = {
  normal: 'Normal supply',
  outage: 'Main power lost',
  recovery: 'Return pump off',
  reuse: 'Irrigation off',
  transfer: 'W2 pump off',
}
export type StormOptions = {
  event: EventId
  closed: boolean
  fill: number
  reserve: number
  transfer: boolean
  receiverFill: number
  fault: keyof typeof faults
}
export const defaults: StormOptions = {
  event: 'stress',
  closed: false,
  fill: 40,
  reserve: 0,
  transfer: false,
  receiverFill: 0,
  fault: 'normal',
}
export const localCapacity = capacity + detention + bufferCapacity
const pad = dimensions(expansionPlan.footprints.W2.rect)
// Trial geometry fits inside the W2 planning rectangle. No approved outfall,
// infiltration, surveyed levels or downstream release are credited.
export const receiver = {
  x: pad.x,
  y: pad.y,
  base: levels.W - 2,
  width: 12,
  depth: 10,
  height: 1,
  rate: 4,
}
export const remoteCapacity = receiver.width * receiver.depth * receiver.height
const end = links.find((l) => l.to === 'Disposal reserve')!.points.at(-1)!
export const quarantine = {
  x: end[0],
  y: end[1] + 1,
  base: end[2] - 1,
  width: 2.5,
  depth: 2,
  height: 1,
}
export const dirtyCapacity = quarantine.width * quarantine.depth * quarantine.height
export const transferPath: XYZ[] = [
  [vault.x, vault.y, vault.base + 0.25],
  [vault.x, 42, -2.8],
  [88, 42, -2.8],
  [114, 18, -2.8],
  [126, -50, -2.8],
  [receiver.x, receiver.y, -2.8],
  [receiver.x, receiver.y, receiver.base + receiver.height],
]
export const pumps = {
  recovery: schedule.find((b) => b.group === 'recovery')!,
  reuse: schedule.find((b) => b.group === 'reuse')!,
}
function validate(o: StormOptions) {
  if (
    !Object.hasOwn(scenarios, o.event) ||
    !Object.hasOwn(faults, o.fault) ||
    typeof o.closed !== 'boolean' ||
    typeof o.transfer !== 'boolean' ||
    [o.fill, o.reserve, o.receiverFill].some((v) => !Number.isFinite(v) || v < 0 || v > 100)
  )
    throw new RangeError('Invalid stormwater scenario')
}

export function stormRun(changes: Partial<StormOptions> = {}) {
  const options = { ...defaults, ...changes }
  validate(options)
  const { closed, fill, reserve, transfer, receiverFill, fault, event } = options
  const powered = {
    reuse: fault !== 'reuse' && (fault !== 'outage' || pumps.reuse.emergency),
    recovery: fault !== 'recovery' && (fault !== 'outage' || pumps.recovery.emergency),
    transfer: transfer && fault !== 'outage' && fault !== 'transfer',
  }
  const state = {
    ...firstState(),
    tank: capacity * (fill / 100),
    gallery: (detention * reserve) / 100,
    vault: (bufferCapacity * reserve) / 100,
  }
  const initialLocal = state.tank + state.gallery + state.vault
  const initialRemote = transfer ? (remoteCapacity * receiverFill) / 100 : 0
  let remote = initialRemote,
    dirty = 0
  const totals = {
    rain: 0,
    gross: 0,
    loss: 0,
    diverted: 0,
    harvest: 0,
    reuse: 0,
    unmet: 0,
    returned: 0,
    sent: 0,
    excess: 0,
    dirtyExcess: 0,
  }
  const frames = Array.from({ length: 48 * steps }, (_, i) => {
    const t = i / steps
    const weather = conditions(event, t)
    const w = advanceWater(state, weather, closed, powered)
    const separated = Math.min(w.diverted, Math.max(0, dirtyCapacity - dirty))
    const dirtyExcess = w.diverted - separated
    dirty += separated
    // Local reuse has priority. W2 receives pumped drawdown only in dry steps.
    // Overflow already generated can never be recovered by later transfers.
    const sent =
      powered.transfer && w.mm === 0
        ? Math.min(w.vault, receiver.rate * dt, Math.max(0, remoteCapacity - remote))
        : 0
    remote += sent
    const remaining = w.vault - sent
    Object.assign(state, {
      tank: w.tank,
      gallery: w.gallery,
      vault: remaining,
      dry: w.dry,
      flush: w.flush,
      depth: w.depth,
    })
    totals.rain += w.mm
    for (const key of [
      'gross',
      'loss',
      'diverted',
      'harvest',
      'reuse',
      'unmet',
      'returned',
      'excess',
    ] as const)
      totals[key] += w[key]
    totals.sent += sent
    totals.dirtyExcess += dirtyExcess
    const local = w.tank + w.gallery + remaining
    const uncontained = totals.excess + totals.dirtyExcess
    const error =
      initialLocal +
      initialRemote +
      totals.gross -
      (local + remote + dirty + totals.reuse + totals.loss + uncontained)
    return {
      i,
      t,
      weather,
      water: { ...w, vault: remaining },
      sent,
      dirtyExcess,
      remote,
      dirty,
      local,
      uncontained,
      error,
      total: { ...totals },
    }
  })
  const last = frames.at(-1)!
  const peak = frames.reduce((a, b) => (a.weather.rate >= b.weather.rate ? a : b))
  const firstSpill = frames.find((f) => f.uncontained > 1e-8)
  const rainStart = frames.find((f) => f.water.mm > 0)
  return {
    options,
    frames,
    initialLocal,
    initialRemote,
    peak,
    firstSpill,
    rainStart,
    last,
    totals,
    powered,
  }
}
export type StormRun = ReturnType<typeof stormRun>
export type StormFrame = StormRun['frames'][number]

export function stormCSV(run: StormRun) {
  const o = run.options
  const header = [
    'event',
    'start_date',
    'time_basis',
    'station',
    'sample_end_local',
    'weather_credit',
    'weather_source',
    'hour_start',
    'hour_end',
    'D01',
    'power',
    'tank_start_pct',
    'gallery_vault_start_pct',
    'W2_enabled',
    'W2_start_pct',
    'rain_mm',
    'temperature_C',
    'humidity_pct',
    'wind_m_s',
    'from_deg',
    'solar_alt_deg',
    'solar_az_deg',
    'gross_m3',
    'loss_m3',
    'first_flush_m3',
    'harvest_m3',
    'reuse_m3',
    'unmet_m3',
    'returned_m3',
    'tank_m3',
    'gallery_m3',
    'vault_m3',
    'quarantine_m3',
    'W2_transfer_m3',
    'W2_held_m3',
    'local_excess_m3',
    'flush_excess_m3',
    'cumulative_uncontained_m3',
    'balance_error_m3',
  ]
  const rows = run.frames.map((f) => {
    const { water: w, weather: a } = f
    return [
      o.event,
      a.date ?? '',
      a.date ? 'America/Manaus' : 'P03.11 solar',
      a.date ? station.id : '',
      a.sampleEnd,
      a.date ? station.credit : '',
      a.date ? station.source : '',
      f.t,
      f.t + dt,
      o.closed ? 'closed' : 'vented',
      o.fault,
      o.fill,
      o.reserve,
      o.transfer,
      o.receiverFill,
      w.mm,
      a.temperature,
      a.humidity,
      a.speed,
      a.bearing,
      a.sun?.altitude,
      a.sun?.azimuth,
      w.gross,
      w.loss,
      w.diverted,
      w.harvest,
      w.reuse,
      w.unmet,
      w.returned,
      w.tank,
      w.gallery,
      w.vault,
      f.dirty,
      f.sent,
      f.remote,
      w.excess,
      f.dirtyExcess,
      f.uncontained,
      f.error,
    ]
      .map((v) => (typeof v === 'number' ? Number(v.toFixed(9)) : v))
      .join(',')
  })
  return [header.join(','), ...rows].join('\r\n')
}
