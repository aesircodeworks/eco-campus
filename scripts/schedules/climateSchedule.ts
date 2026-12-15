import { resolve } from 'node:path'
import { defaultRun, simulate, steps } from '@aesircodeworks/eco-campus/systems/climate'
import { clock } from '@aesircodeworks/eco-campus/systems/lighting'
import { writeCSV } from './csv'
const dest = resolve(process.argv[2] || 'dist')
type Rows = (string | number)[][]
const round = (v: number) => Number(v.toFixed(6))
const runKeys = ['Dome', 'Façade', 'Season', 'Storm per day (mm)']
const timeKeys = [...runKeys, 'Day', 'Interval start', 'Interval end']
const summaries: Rows = [
  [
    ...runKeys,
    'Hours',
    'PV (kWh)',
    'Load (kWh)',
    'Grid (kWh)',
    'Grid share (%)',
    'Surplus (kWh)',
    'Cooling (kWh)',
    'Battery end (kWh)',
    'Rain (mm)',
    'Harvest (m³)',
    'Reuse (m³)',
    'Returned (m³)',
    'Cistern end (m³)',
    'Gallery end (m³)',
    'Vault end (m³)',
    'Excess (m³)',
    'Unmet (m³)',
  ],
]
const climate: Rows = [
  [
    ...timeKeys,
    'Air (°C)',
    'Wind from (°)',
    'Speed (m/s)',
    'Cloud (%)',
    'Rain (mm/h)',
    'Transoms (%)',
    'Shade (%)',
    'Stack',
    'Lamps (%)',
    'Air changes (/h)',
    'L00 (°C)',
    'L01 (°C)',
    'L02 (°C)',
    'L03 (°C)',
    'Mean (°C)',
    'Cooling (kW)',
    'Lighting (kW)',
    'Pumps (kW)',
    'PV (kW)',
    'Load (kW)',
    'Grid (kW)',
    'Surplus (kW)',
    'Charge (kW)',
    'Discharge (kW)',
    'Start (kWh)',
    'End (kWh)',
  ],
]
const water: Rows = [
  [
    ...timeKeys,
    'Rain hold',
    'Irrigation slot',
    'Rain (mm)',
    'Gross (m³)',
    'Loss (m³)',
    'First flush (m³)',
    'Harvest (m³)',
    'Reuse (m³)',
    'Returned (m³)',
    'Gallery drain (m³)',
    'Excess (m³)',
    'Tank start (m³)',
    'Gallery start (m³)',
    'Vault start (m³)',
    'Tank end (m³)',
    'Gallery end (m³)',
    'Vault end (m³)',
  ],
]
for (const season of ['equinox', 'june', 'december'] as const)
  for (const storm of [0, 12, 60, 100])
    for (const closed of [false, true])
      for (const auto of [true, false]) {
        const run = { closed, auto, storm, season }
        const group = [closed ? 'Closed' : 'Vented', auto ? 'Auto' : 'Fixed', season, storm]
        const result = simulate(run)
        for (const hours of [24, 48]) {
          const { total: t, next: s } = result.frames[hours * steps - 1]
          summaries.push([
            ...group,
            hours,
            ...[
              t.pv,
              t.load,
              t.grid,
              (100 * t.grid) / t.load,
              t.surplus,
              t.cooling,
              s.battery,
              t.rain,
              t.harvest,
              t.reuse,
              t.returned,
              s.tank,
              s.gallery,
              s.vault,
              t.excess,
              t.unmet,
            ].map(round),
          ])
        }
        const preset = defaultRun()
        if (phaseMatches())
          for (const {
            t,
            w,
            settings,
            h,
            power: p,
            demand,
            water: v,
            lamps,
            pump,
            state: s,
          } of result.frames) {
            const keys = [...group, Math.floor(t / 24) + 1, clock(w.h), clock(w.h + 1 / steps)]
            climate.push([
              ...keys,
              ...[
                w.temperature,
                w.bearing,
                w.speed,
                100 * w.cloud,
                w.rate,
                settings.vents,
                settings.shade,
              ].map(round),
              settings.stack ? 'Open' : 'Shut',
              ...[
                w.lamps * 100,
                h.ach,
                ...h.floors.map((f) => f.temperature),
                h.temperature,
                h.cooling,
                lamps,
                pump,
                h.pv,
                demand,
                p.grid,
                p.surplus,
                p.charge,
                p.discharge,
                p.start,
                p.state,
              ].map(round),
            ])
            water.push([
              ...keys,
              v.hold ? 'Yes' : 'No',
              v.scheduled ? 'Yes' : 'No',
              ...[
                v.mm,
                v.gross,
                v.loss,
                v.diverted,
                v.harvest,
                v.reuse,
                v.returned,
                v.drained,
                v.excess,
                s.tank,
                s.gallery,
                s.vault,
                v.tank,
                v.gallery,
                v.vault,
              ].map(round),
            ])
          }
        function phaseMatches() {
          return auto && season === preset.season && storm === preset.storm
        }
      }
writeCSV(dest, 'Climate-Runs', summaries)
writeCSV(dest, 'Climate-Timeline', climate)
writeCSV(dest, 'Climate-Water', water)
console.log(
  'Climate',
  summaries.length - 1,
  'run summaries,',
  climate.length - 1,
  'energy and',
  water.length - 1,
  'water records',
)
