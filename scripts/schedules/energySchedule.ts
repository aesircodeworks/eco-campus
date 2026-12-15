import { resolve } from 'node:path'
import {
  branches,
  dayResult,
  initialEnergy,
  modules,
  moduleKW,
  scenarios,
} from '@aesircodeworks/eco-campus/systems/energy'
import { balance, initialRain, recover } from '@aesircodeworks/eco-campus/systems/water'
import { writeCSV } from './csv'
const dest = resolve(process.argv[2] || 'dist')
const round = (v: number) => Number(v.toFixed(6))
type Rows = (number | string)[][]
const keys = ['Preset', 'Dome', 'Season', 'Hour', 'Outdoor (°C)', 'Wind from (°)', 'Wind (m/s)']
const hours: Rows = [
  [
    ...keys,
    'Intake (°C)',
    'Mean air (°C)',
    'Air changes (/h)',
    'Base (kW)',
    'Cooling (kW)',
    'Demand (kW)',
    'PV (kW)',
    'Grid (kW)',
    'Surplus (kW)',
    'Charge AC (kW)',
    'Discharge AC (kW)',
    'Start (kWh)',
    'End (kWh)',
  ],
]
const floors: Rows = [
  [
    ...keys,
    'Level',
    'Ring area (m²)',
    'Free area (m²)',
    'Cross (m³/s)',
    'Stack (m³/s)',
    'Combined (m³/s)',
    'Air changes (/h)',
    'Solar (kW)',
    'Roof (kW)',
    'Ventilation (kW)',
    'Air (°C)',
    'Cooling electric (kW)',
  ],
]
for (const [key, weather] of Object.entries(scenarios)) {
  for (const closed of [false, true]) {
    const s = { ...initialEnergy(), ...weather, closed }
    for (const h of dayResult(s).hours) {
      const label = [
        key,
        closed ? 'Enclosed' : 'Vented',
        s.season,
        h.h,
        s.temperature,
        s.bearing,
        s.speed,
      ]
      hours.push([
        ...label,
        ...[
          h.outside,
          h.temperature,
          h.ach,
          h.base,
          h.cooling,
          h.demand,
          h.pv,
          h.grid,
          h.surplus,
          h.charge,
          h.discharge,
          h.start,
          h.state,
        ].map(round),
      ])
      h.floors.forEach((f, i) =>
        floors.push([
          ...label,
          branches[i].id,
          ...[
            f.area,
            f.open,
            f.cross,
            f.stack,
            f.flow,
            f.ach,
            f.solarGain,
            f.roof,
            f.air,
            f.temperature,
            f.cooling,
          ].map(round),
        ]),
      )
    }
  }
}
writeCSV(dest, 'Energy-Hours', hours)
writeCSV(dest, 'Energy-Floors', floors)
const xyz = ['East X (m)', 'North Y (m)', 'Elevation Z (m)']
writeCSV(dest, 'Transoms', [
  ['Level', 'Bay (1-based)', ...xyz, 'Width (m)', 'Height (m)', 'Normal east', 'Normal north'],
  ...branches.flatMap(({ id, vents }) =>
    vents.map((v) => [id, v.k + 1, ...[v.x, v.y, v.z, v.w, 1.04, v.nx, v.ny].map(round)]),
  ),
])
writeCSV(dest, 'PV', [
  ['Row', 'Column', ...xyz, 'Normal east', 'Normal north', 'Normal up', 'DC (kWp)'],
  ...modules.map((m) => [m.row + 1, m.col + 1, ...[...m.at, ...m.normal, moduleKW].map(round)]),
])
const recovery: Rows = [
  [
    'Source',
    'Depth (mm)',
    'Initial cistern (%)',
    'Initial vault (%)',
    'Later cycles',
    'Uncontained (m³)',
    'Returned (m³)',
    'Dry use (m³)',
    'Unmet dry (m³)',
    'Tank (m³)',
    'Gallery (m³)',
    'Vault (m³)',
  ],
]
for (const reserve of [0, 100]) {
  const b = balance({ ...initialRain(), mm: 60, reserve })
  for (const n of [0, 10, 26, 34, 35, 90]) {
    const r = recover(b, n)
    recovery.push([
      'Decks',
      60,
      40,
      reserve,
      n,
      ...[b.excess, r.returned, r.used, r.unmet, r.final, r.retained, r.stored].map(round),
    ])
  }
}
writeCSV(dest, 'Water-Recovery', recovery)
console.log(
  'Energy study',
  hours.length - 1,
  'hours,',
  floors.length - 1,
  'floor hours,',
  modules.length,
  'modules,',
  recovery.length - 1,
  'drawdown examples',
)
