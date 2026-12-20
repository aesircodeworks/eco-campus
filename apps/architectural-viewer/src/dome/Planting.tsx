import { Download, RotateCcw, ArrowUpRight } from 'lucide-react'
import {
  bedDetail,
  gardenSchedule,
  gardenMaintenance,
  gardenRoute,
  gardenPort,
  gardenTrial,
  waterCases,
  gardenMains,
  type WaterCase,
  type GardenGrowth,
  type GardenCircuit,
  type PlantingReport,
} from '@aesircodeworks/eco-campus/destination'
import { button, opts, rows, m } from '../coordination/ui'
import { pageURL } from '../pages/navigation'

export const growthLabels = { current: 'Current', mature: 'Mature', maintained: 'Pruned' }
export type PlantingSelection = {
  index: number
  growth: GardenGrowth
  condition: WaterCase
  drawing: 'ring' | 'water' | 'section' | 'service'
}
export const startPlanting = (): PlantingSelection => ({
  index: 5,
  growth: 'current',
  condition: 'normal',
  drawing: 'ring',
})
const mm = (v: number) => Math.round(v * 1000)
const litres = (v: number) => v.toFixed(1) + ' L'
const coords = (a: number[]) => a.map((n) => n.toFixed(4)).join(' ')
function exportFile(name: string, table: unknown[][]) {
  const csv = table
    .map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  return (
    <a
      href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)}
      download={'B07-' + name + '.csv'}
    >
      <Download size={16} />
      {name} · CSV
    </a>
  )
}
export function plantingFiles(report: PlantingReport[]) {
  const schedule = exportFile('Planting', [
    [
      'Subspace',
      'Reference Code',
      'Identifier',
      'Page',
      'Intent',
      'Candidate group',
      'Review',
      'Upper spread m',
      'Low spread m',
      'Height from grade m',
      'Net area m2',
      'Root volume m3',
      'Medium',
      'Local light hours',
      'Zone',
      'Isolation',
      'Cleanout',
      'Reach m',
    ],
    ...report
      .filter((r) => r.growth === 'mature')
      .map(({ bed: b, height }) => [
        b.identity.name,
        b.identity.referenceCode,
        b.identity.identifier,
        pageURL(b.identity),
        b.intent,
        b.plants,
        b.review,
        b.crownSpread,
        b.lowSpread,
        height,
        b.area,
        b.rootVolume,
        b.medium,
        b.hours,
        b.zone,
        b.valve,
        b.cleanout,
        b.reach,
      ]),
  ])
  const clearance = exportFile('Clearances', [
    [
      'Reference Code',
      'Growth',
      'Part',
      'Walk m',
      'Walk XY m',
      'Part XY m',
      'Portal strip m',
      'Shell bound m',
      'Shell image bound m',
      'Floor image m',
      'Equipment contact',
      'Obstructed image paths',
    ],
    ...report.flatMap((r) =>
      r.rows.map((p) => [
        r.bed.identity.referenceCode,
        r.growth,
        p.component,
        p.walk,
        coords(p.edge),
        coords(p.obstacle),
        p.approach,
        p.shell,
        p.imageShell,
        p.imageFloor,
        p.equipment.join(' / '),
        p.paths.join(' / '),
      ]),
    ),
  ])
  const paths = exportFile('Water', [
    [
      'Reference Code',
      'Zone',
      'Valve',
      'Cleanout',
      'Circuit',
      'Port',
      'Dome-local XYZ m in flow order',
      'Connection',
    ],
    ...gardenSchedule.flatMap((b) =>
      (Object.keys(gardenMains) as GardenCircuit[]).map((c) => [
        b.identity.referenceCode,
        b.zone,
        b.valve,
        b.cleanout,
        c,
        gardenPort(b, c).name,
        gardenRoute(b, c).map(coords).join(' / '),
        c === 'feed' ? 'Pending campus supply' : 'Sealed storage, pending recovery or pump-out',
      ]),
    ),
  ])
  return { schedule, clearance, paths }
}

