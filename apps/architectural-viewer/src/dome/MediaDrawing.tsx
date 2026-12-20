import {
  domeEquipment,
  domeImage,
  domeScenes,
  type DomeObserver,
} from '@aesircodeworks/eco-campus/destination'
import type { MediaSelection, Section } from './Media'

type XYZ = [number, number, number]
const ink = '#114e40',
  blue = '#206894',
  amber = '#ac670b',
  red = '#b43d26'
export function MediaDrawing({
  section,
  observer,
  selection,
  scale: s,
}: {
  section?: Section
  observer: DomeObserver
  selection: MediaSelection
  scale: number
}) {
  const state = domeScenes[selection.scene]
  const ray = observer.rays[selection.sample]
  const entry = section === 'entry'
  const x = (p: XYZ) => s * p[entry ? 1 : 0]
  const y = (p: XYZ) => s * (section ? 4.7 - p[2] : -p[1])
  const trace = (a: XYZ, b: XYZ, stroke: string, dash?: string, width = 2) => (
    <line
      x1={x(a)}
      y1={y(a)}
      x2={x(b)}
      y2={y(b)}
      stroke={stroke}
      strokeWidth={width}
      strokeDasharray={dash}
    />
  )
  const dot = (p: XYZ, color: string, r = 4) => (
    <circle cx={x(p)} cy={y(p)} r={r} stroke="white" strokeWidth="1.5" fill={color} />
  )
  const tag = (a: number, b: number, name: string, color = ink) => (
    <text
      x={a}
      y={b}
      fill={color}
      fontSize={s < 20 ? 10 : 12}
      fontWeight="650"
      textAnchor="middle"
      stroke="#f8faf8"
      strokeWidth="4"
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {name}
    </text>
  )
  const r = domeImage.shell * s,
    start = r * domeImage.spring,
    edge = Math.sqrt(r * r - start * start)
  const source = observer.speakers[0]
  if (selection.equipment)
    return (
      <g
        className="access-plan media-drawing"
        data-section="equipment"
        data-scene={selection.scene}
      >
        <circle r={9.35 * s} fill="none" stroke={amber} strokeWidth={2} />
        <circle r={9.2 * s} fill="none" stroke={blue} strokeDasharray="4 3" strokeWidth={2} />
        {domeEquipment
          .filter((p) => p.kind === 'rail')
          .map((p) => (
            <g key={p.id} transform={`rotate(${(-p.angle * 180) / Math.PI})`}>
              <line x1={5.8 * s} x2={9.25 * s} stroke={ink} strokeWidth={3} />
              <circle
                cx={6 * s}
                r={0.68 * s}
                stroke={ink}
                fill="#f3fff6"
                fillOpacity={0.5}
                strokeDasharray="4 3"
                strokeWidth={1.5}
              />
            </g>
          ))}
        {domeEquipment
          .filter((p) => p.aim || p.kind === 'return')
          .map((p) => {
            const radius = Math.hypot(...p.at.slice(0, 2))
            const radial =
              p.kind === 'speaker'
                ? 6.45
                : p.kind === 'task'
                  ? 7.5
                  : p.kind === 'return'
                    ? 8.72
                    : p.kind === 'marker'
                      ? 8.1
                      : 5.25
            const normal = p.kind === 'speaker' ? 1 : p.kind === 'task' ? -1 : 0
            const tx =
              (x(p.at) * radial) / radius - normal * Math.sin(p.angle) * Math.max(12, s * 0.68)
            const ty =
              (y(p.at) * radial) / radius - normal * Math.cos(p.angle) * Math.max(12, s * 0.68)
            return (
              <g key={p.id}>
                <line x1={x(p.at)} y1={y(p.at)} x2={tx} y2={ty} stroke={ink} strokeWidth={1.2} />
                {dot(p.at, ink, 3)}
                {tag(tx, ty + 4, p.id)}
              </g>
            )
          })}
        {tag(0, s < 20 ? 6.8 * s : s * 10 + 12, 'E07')}
        {tag(0, s < 20 ? -6.8 * s : -s * 10 - 6, 'Garden exit')}
      </g>
    )
  return (
    <g
      className="access-plan media-drawing"
      data-section={section || 'plan'}
      data-scene={selection.scene}
    >
      {section ? (
        <g transform={'translate(0 ' + 4.7 * s + ')'}>
          <path
            d={`M ${-edge} ${-start} A ${r} ${r} 0 0 1 ${edge} ${-start}`}
            fill="none"
            stroke={ink}
            strokeWidth={2}
            strokeDasharray={state.film ? '' : '4 4'}
          />
          <path
            d={`M ${-domeImage.floor * s} 0 h ${2 * domeImage.floor * s}`}
            stroke={ink}
            strokeWidth={4}
          />
          {tag(0, -r - 12, 'Shell · R 9.68 m')}
          {tag(0, 23, 'Image · R 2.19 m')}
          {tag(-8.5 * s, 23, entry ? 'E07' : 'West bank')}
          {tag(8.5 * s, 23, entry ? 'Garden exit' : 'East bank')}
          {[-1, 1].map((side) => {
            const a = side * 9.2 * s
            return (
              <g key={side}>
                <path
                  d={`M ${a} ${-3 * s} v ${-3.6 * s} h ${-side * 0.8 * s}`}
                  stroke={ink}
                  fill="none"
                />
                {tag(
                  side * 8.1 * s,
                  -6.6 * s - 8,
                  entry
                    ? side < 0
                      ? 'G1 · E07'
                      : 'G2 · Exit'
                    : side < 0
                      ? 'Return V4'
                      : 'Twin trays',
                )}
                {!entry && (
                  <>
                    <path
                      d={`M ${6 * side * s} ${-2.6 * s} v ${2.5 * s}`}
                      stroke={blue}
                      strokeWidth={1.5}
                      strokeDasharray="5 3"
                    />
                    {s > 20 && tag(6 * side * s, 44, 'Lift access', blue)}
                  </>
                )}
              </g>
            )
          })}
        </g>
      ) : (
        <>
          <circle r={9.25 * s} fill="none" stroke={ink} strokeWidth={1.4} strokeDasharray="4 3" />
          {domeEquipment
            .filter((p) => p.kind === 'floor' || p.kind === 'shell')
            .map((p) => (
              <g key={p.id}>
                {dot(p.at, ink, 3)}
                {tag(x(p.at) * 1.15, y(p.at) * 1.15, p.id)}
              </g>
            ))}
          {tag(0, s < 20 ? 8 * s : s * 10.1 + 13, 'G1 · E07')}
          {tag(0, s < 20 ? -8 * s : -s * 10.1 - 6, 'G2 · Garden exit')}
        </>
      )}
      {state.sound && source && observer.sound && (
        <>
          {trace(source.at, observer.eye, blue, '', 1.5)}
          {trace(source.at, observer.sound.reflection, blue, '4 4', 1.5)}
          {trace(observer.sound.reflection, observer.eye, blue, '4 4', 1.5)}
          {dot(source.at, blue)}
          {tag(x(source.at), y(source.at) - 10, source.id, blue)}
        </>
      )}
      {state.film && (
        <>
          {ray.beams.map((b) => (
            <g key={b.id}>
              {trace(b.from, ray.sample.at, b.hits.length ? red : amber, '6 4')}
              {dot(b.from, amber, 3)}
              {b.hits.map((h) => (
                <g key={h.part}>{dot(h.at, red)}</g>
              ))}
            </g>
          ))}
          {trace(observer.eye, ray.sample.at, ray.hits.length ? red : ink, undefined, 2.5)}
          {dot(ray.sample.at, ink, 5)}
          {ray.hits.map((h) => (
            <g key={h.part}>{dot(h.at, red, 5)}</g>
          ))}
        </>
      )}
      {dot(observer.eye, ink, 5)}
      {tag(x(observer.eye), y(observer.eye) - 11, observer.id)}
    </g>
  )
}
