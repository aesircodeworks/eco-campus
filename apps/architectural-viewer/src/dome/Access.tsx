import {
  changeover,
  displayFronts,
  domePlan,
  domeProbe,
  domeRouteTable,
  type DomeStudyResult,
  type DomeCondition,
  type DomeArrangement,
} from '@aesircodeworks/eco-campus/destination'
import { ArrowLeft, ArrowRight, Download } from 'lucide-react'
import { button, eyebrow, opts, rows } from '../coordination/ui'
import measurements from './approach.json'

// A clean run can have null in every detail field.
const exterior: (Omit<(typeof measurements)[number], 'detail'> & {
  detail: { mm: number; at: number[] } | null
})[] = measurements

type Row = ReturnType<typeof domeRouteTable>[number]
type Point = [number, number]
export type AccessSelection = {
  condition: DomeCondition
  target: string
  direction: Row['direction']
  step?: number
}
const m = (v: number) => v.toFixed(3) + ' m'
const xy = (p: Point) => p.map((x) => x.toFixed(2)).join(', ')
const points = (list: Point[]) => list.map(([x, y]) => x + ',' + -y).join(' ')
const labels = {
  normal: 'Hosted visit',
  interrupted: 'Presentation interrupted',
  closed: 'E07 unavailable',
  bothClosed: 'Both exits unavailable',
}
const profile = (leg: Row['leg']) => exterior.filter((section) => leg?.paths.includes(section.path))

function routeCSV(data: Row[], condition: DomeCondition) {
  const header = [
    'Condition',
    'Approach',
    'Direction',
    'Route available',
    'Total m',
    'Exterior m',
    'Exterior width m',
    'Exterior limit',
    'East m',
    'North m',
    'Up m',
    'Exterior paths',
    'Dome m',
    'Width m',
    'Lane m',
    'Physical width m',
    'Component',
    'Local X',
    'Local Y',
    'Obstacle X',
    'Obstacle Y',
    'Headroom m',
    'Overhead',
    'Head X',
    'Head Y',
    'Turn in place',
    'Turn limit',
    'Turn X',
    'Turn Y',
    'Dome waypoints XY m',
    'Surface review (path mm east north)',
    'Dome turn diameter m',
    'Exterior headroom (path mm east north)',
    'Opening',
    'Exterior waypoints EC-LOCAL XYZ m',
    'Maximum sampled grade error mm',
    'Turn clear diameter m',
  ]
  const csv = [
    header,
    ...data.map(({ stop: s, direction, available, leg, distance, points, alternate }) => [
      labels[condition],
      s.name,
      direction,
      available,
      distance,
      leg?.length,
      leg?.width,
      leg?.limit,
      ...(leg?.at ?? ['', '', '']),
      leg?.paths.join(' / '),
      s.length,
      s.width,
      s.lane,
      2 * s.side.distance,
      s.side.component,
      ...s.side.at,
      ...s.side.obstacle,
      s.overhead?.distance,
      s.overhead?.component,
      ...(s.overhead?.at ?? ['', '']),
      s.turns,
      s.turning.side.component,
      ...s.turning.side.at,
      points.map((p) => p.join(' ')).join(' | '),
      profile(leg)
        .flatMap(({ path, detail }) => (detail ? [[path, detail.mm, ...detail.at].join(' ')] : []))
        .join(' | '),
      domeProbe.turn,
      profile(leg)
        .flatMap(({ path, overhead }) =>
          overhead ? [[path, overhead.mm, ...overhead.at].join(' ')] : [],
        )
        .join(' | '),
      available ? (alternate ? 'Garden exit' : 'E07') : '',
      leg?.points.map((p) => p.join(' ')).join(' | '),
      leg ? Math.max(...profile(leg).map((p) => p.gradeErrorMm)) : '',
      s.turning.side.distance * 2,
    ]),
  ]
    .map((line) => line.map((n) => (typeof n === 'number' ? n.toFixed(5) : n)).join(','))
    .join('\r\n')
  return 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)
}

