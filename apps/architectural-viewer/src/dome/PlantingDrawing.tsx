import {
  gardenSchedule,
  gardenTrial,
  gardenRoute,
  gardenDrip,
  bedDetail,
  domePlan,
  type GardenCircuit,
  type PlantingReport,
} from '@aesircodeworks/eco-campus/destination'
import type { PlantingSelection } from './Planting'
import { useControls } from '@/components/Controls'

const ink = '#114e40',
  green = '#247455',
  blue = '#236397',
  amber = '#ac520e',
  paper = '#f8faf6',
  grey = '#63746e'
const circuit = { feed: green, drain: blue, spill: amber }
const mm = (v: number) => Math.round(v * 1000)

function Detail({
  selection: s,
  width,
  height,
}: {
  selection: PlantingSelection
  width: number
  height: number
}) {
  const bed = gardenSchedule[s.index],
    flow = gardenTrial(s.condition, s.index).beds[s.index]
  const service = s.drawing === 'service'
  const w = Math.max(1, Math.min(width - 16, (height - 92) * 1.42, 950)),
    h = w / 1.42
  const drawing = service
    ? 'E07 · ' + bed.side + ' services'
    : 'Display ' + (s.index + 1) + ' · Bed section'
  const pipe = (d: string, c: GardenCircuit) => {
    const active = c === 'feed' ? flow.circuit !== null : flow.circuit === c
    return (
      <path
        d={d}
        fill="none"
        stroke={circuit[c]}
        strokeWidth={active ? 5 : 2.5}
        strokeLinejoin="round"
        strokeDasharray={active ? '' : '7 5'}
      />
    )
  }
  const tag = (
    x: number,
    y: number,
    name: string,
    fill = ink,
    anchor: 'middle' | 'start' | 'end' = 'middle',
  ) => (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fill={fill}
      stroke={paper}
      strokeWidth={4}
      paintOrder="stroke"
      strokeLinejoin="round"
    >
      {name}
    </text>
  )
  return (
    <>
      <rect x={-width / 2} y={-height / 2} width={width} height={height} fill={paper} />
      <svg
        x={-w / 2}
        y={-h / 2 + 9}
        width={w}
        height={h}
        viewBox="0 0 640 450"
        fontSize={17}
        fontWeight={600}
        aria-label={drawing}
      >
        <text x="16" y="26" fontSize="23" fill={ink}>
          {drawing}
        </text>
        {tag(624, 24, bed.zone + ' · Schematic', grey, 'end')}
        <path d="M16 42H624M16 402H624" stroke="#bccfc5" />
        {service ? (
          <g>
            <rect
              x="25"
              y="82"
              width="222"
              height="59"
              fill="#d6e4d8"
              stroke={green}
              strokeWidth="2"
            />
            <path d="M16 141H623 M16 171H270" stroke="#70867c" strokeWidth="2" />
            <rect x="16" y="142" width="254" height="28" fill="#dce1de" />
            {tag(55, 73, bed.valve, green)}
            {tag(137, 73, bed.cleanout, blue)}
            {tag(222, 73, 'Bypass', amber)}
            {tag(437, 88, 'E07 · outside the opening')}
            {tag(437, 116, 'Campus supply pending', green)}
            {pipe('M609 191H56V94H100', 'feed')}
            <path d="M46 103L66 117V103L46 117Z" fill={green} />
            {tag(480, 182, flow.delivered ? 'Supply · −0.38 m' : 'Supply off', green)}
            {pipe('M136 90V258L395 279H440', 'drain')}
            {pipe('M220 87V316L458 343H512', 'spill')}
            <circle cx="610" cy="191" r="6" fill={paper} stroke={green} strokeWidth="3" />
            {s.condition === 'blocked' && (
              <path d="M126 225l20 20m0 -20l-20 20" stroke="#a63829" strokeWidth="6" />
            )}
            <rect
              x="440"
              y="257"
              width="155"
              height="46"
              rx="5"
              fill="#ddecf5"
              stroke={blue}
              strokeWidth={2}
            />
            <rect
              x="510"
              y="322"
              width="112"
              height="46"
              rx="5"
              fill="#f9e5ce"
              stroke={amber}
              strokeWidth={2}
            />
            {tag(519, 286, 'Recovery', blue)}
            {tag(565, 351, 'Reserve', amber)}
            {tag(292, 249, 'Drain · −1.08 m', blue)}
            {tag(340, 315, 'Overflow · −1.43 m', amber)}
            {tag(285, 385, 'Sealed cells · 180 L each · Pump-out pending', grey)}
            {tag(320, 434, flow.action, flow.circuit === 'spill' ? amber : ink)}
          </g>
        ) : (
          <g>
            <rect x="96" y="212" width="444" height="86" fill="#d0b89c" />
            <rect x="96" y="207" width="444" height="6" fill="#788970" />
            <rect x="96" y="298" width="444" height="22" fill="#c2d2db" />
            <path d="M96 194V324H540V194" stroke="#a1afa7" strokeWidth="17" fill="none" />
            <path d="M107 198V317H529V198" stroke={ink} strokeWidth="3" fill="none" />
            <path d="M16 333H624V352H16Z" fill="#dce3de" />
            <path d="M96 372H540M96 362V382M540 362V382" stroke={grey} strokeWidth="2" />
            {tag(318, 378, '2.25 m · Bed width')}
            <g fill="#93b39c" stroke="#507f66" strokeWidth="2">
              {[178, 268, 393].map((x, i) => (
                <g
                  key={x}
                  transform={'translate(' + x + ' 207) scale(' + (i === 1 ? 1 : 0.78) + ')'}
                >
                  {[-60, -32, 0, 28, 55].map((a, j) => (
                    <path
                      key={a}
                      d="M0 0 Q-30 -58 1 -110 Q24 -57 0 0Z"
                      fill={j % 2 ? '#bed1bc' : '#8bb096'}
                      transform={'rotate(' + a + ')'}
                    />
                  ))}
                  <path
                    d="M0 0 Q-25 12 -27 55 M0 0 Q25 20 25 54M0 0V65"
                    stroke="#8c745c"
                    fill="none"
                  />
                </g>
              ))}
            </g>
            <path d="M519 202V89H473" stroke={grey} strokeWidth="6" fill="none" />
            <rect x="439" y="82" width="53" height="14" rx="3" fill="#e5dcbd" stroke="#9b936f" />
            {tag(468, 70, 'Grow bar · 2.46 m')}
            {tag(135, 70, 'Tool height · ' + bedDetail.poleHeight.toFixed(2) + ' m')}
            <path d="M62 92H425" stroke={amber} strokeDasharray="6 5" strokeWidth="2" />
            {pipe('M152 341V207H208', 'feed')}
            {pipe('M318 191V341', 'drain')}
            {pipe('M462 201V341', 'spill')}
            {tag(140, 192, 'Drip', green)}
            {tag(314, 185, bed.cleanout, blue)}
            {tag(478, 179, 'Overflow', amber)}
            {tag(318, 256, '320 mm · Root medium')}
            {tag(318, 315, '80 mm · Drainage', blue)}
            {tag(45, 291, 'Walk')}
            {tag(590, 291, 'Shell')}
            {tag(
              320,
              434,
              'Lined bed · ' +
                bed.rootVolume.toFixed(2) +
                ' m³ root volume · ' +
                bed.reach.toFixed(2) +
                ' m reach',
            )}
          </g>
        )}
      </svg>
    </>
  )
}

