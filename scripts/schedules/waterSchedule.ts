import { resolve } from 'node:path'
import {
  zones,
  links,
  initialRain,
  balance,
  assumptions,
  presets,
} from '@aesircodeworks/eco-campus/systems/water'
import { writeCSV } from './csv'
const dest = resolve(process.argv[2] || 'dist')
const round = (v: number) => Number(v.toFixed(5))
// A path record is a flow trace. Common collector runs occur in multiple
// traces. Preserve every vertex and avoid presenting totals as pipe quantities.
writeCSV(dest, 'Water-Paths', [
  [
    'Trace',
    'From',
    'To',
    'System',
    'Source option',
    'Vertex',
    'East X (m)',
    'North Y (m)',
    'Elevation Z (m)',
  ],
  ...links.flatMap((link, j) =>
    link.points.map((pt, k) => [
      'W' + String(j + 1).padStart(2, '0'),
      link.from,
      link.to,
      link.kind,
      link.dome === undefined ? 'Both' : link.dome ? 'Dome' : 'Decks',
      k + 1,
      ...pt.map(round),
    ]),
  ),
])
writeCSV(dest, 'Water-Zones', [
  [
    'Deck',
    'Supply',
    'Beds',
    'Drip laterals',
    'Bed area (m²)',
    'Dose (L/m²)',
    'Cycle (L)',
    'Storm outlets',
    'Exposed catchment (m²)',
  ],
  ...zones.map((z) => [
    z.id,
    z.id + '-IR',
    z.count,
    z.paths.filter((p) => p.kind === 'Drip lateral').length,
    round(z.area),
    assumptions.dose,
    round(z.area * assumptions.dose),
    z.paths.filter((p) => p.kind === 'Outlet').length,
    round(z.catchment),
  ]),
])
const events: (string | number)[][] = [
  [
    'Source',
    'Event',
    'Depth (mm)',
    'Catchment (m²)',
    'Starting fill (%)',
    'Rain hold',
    'Gross (m³)',
    'Loss (m³)',
    'First flush (m³)',
    'Start (m³)',
    'Captured (m³)',
    'Overflow (m³)',
    'Detained (m³)',
    'Into vault (m³)',
    'Excess (m³)',
    'Demand (m³)',
    'Reused (m³)',
    'Unmet (m³)',
    'End (m³)',
    'Dry cycles remaining',
  ],
]
for (const covered of [false, true])
  for (const [name, mm] of Object.entries(presets))
    for (const fill of [0, 40, 100]) {
      const b = balance({ ...initialRain(), covered, mm, fill })
      events.push([
        covered ? 'Dome' : 'Decks',
        name,
        mm,
        round(b.area),
        fill,
        b.held ? 'Held' : covered ? 'Sheltered' : 'Permitted',
        ...[
          b.gross,
          b.loss,
          b.diverted,
          b.start,
          b.captured,
          b.overflow,
          b.retained,
          b.buffered,
          b.excess,
          b.total,
          b.reused,
          b.unmet,
          b.final,
        ].map(round),
        b.cycles!,
      ])
    }
writeCSV(dest, 'Water-Balance', events)
console.log(
  'Water study',
  links.length,
  'traces,',
  zones.length,
  'zones,',
  events.length - 1,
  'events',
)
