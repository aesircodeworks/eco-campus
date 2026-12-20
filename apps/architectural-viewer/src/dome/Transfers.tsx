import {
  carrier,
  domePlan,
  parking,
  seatTransfers,
  storageArea,
  transferDistance,
  type TransferFrame,
} from '@aesircodeworks/eco-campus/destination'
import { Camera, Download, Pause, Play, RotateCcw } from 'lucide-react'
import { useControls } from '@/components/Controls'
import { button, opts, rows } from '../coordination/ui'

const mm = (n: number) => Math.floor(n * 1000 + 1e-6) + ' mm'
const moves = Object.fromEntries(seatTransfers.map(({ id }, i) => [i, `${i + 1} · Chair ${id}`]))
const allClear = seatTransfers.every((m) => m.clear)
const csv = [
  'Store order,Restore order,Seat,Bank X m,Bank Y m,Bay X m,Bay Y m,Travel m,Nearest chair,Chair gap mm,E07 strip gap mm,Loop gap mm,Handler approach gap mm,Sweep clear',
  ...seatTransfers.map(
    ({ id, source, destination, distance, nearest, entryGap, loopGap, serviceGap, clear }, i) =>
      [
        i + 1,
        seatTransfers.length - i,
        id,
        ...source.center,
        ...destination.center,
        distance,
        nearest.id,
        nearest.gap * 1000,
        entryGap * 1000,
        loopGap * 1000,
        serviceGap * 1000,
        clear,
      ]
        .map((n) => (typeof n === 'number' ? Number(n.toFixed(4)) : n))
        .join(','),
  ),
].join('\r\n')

function Comparison() {
  const manualMinutes = (transferDistance / 0.45 + 30 * domePlan.seats + 120) / 60
  // Two annular floor pockets spanning the six chair pitches on each bank.
  const pocketArea = (4.7 ** 2 - 3.65 ** 2) * 6 * domePlan.seatPitch
  return (
    <details>
      <summary>Manual or retractable?</summary>
      <p>
        We chose manual racks for this design. They keep the slab intact and let staff isolate one
        faulty seat. The figures below are estimates per full changeover.
      </p>
      <table>
        <thead>
          <tr>
            <th>Estimate</th>
            <th>Manual</th>
            <th>Retractable</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Storage</th>
            <td>{storageArea.toFixed(2)} m²</td>
            <td>{pocketArea.toFixed(2)} m²</td>
          </tr>
          <tr>
            <th>Volume</th>
            <td>{(storageArea * carrier.height).toFixed(2)} m³</td>
            <td>{(pocketArea * 1.4).toFixed(2)} m³</td>
          </tr>
          <tr>
            <th>Staff</th>
            <td>2</td>
            <td>1</td>
          </tr>
          <tr>
            <th>Time</th>
            <td>{manualMinutes.toFixed(1)} min</td>
            <td>6 min</td>
          </tr>
          <tr>
            <th>Drive</th>
            <td>0 kW</td>
            <td>3 kW</td>
          </tr>
        </tbody>
      </table>
      <p>
        <b>Manual.</b> One handler and one spotter. Allow 0.45 m/s, 30 seconds per chair for
        release, repositioning and locking, plus two minutes for checks. Stop, secure and isolate a
        jammed rack. Keep the area clear until recovery.
      </p>
      <p>
        <b>Retractable.</b> Two curved pits, 1.40 m deep, would need structural and drainage
        changes. Assume two 1.5 kW drives, four minutes of motion and two minutes for checks. A
        fault takes a bank out of use pending isolation and manual recovery.
      </p>
    </details>
  )
}