export function PlantingPanel({
  selection: s,
  report,
  files,
  plan,
}: {
  selection: PlantingSelection
  report: PlantingReport[]
  files: ReturnType<typeof plantingFiles>
  plan: boolean
}) {
  const b = gardenSchedule[s.index]
  const variants = report.filter((r) => r.bed === b)
  const r = variants.find((r) => r.growth === s.growth)!
  const trial = gardenTrial(s.condition, s.index)
  const flow = trial.beds[s.index]
  const side = trial.sides.find((v) => v.side === b.side)!
  const conflict = r.rows.flatMap((p) => p.equipment)
  const min = (key: 'approach' | 'shell' | 'imageShell' | 'imageFloor') =>
    m(Math.min(...r.rows.map((p) => p[key])))
  const failed = trial.beds.some((t) => t.circuit !== 'drain')
  return (
    <div className="access-panel media-panel planting-panel">
      <div className="access-step">
        <strong>Planting & water</strong>
        {button('closeBeds', '', undefined, 'Return to garden', RotateCcw)}
      </div>
      <div className="sp-gates" role="group" aria-label="Garden drawings">
        {button('waterPlan', 'Pipes', plan && s.drawing === 'water')}
        {button('bedCut', 'Bed section', plan && s.drawing === 'section')}
        {button('serviceCut', 'E07 detail', plan && s.drawing === 'service')}
      </div>
      {opts(
        'bedChoice',
        'Botanical display',
        Object.fromEntries(gardenSchedule.map((b) => [b.index, b.index + 1 + ' · ' + b.intent])),
        String(s.index),
      )}
      <div className="sp-gates" role="group" aria-label="Plant growth">
        {button('current', 'Current', s.growth === 'current')}
        {button('mature', 'Mature', s.growth === 'mature')}
        {button('maintained', 'Pruned', s.growth === 'maintained')}
      </div>
      {opts('waterCase', 'Water test', waterCases, s.condition)}
      {s.drawing === 'water' && (
        <div className="pipe-key">
          <span>Supply</span>
          <span>Drain</span>
          <span>Overflow</span>
        </div>
      )}
      <div className="access-key" role="status">
        <strong>
          {b.zone} · {flow.action}
        </strong>
        <span>
          {flow.circuit
            ? litres(flow.delivered) + ' → ' + flow.receiver
            : litres(flow.unmet) + ' withheld'}
        </span>
        {failed && (
          <span>
            {s.condition === 'blocked'
              ? 'Clear ' + b.cleanout + ' before reopening.'
              : 'Restore supply and verify free storage before reopening.'}
          </span>
        )}
        <span>Pending · Campus feed and tank recovery</span>
      </div>
      <div className="access-key">
        <strong>{mm(r.rows[0].walk)} mm · Leaf to walk</strong>
        <span>
          {conflict.length
            ? 'Contact with ' + conflict.join(', ') + ' · Prune before use'
            : 'No equipment contact'}
        </span>
        <span>
          {b.plants} · {b.review}
        </span>
      </div>
      <a href={pageURL(b.identity)}>
        {b.identity.referenceCode} · View Page <ArrowUpRight size={16} />
      </a>
      <details>
        <summary>Planting schedule · Display {b.index + 1}</summary>
        <p>
          {b.intent} · {b.medium}. Retain the two canopy forms. Candidate groups describe the
          understory.
        </p>
        {rows({
          'Mature crown / low': m(b.crownSpread) + ' / ' + m(b.lowSpread),
          'Mature top': m(variants.find((t) => t.growth === 'mature')!.height),
          'Root volume': b.rootVolume.toFixed(2) + ' m³',
          'Light · local': b.hours,
          'Tool reach': m(b.reach),
        })}
        <p>
          Pause grow lights during presentations. Confirm exposure and medium with a horticulturist.
        </p>
      </details>
      <details>
        <summary>Walk & equipment clearances</summary>
        <p>
          Minimum gap to the 96-sided walk in millimetres. Mature assumes 10% wider foliage and 4%
          more growth above the medium. Pruned limits spread to +3% and restores current height.
          Both allow 20% wider trunks.
        </p>
        <table>
          <thead>
            <tr>
              <th>Part</th>
              {variants.map((v) => (
                <th key={v.growth}>{growthLabels[v.growth]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.rows.map((p, i) => (
              <tr key={p.component}>
                <th>{p.component}</th>
                {variants.map((v) => (
                  <td key={v.growth}>{mm(v.rows[i].walk)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {rows({
          'Portal strip': min('approach'),
          'Shell bound': min('shell'),
          'Shell image bound': min('imageShell'),
          'Floor image': min('imageFloor'),
          'Image paths hit': r.rows.reduce((n, p) => n + p.paths.length, 0),
        })}
        <p>
          Display 1 reaches arm R6 at maturity. Display 3 has the tightest mature gap. Inspect all
          fronts and trim to the pruned envelope before opening.
        </p>
      </details>
      <details>
        <summary>{b.side} circuit · Water balance</summary>
        <p>
          {b.valve} feeds a drip lateral. Use {b.cleanout} to clear the primary drain. An
          independent high-level standpipe leads to sealed reserve storage.
        </p>
        {rows({
          'Recovery inflow': litres(side.recovery),
          'Reserve inflow': litres(side.reserve),
          'Withheld · all beds': litres(trial.beds.reduce((a, t) => a + t.unmet, 0)),
        })}
        <p>
          Test one {bedDetail.doseMM} mm dose on saturated beds, with zero uptake and{' '}
          {bedDetail.reserveL} L per available tank. The bypass trial starts at the overflow lip.
          Loss of supply closes the valves. Full storage prevents starting. Verify receiver levels,
          tie-ins and pump-out before operation.
        </p>
        <table>
          <thead>
            <tr>
              <th>Zone</th>
              <th>Litres</th>
              <th>Outlet</th>
            </tr>
          </thead>
          <tbody>
            {trial.beds.map((t) => (
              <tr key={t.bed.zone}>
                <th>{t.bed.zone}</th>
                <td>{t.delivered.toFixed(1)}</td>
                <td>{t.circuit === 'drain' ? 'Recovery' : t.circuit ? 'Reserve' : 'Closed'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details>
        <summary>Maintenance sequence</summary>
        {gardenMaintenance.map((text, i) => (
          <p key={i}>
            {i + 1}. {text}
          </p>
        ))}
      </details>
      <div>
        {files.schedule}
        {files.clearance}
        {files.paths}
      </div>
    </div>
  )
}
