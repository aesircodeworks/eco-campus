import { defaultRun, dt, simulate, type Frame } from '../climate/climate.js'
import { design, dispatch } from '../energy/energy.js'
import { schedule, supply, type Branch } from './schedule.js'
export * from './schedule.js'

export type SupplyMode = 'normal' | 'outage' | 'depleted'
export type Study = { mode?: SupplyMode; isolated?: string; elapsedHours?: number }
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const epsilon = 1e-9

// Ten-minute mean input kW. Use the climate model for control signals only.
// Its aggregate demand and original battery history are deliberately excluded.
function request(b: Branch, f: Frame) {
  const busy = f.w.h >= 8 && f.w.h < 19
  if (b.emergency) return b.kW
  switch (b.group) {
    case 'fans':
      return b.kW * (busy ? 1 - (0.65 * f.settings.vents) / 100 : 0.15)
    case 'cooling':
      return f.h.floors[b.floor].cooling
    case 'reuse':
      return (f.water.reuse * 0.4) / dt
    case 'recovery':
      return (f.water.returned * 0.4) / dt
    case 'lift':
      return busy ? b.kW * 0.12 : 0.08
    case 'sockets':
      return b.kW * (busy ? 0.75 : 0.12)
    default:
      return b.kW * f.w.lamps
  }
}
export function electricalDay(run = defaultRun(), study: Study = {}) {
  const mode = study.mode ?? 'normal',
    lost = mode !== 'normal',
    elapsed = study.elapsedHours ?? 0
  if (!['normal', 'outage', 'depleted'].includes(mode) || !Number.isFinite(elapsed) || elapsed < 0)
    throw new RangeError('Invalid supply state')
  if (study.isolated && !schedule.some((b) => b.id === study.isolated))
    throw new RangeError('Unknown circuit')
  const essentialKW = sum(schedule.filter((b) => b.emergency).map((b) => b.kW))
  const backupKW = sum(
    schedule.filter((b) => b.emergency && b.id !== study.isolated).map((b) => b.kW),
  )
  // Separate usable AC capacity. Outage is an independent snapshot at each
  // time, with a fixed essential load since transfer, not an islanding model.
  const reserve =
    mode === 'depleted' ? 0 : Math.max(0, supply.emergencyKWh - (lost ? elapsed * backupKW : 0))
  const backupReady = reserve > epsilon
  let battery = design.storage * design.start
  const frames = simulate(run, 24).frames.map((f) => {
    const circuits = schedule.map((branch) => {
      const requested = request(branch, f)
      const reason =
        branch.id === study.isolated
          ? 'Isolated'
          : lost && !branch.emergency
            ? 'Shed'
            : lost && !backupReady
              ? 'No reserve'
              : requested > epsilon
                ? 'On'
                : 'Idle'
      const kW = reason === 'On' ? Math.min(branch.kW, requested) : 0
      return { branch, requested, kW, reason, excess: Math.max(0, requested - branch.kW) }
    })
    const kW = sum(circuits.map((c) => c.kW)),
      requested = sum(circuits.map((c) => c.requested))
    const pv = lost ? 0 : f.h.pv
    const power = dispatch(pv, lost ? 0 : kW, battery, design.storage, dt)
    battery = power.state
    return {
      hour: f.w.h,
      circuits,
      requested,
      kW,
      pv,
      power,
      emergencyKW: lost ? kW : 0,
      unmetKW: requested - kW,
      essentialGapKW: Math.max(
        0,
        essentialKW - sum(circuits.filter((c) => c.branch.emergency).map((c) => c.kW)),
      ),
    }
  })
  const peak = frames.reduce((a, b) => (b.kW > a.kW ? b : a))
  return {
    mode,
    frames,
    peak,
    reserve,
    essentialKW,
    backupKW,
    remainingHours: reserve / backupKW,
    connectedKW: sum(schedule.map((b) => b.kW)),
    dailyKWh: lost ? null : sum(frames.map((f) => f.kW * dt)),
    siteReviewKW: lost ? null : peak.kW + supply.siteAllowanceKW,
  }
}
export type ElectricalDay = ReturnType<typeof electricalDay>
export type Snapshot = ElectricalDay['frames'][number]

export function electricalCSV(day: ElectricalDay, index: number) {
  const frame = day.frames[index]
  if (!frame) throw new RangeError('Unknown sample')
  const rows: (number | string)[][] = [
    [
      'Mode',
      'Solar hour',
      'Item',
      'Description',
      'X m',
      'Y m',
      'Z m',
      'Assumed W',
      'Circuit',
      'Protection reference',
      'Board',
      'Bus',
      'Emergency',
      'Control',
      'State',
      'Requested W',
      'Served W',
      'Available supply',
      'Reserve kWh',
    ],
  ]
  for (const c of frame.circuits) {
    const b = c.branch
    for (const e of b.items) {
      const proportion = e.watts / b.kW
      rows.push([
        day.mode,
        frame.hour.toFixed(3),
        e.id,
        e.name,
        ...e.at.map((v) => v.toFixed(3)),
        e.watts,
        b.id,
        b.protectionClass + ' ' + b.protection,
        b.board,
        b.source,
        b.emergency ? 'Yes' : 'No',
        b.control,
        c.reason,
        (c.requested * proportion).toFixed(3),
        (c.kW * proportion).toFixed(3),
        c.reason === 'Isolated'
          ? 'Isolated'
          : day.mode === 'normal'
            ? 'Grid / PV / site storage'
            : b.emergency && day.reserve > epsilon
              ? 'Emergency storage'
              : 'None',
        day.reserve.toFixed(3),
      ])
    }
  }
  return rows
    .map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
}