export function AccessPanel({
  study,
  selection,
  arrangement,
  data,
  row,
}: {
  study: DomeStudyResult
  selection: AccessSelection
  arrangement: DomeArrangement
  data: Row[]
  row: Row
}) {
  const { condition, step } = selection
  const { stop: s, leg, distance, available, alternate } = row
  const { parked } = arrangement
  const { side, overhead } = s
  const changing = step !== undefined
  const gate = alternate ? 'Garden exit' : 'E07'
  return (
    <div className="access-panel">
      {changing ? (
        <>
          <div className="access-step">
            {button('previousStep', '', undefined, 'Previous step', ArrowLeft)}
            <strong>
              Step {step + 1} of {changeover.length}
            </strong>
            {button('nextStep', '', undefined, 'Next step', ArrowRight)}
          </div>
          <div className="dome-play">{button('rehearse', 'Rehearse all 12 chair moves')}</div>
          <p>{changeover[step]}</p>
          {rows({
            'In banks': domePlan.seats - parked.length,
            'In storage': parked.length,
            Guests: arrangement.people.length ? 12 : 0,
          })}
          <p>
            Each manual rack fits a 0.90 × 0.90 m bay. E1 is already parked for the accessible
            layout. The full rehearsal includes E1 and shows each lock and handling path.
          </p>
          <div className="sp-gates">{button('finishChange', 'Return to occupied plan')}</div>
        </>
      ) : (
        <>
          {opts(
            'domeStop',
            'Approach',
            Object.fromEntries(
              data.filter((r) => r.direction === 'outward').map((r) => [r.stop.name, r.stop.name]),
            ),
            s.name,
          )}
          <div className="sp-gates" role="group" aria-label="Direction">
            {button('outward', 'From Arrival', row.direction === 'outward')}
            {button('returning', 'To Arrival', row.direction === 'returning')}
          </div>
          {opts('domeCondition', 'Operating case', labels, condition)}
          {!available ? (
            <div className="sp-note" role="status">
              {condition === 'bothClosed'
                ? 'Both exits unavailable. No route in either direction.'
                : condition === 'closed' && row.direction === 'outward'
                  ? 'Admission suspended. The garden exit is outbound only.'
                  : 'Route unavailable. Check the approach clearance.'}
            </div>
          ) : (
            <>
              {condition === 'interrupted' && (
                <div className="sp-note">
                  Projection stopped. The occupied return route remains available through E07.
                  Emergency lighting needs separate verification.
                </div>
              )}
              <div className="access-status" role="status">
                {distance!.toFixed(2)} m via {gate} · Dome probe clear
              </div>
              {alternate && (
                <p>
                  Leave between displays 4 and 5. The 2.40 m garden walk rejoins P05 without
                  crossing E07 or P12. Admission is suspended.
                </p>
              )}
            </>
          )}
          <div className="access-key">
            <span>12 guests · 2 hosts</span>
            <span>{arrangement.open ? 'All 12 chairs stored' : '11 chairs in use · 1 stored'}</span>
            <span>E1 · mobility device &nbsp; E2 · companion</span>
            <span>H1, H2 · hosts &nbsp; 1–8 · displays</span>
          </div>
          {s.name === 'E1 docking' && s.turns && (
            <p className="access-status">
              Turn in place at E1 · Ø {m(2 * s.turning.side.distance)} clear
            </p>
          )}
          <div>
            {eyebrow('Dome · local metres')}
            {rows({
              'Limiting width': m(s.width),
              'Physical constraint': side.component,
              'Clear about route axis': m(side.distance * 2),
              'Route X, Y': xy(side.at),
              'Obstacle X, Y': xy(side.obstacle),
              Headroom: overhead ? m(overhead.distance) : 'Open',
              Overhead: overhead?.component ?? '—',
              'Overhead X, Y': overhead ? xy(overhead.at) : '—',
              'Turn · Ø 1.60 m': s.turns ? 'Clear' : 'Blocked',
            })}
            {!s.turns && <p>Turning circle obstructed. Limit · {s.turning.side.component}.</p>}
          </div>
          {leg && (
            <details>
              <summary>
                {alternate ? 'Garden exit → Arrival Pavilion' : 'Arrival Pavilion ↔ E07'}
              </summary>
              <p>{leg.paths.join(' → ')}</p>
              {rows({
                'Exterior distance': leg.length.toFixed(2) + ' m',
                'Minimum width': m(leg.width!),
                Path: leg.limit,
              })}
              <table>
                <thead>
                  <tr>
                    <th>Path</th>
                    <th>Width · m</th>
                    <th>Head · m</th>
                  </tr>
                </thead>
                <tbody>
                  {leg.paths.map((path) => {
                    const section = exterior.find((e) => e.path === path)
                    return (
                      <tr key={path}>
                        <th>{path}</th>
                        <td>{section ? (section.widthMm / 1000).toFixed(3) : '—'}</td>
                        <td>{section?.overhead ? (section.overhead.mm / 1000).toFixed(3) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p>
                Sampled surface deviation from grade ·{' '}
                {Math.max(...profile(leg).map((p) => p.gradeErrorMm))} mm rounded. Checked across
                1.60 m at intervals up to 50 mm.
              </p>
              {profile(leg).map(
                ({ path, detail }) =>
                  detail && (
                    <p key={path}>
                      {path} · +{detail.mm} mm at ({detail.at.join(', ')})
                    </p>
                  ),
              )}
            </details>
          )}
          <details>
            <summary>Full route table · {data.length} legs</summary>
            <table>
              <thead>
                <tr>
                  <th>Approach</th>
                  <th>In · m</th>
                  <th>Out · m</th>
                  <th>Width</th>
                </tr>
              </thead>
              <tbody>
                {data
                  .filter((r) => r.direction === 'outward')
                  .map((r) => {
                    const back = data.find(
                      (t) => t.direction === 'returning' && t.stop.name === r.stop.name,
                    )!
                    const open = r.available ? r : back
                    return (
                      <tr key={r.stop.name}>
                        <th>{r.stop.name}</th>
                        {[r, back].map((t) => (
                          <td key={t.direction}>{t.distance?.toFixed(1) ?? '—'}</td>
                        ))}
                        <td>{open.available ? open.stop.width.toFixed(3) : '—'}</td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
            <a
              download={'P12.1-' + study.layout + '-' + condition + '.csv'}
              href={routeCSV(data, condition)}
            >
              <Download size={15} /> Download measurements
            </a>
          </details>
          <details>
            <summary>Clearance and exit review</summary>
            <p>
              A 0.90 m × 2.05 m probe follows each segment. Width is the smaller of the marked lane
              and twice the nearest lateral gap. Amber marks the nearest physical constraint. The
              dashed circle is a 1.60 m turn.
            </p>
            <p>
              {study.closestDisplay} · {(study.gardenGap.distance * 1000).toFixed(0)} mm from the
              path edge to the nearest {study.gardenGap.component.toLowerCase()}. The 96-sided loop
              measures {m(study.pathWidth)} across its flats.
            </p>
            <p>
              E07 serves arrivals and departures. The opposite garden exit is for evacuation only.
              E1 uses the full 1.60 m disc throughout travel. The interior sweep excludes floor
              details up to 20 mm, including the 8 mm disc. Verify hardware, lighting and evacuation
              before occupancy.
            </p>
          </details>
        </>
      )}
    </div>
  )
}

// Draw in Dome-local metres over the orthographic camera. The plan remains
// registered to the actual chairs and foliage through resizes and zoom.
export function AccessDrawing({
  arrangement,
  row,
  scale,
  step,
  condition,
}: {
  arrangement: DomeArrangement
  row: Row
  scale: number
  step?: number
  condition: DomeCondition
}) {
  const closed = condition === 'closed' || condition === 'bothClosed'
  const colour = !row.available ? '#a44f13' : '#176849'
  const ink = '#184c3c',
    blue = '#19658a',
    amber = '#a44f13'
  const font = Math.min(0.8, Math.max(0.28, 12 / scale))
  const changing = step !== undefined
  const s = row.stop
  const end = s.points.at(-1)!
  function label([x, y]: Point, value: string, tint = ink, size = font) {
    return (
      <text
        x={x}
        y={-y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={size}
        fill={tint}
        stroke="#fffffc"
        strokeWidth={size * 0.28}
        paintOrder="stroke"
        strokeLinejoin="round"
        fontWeight={650}
      >
        {value}
      </text>
    )
  }
  function dimension(x: number, y: number, width: number, value: string) {
    return (
      <g>
        <path
          d={`M${x} ${-y}h${width}m0 -.15v.30M${x} ${-y - 0.15}v.30`}
          fill="none"
          stroke={ink}
          strokeWidth={0.035}
        />
        {label([x + width / 2, y + 0.18 + font / 2], value)}
      </g>
    )
  }
  const { side } = s
  return (
    <g className="access-plan" transform={`scale(${scale})`}>
      {!changing && (
        <>
          <polyline
            points={points(row.points)}
            fill="none"
            stroke={colour}
            strokeWidth={s.name === 'E1 docking' ? domeProbe.turn : domeProbe.diameter}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={row.available ? 0.17 : 0.09}
          />
          <polyline
            points={points(row.points)}
            fill="none"
            stroke={colour}
            strokeWidth={0.075}
            strokeDasharray={row.available ? undefined : '.18 .20'}
            strokeLinejoin="round"
          />
          {row.available && (
            <path
              d="M-.23 .12L0 -.16L.23 .12"
              fill="none"
              stroke={colour}
              strokeWidth=".1"
              transform={`translate(0 ${row.alternate ? -7.7 : 7.7}) rotate(${row.direction === 'returning' && !row.alternate ? 180 : 0})`}
            />
          )}
          <circle
            cx={end[0]}
            cy={-end[1]}
            r={domeProbe.turn / 2}
            fill="none"
            stroke={s.turns ? blue : amber}
            strokeWidth={0.055}
            strokeDasharray=".17 .1"
          />
          <path
            d={`M${side.at[0]} ${-side.at[1]} L${side.obstacle[0]} ${-side.obstacle[1]}`}
            stroke={amber}
            strokeWidth={0.075}
          />
          <circle
            cx={side.obstacle[0]}
            cy={-side.obstacle[1]}
            fill={amber}
            stroke="white"
            strokeWidth=".05"
            r=".155"
          />
          {displayFronts.map(({ angle, name }, i) => (
            <g key={name}>
              {label(
                [8.13 * Math.cos(angle), 8.13 * Math.sin(angle)],
                String(i + 1),
                s.name === name ? blue : ink,
              )}
            </g>
          ))}
          {arrangement.people.map(({ id, at, angle, width, depth, kind }) => (
            <g key={id}>
              <rect
                x={-depth / 2}
                y={-width / 2}
                width={depth}
                height={width}
                transform={`translate(${at[0]} ${-at[1]}) rotate(${(-angle * 180) / Math.PI})`}
                stroke={kind === 'device' || kind === 'companion' ? blue : ink}
                fill="none"
                strokeWidth=".032"
              />
              {kind !== 'guest' && label(at, id, kind === 'host' ? ink : blue, font * 0.88)}
            </g>
          ))}
          {dimension(-domePlan.aisle / 2, -4.15, domePlan.aisle, '1.80')}
          {dimension(domePlan.pathInner, 0, domePlan.pathOuter - domePlan.pathInner, '1.70')}
        </>
      )}
      {arrangement.parked.map(({ id, at: [x, y] }) => (
        <g key={id}>
          <rect
            x={x - 0.45}
            y={-y - 0.45}
            width=".9"
            height=".9"
            stroke={ink}
            strokeWidth=".025"
            fill="#fff"
            fillOpacity=".25"
          />
          {changing && label([x, y], id, ink, font * 0.82)}
        </g>
      ))}
      {!changing &&
        label(
          [0, arrangement.open ? 3.6 : 4.51],
          arrangement.open ? '12 stored' : '1 stored',
          ink,
          font * 0.85,
        )}
      {changing &&
        arrangement.chairs
          .filter((q) => !arrangement.parked.some((p) => p.id === q.id))
          .map((q) => <g key={q.id}>{label(q.at, q.id, ink, font * 0.85)}</g>)}
      {changing && dimension(-2.25, 2.2, 4.5, '4.50 m')}
      {dimension(-domePlan.portal / 2, -10.15, domePlan.portal, '3.00')}
      {label([0, -10.68], closed ? 'E07 ×' : 'E07', closed ? amber : ink)}
      {closed && <path d="M-1.5 9.35h3" stroke={amber} strokeWidth=".25" />}
      {label(
        [0, 10.62],
        condition === 'bothClosed' ? 'Garden exit ×' : 'Garden exit',
        condition === 'bothClosed' ? amber : ink,
      )}
      {condition === 'bothClosed' && <path d="M-1.5 -9.35h3" stroke={amber} strokeWidth=".25" />}
    </g>
  )
}