export function TransferPanel({
  frame,
  playing,
  reverse,
}: {
  frame: TransferFrame
  playing: boolean
  reverse: boolean
}) {
  const { actions } = useControls()
  const { move, position, inBanks, moving, stored, lift, phase } = frame
  const progress = Math.round(100 * position)
  return (
    <div className="access-panel transfer-panel">
      <div className="sp-gates" role="group" aria-label="Move direction">
        {button('parkSeats', 'Store', !reverse)}
        {button('restoreSeats', 'Restore', reverse)}
      </div>
      <div className="transfer-controls">
        {button(
          'runSeats',
          playing ? 'Pause' : 'Play',
          undefined,
          undefined,
          playing ? Pause : Play,
        )}
        <input
          id="chairProgress"
          type="range"
          min={0}
          max={seatTransfers.length * 100}
          step={1}
          value={progress}
          aria-label="Chair transfer progress"
          aria-valuetext={move.id + ' · ' + phase}
          onChange={(e) => actions.choose?.('chairProgress', e.currentTarget.value)}
        />
        {button('rewindSeats', '', undefined, 'Restart transfers', RotateCcw)}
      </div>
      <div className="transfer-focus">
        {opts('chairChoice', 'Chair transfer', moves, String(seatTransfers.indexOf(move)))}
        {button('inspectRack', 'Base', undefined, 'Inspect carrier base', Camera)}
      </div>
      <div className="access-key" role="status" data-phase={phase}>
        <strong>
          {move.id} · {phase} · {mm(lift * carrier.footTravel)} lift
        </strong>
        <span>
          {inBanks} in banks · {moving} moving · {stored} stored
        </span>
      </div>
      <div className="sp-gates">{button('closeTransfers', 'Back to changeover')}</div>
      <div>
        <p className={move.clear ? 'access-status' : 'sp-note'}>
          {move.clear ? 'Sweep clear' : 'Transfer blocked'} · {move.distance.toFixed(2)} m travel
        </p>
        {rows({
          ['Gap to ' + move.nearest.id]: mm(move.nearest.gap),
          'Gap to E07 aisle': mm(move.entryGap),
          'Gap to garden loop': mm(move.loopGap),
          'Handler to chairs on foot': mm(move.serviceGap),
          'Rack and handler': '1.66 × 0.86 m',
          'Bay height': '1.23 m',
        })}
      </div>
      <p>
        Green marks the chair and handler sweep. The square covers the pivot. Dashed blue shows the
        handler’s walk from E07 and back after guests leave.
      </p>
      <p>
        Rehearsal starts with 12 empty chairs. Store E1 first to make room for the mobility device
        in the occupied plan.
      </p>
      <details>
        <summary>Hardware and limits</summary>
        <p>
          Four ball rollers stay with each pedestal. Release the foot lock to raise the four pads 35
          mm. Lower them at the bay and check the lock. No floor tracks or sockets remain.
        </p>
        <p>
          Only one rack moves at a time. Test the 40 mm rack gap, pedal reach, steering, stability
          and the 8 mm disc edge with a physical mock-up. Playback time is illustrative.
        </p>
      </details>
      <details>
        <summary>Inventory · {seatTransfers.length} chairs</summary>
        <p>
          {transferDistance.toFixed(2)} m each way ·{' '}
          {allClear ? 'All sweeps clear' : 'Review blocked sweeps'}
        </p>
        <table>
          <thead>
            <tr>
              <th>Chair</th>
              <th>State</th>
              <th>Travel</th>
              <th>Gap</th>
            </tr>
          </thead>
          <tbody>
            {seatTransfers.map((item, i) => (
              <tr key={item.id} aria-current={move === item}>
                <th>{item.id}</th>
                <td>{i < stored ? 'Stored' : i === stored && moving ? 'Moving' : 'Bank'}</td>
                <td>{item.distance.toFixed(2)} m</td>
                <td>{mm(item.nearest.gap)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <a
          download="P12.2-chair-transfers.csv"
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)}
        >
          <Download size={15} />
          Download seat inventory
        </a>
      </details>
      <Comparison />
    </div>
  )
}

type Point = [number, number]
const xy = ([x, y]: Point) => x + ',' + -y
const pose = ({ center: [x, y], angle }: { center: Point; angle: number }) =>
  `translate(${x} ${-y}) rotate(${(-angle * 180) / Math.PI})`

export function TransferDrawing({ frame, scale }: { frame: TransferFrame; scale: number }) {
  const { move, active, handler } = frame
  const ink = move.clear ? '#176849' : '#a44f13',
    blue = '#19658a'
  const font = Math.max(0.25, Math.min(0.72, 12 / scale))
  const label = ([x, y]: Point, value: string, fill = ink) => (
    <text
      x={x}
      y={-y}
      fill={fill}
      stroke="white"
      strokeWidth={font * 0.25}
      paintOrder="stroke"
      textAnchor="middle"
      dominantBaseline="central"
      fontWeight="650"
      fontSize={font}
    >
      {value}
    </text>
  )
  return (
    <g className="access-plan transfer-plan" transform={`scale(${scale})`} data-chair={move.id}>
      <polyline
        points={move.approach.map(xy).join(' ')}
        stroke={blue}
        fill="none"
        strokeWidth=".055"
        strokeDasharray=".18 .16"
      />
      <polyline
        points={move.release.slice(0, -1).map(xy).join(' ')}
        stroke={blue}
        fill="none"
        strokeWidth=".055"
        strokeDasharray=".18 .16"
      />
      {label([0, -10.6], 'E07', blue)}
      {parking.map((p) => (
        <rect
          key={p.id}
          x={p.at[0] - 0.45}
          y={-p.at[1] - 0.45}
          width=".9"
          height=".9"
          stroke={p.id === move.id ? blue : ink}
          strokeWidth={p.id === move.id ? 0.08 : 0.024}
          fill="white"
          fillOpacity=".3"
        />
      ))}
      {move.swept.map((r, i) => (
        <rect
          key={i}
          transform={pose(r)}
          x={-r.depth / 2}
          y={-r.width / 2}
          width={r.depth}
          height={r.width}
          stroke={ink}
          strokeWidth=".028"
          fill={ink}
          fillOpacity=".13"
        />
      ))}
      <polyline
        points={move.path.map(xy).join(' ')}
        stroke={ink}
        strokeWidth=".06"
        fill="none"
        strokeLinejoin="round"
      />
      {move.fixed.map((c) =>
        scale * carrier.bay >= 21 ? (
          <g key={c.id}>{label(c.center, c.id)}</g>
        ) : (
          <circle
            key={c.id}
            cx={c.center[0]}
            cy={-c.center[1]}
            r=".16"
            stroke="white"
            strokeWidth=".05"
            fill={ink}
          />
        ),
      )}
      <rect
        transform={pose(active)}
        x={-carrier.depth / 2}
        y={-carrier.width / 2}
        width={carrier.depth}
        height={carrier.width}
        stroke={blue}
        strokeWidth=".075"
        fill={blue}
        fillOpacity=".26"
      />
      <rect
        transform={pose({ center: handler, angle: active.angle })}
        x={-carrier.handlerDepth / 2}
        y={-carrier.handlerWidth / 2}
        width={carrier.handlerDepth}
        height={carrier.handlerWidth}
        stroke={blue}
        strokeWidth=".045"
        fill="white"
        fillOpacity=".55"
      />
      {label(active.center, active.id, blue)}
      {scale * carrier.bay >= 21 && label(handler, 'H', blue)}
      {label([0, 5.6], '4.50 m')}
      <path d="M-2.25 -5.1H2.25M-2.25 -5.22v.24M2.25 -5.22v.24" stroke={ink} strokeWidth=".04" />
    </g>
  )
}