export function PlantingDrawing({
  selection: s,
  scale,
  width,
  height,
  report,
}: {
  selection: PlantingSelection
  scale: number
  width: number
  height: number
  report: PlantingReport[]
}) {
  const ui = useControls()
  const water = s.drawing === 'water'
  const detail = s.drawing === 'section' || s.drawing === 'service'
  const trial = gardenTrial(s.condition, s.index)
  const point = ([x, y]: number[]) => [x * scale, -y * scale].join(',')
  const polar = (r: number, a: number) => [r * Math.cos(a), r * Math.sin(a)]
  const label = (x: number, y: number, text: string, fill = ink) => (
    <text
      x={x}
      y={y}
      fill={fill}
      fontSize={scale < 20 ? 10 : 13}
      fontWeight={650}
      textAnchor="middle"
      stroke={paper}
      strokeWidth="4"
      paintOrder="stroke"
    >
      {text}
    </text>
  )
  return (
    <g className="access-plan planting-drawing" data-drawing={s.drawing} data-growth={s.growth}>
      {detail ? (
        <Detail selection={s} width={width} height={height} />
      ) : (
        <>
          <circle
            r={domePlan.pathOuter * scale}
            stroke={ink}
            strokeDasharray="5 4"
            strokeWidth="1.3"
            fill="none"
          />
          {water && (
            <>
              {[gardenSchedule[3], gardenSchedule[4]].map((b) => (
                <g key={b.index}>
                  {(Object.keys(circuit) as GardenCircuit[]).map((c) => (
                    <polyline
                      key={c}
                      points={gardenRoute(b, c).map(point).join(' ')}
                      fill="none"
                      stroke={circuit[c]}
                      opacity={0.6}
                      strokeWidth={2.5}
                      strokeDasharray="3 3"
                    />
                  ))}
                </g>
              ))}
              {(['feed', 'drain', 'spill'] as const).map((c) => {
                const flow = trial.beds[s.index]
                const path = gardenRoute(flow.bed, c)
                const [x, y] = c === 'feed' ? path[0] : path.at(-1)!
                const active = c === 'feed' ? !!flow.circuit : flow.circuit === c
                return (
                  <g key={c}>
                    <polyline
                      points={path.map(point).join(' ')}
                      fill="none"
                      stroke={circuit[c]}
                      strokeWidth={active ? 3 : 1.5}
                      strokeDasharray={active ? '' : '5 4'}
                    />
                    <circle cx={x * scale} cy={-y * scale} r={4} fill={circuit[c]} stroke="white" />
                  </g>
                )
              })}
            </>
          )}
          {gardenSchedule.map((b) => {
            const selected = b.index === s.index
            const [x, y] = polar(water ? 5.97 : 8.2, b.mid)
            const arc = (r: number) =>
              Array.from({ length: 33 }, (_, i) =>
                point(polar(r, b.mid + (b.span * (i - 16)) / 32)),
              )
            const hex = selected ? ink : '#f9fcfa'
            return (
              <g key={b.index}>
                {selected && (
                  <polygon
                    points={[...arc(7.1), ...arc(9.35).reverse()].join(' ')}
                    fill="#076c4620"
                    stroke={ink}
                    strokeWidth={2}
                  />
                )}
                {water && (
                  <polyline
                    points={gardenDrip(b).map(point).join(' ')}
                    fill="none"
                    stroke={trial.beds[b.index].delivered ? green : '#999'}
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={x * scale}
                  cy={-y * scale}
                  r={scale < 20 ? 10 : 14}
                  fill={hex}
                  stroke={ink}
                />
                <text
                  x={x * scale}
                  y={-y * scale + 4}
                  textAnchor="middle"
                  fontWeight="700"
                  fontSize={scale < 20 ? 11 : 13}
                  fill={selected ? paper : ink}
                >
                  {b.index + 1}
                </text>
                <circle
                  className="sp-hit bed-target"
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={b.identity.name}
                  cx={x * scale}
                  cy={-y * scale}
                  r={22}
                  fill="transparent"
                  onClick={() => ui.actions.choose?.('bedChoice', String(b.index))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      ui.actions.choose?.('bedChoice', String(b.index))
                    }
                  }}
                />
              </g>
            )
          })}
          {!water &&
            report
              .filter((r) => r.growth === s.growth && r.bed.index === s.index)
              .map((r) => {
                const [x, y] = r.rows[0].obstacle
                const angle = Math.atan2(y, x)
                const tx = Math.cos(angle) * 4.9 * scale,
                  ty = -Math.sin(angle) * 4.9 * scale
                return (
                  <g key={s.index}>
                    <line
                      x1={tx}
                      y1={ty}
                      x2={x * scale}
                      y2={-y * scale}
                      stroke={amber}
                      strokeWidth={2}
                    />
                    <circle cx={x * scale} cy={-y * scale} r={5} fill={amber} stroke="white" />
                    {label(tx, ty + 4, mm(r.rows[0].walk) + ' mm', amber)}
                  </g>
                )
              })}
          {water && (
            <>
              <rect x={-scale * 3.6} width={scale * 7.2} y={-22} height={44} fill={paper} rx={9} />
              {label(0, -3, 'E07 · ' + gardenSchedule[s.index].side)}
              {label(0, 13, 'Tie-ins pending', amber)}
            </>
          )}
          {label(0, scale * 8.25, 'E07')}
          {label(0, -scale * 8.25, 'Garden exit')}
        </>
      )}
    </g>
  )
}
