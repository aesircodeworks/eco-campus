import { StudyMarker } from '@/components/Study'
import { type ReactNode, Fragment } from 'react'
import { type Controls } from '@/components/Controls'
import { plates, type XYZ } from '@aesircodeworks/eco-campus/core'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { westLink, descent } from '@aesircodeworks/eco-campus/safety'
import { boards, supply, type Snapshot } from '@aesircodeworks/eco-campus/systems/electrical'
import { studyCamera, studyModel, type Projection } from '../rendering/study'

type Circuit = Snapshot['circuits'][number]
type Drawing = {
  floor: number
  frame: Snapshot
  branch: string
  item: string
  visible: boolean
  emergency: boolean
  plant: boolean
}
export const tone = (c: Circuit) =>
  c.reason === 'Idle'
    ? 'var(--ink)'
    : c.reason !== 'On'
      ? 'var(--amber)'
      : c.branch.group === 'calls'
        ? 'var(--blue)'
        : c.branch.emergency
          ? 'var(--amber)'
          : 'var(--green)'

// The lines show connectivity. Heights at the symbols follow the equipment register.
// A schematic ring keeps the atrium void legible without suggesting cable lengths.
function overlay(
  { project, w, h, placeLabel }: Projection,
  { frame, floor, branch, emergency, item, plant }: Drawing,
) {
  const board = boards[floor]
  const level = frame.circuits.filter((c) => c.branch.floor === floor)
  const selected = level.find((c) => c.branch.id === branch)!
  const anchor = selected.branch.emergency ? board.emergencyAt : board.at
  const at = (a: number): XYZ => [11.8 * Math.cos(a), 11.8 * Math.sin(a), plates[floor].z + 2.75]
  const angle = ([x, y]: XYZ) => Math.atan2(y, x)
  const path = (points: XYZ[]) =>
    points
      .map((p) =>
        project(p)
          .map((v) => v.toFixed(1))
          .join(','),
      )
      .join(' ')
  const ink = tone(selected)
  const nodes = selected.branch.items
  const origin = angle(anchor)
  const delta = (p: XYZ) => Math.atan2(Math.sin(angle(p) - origin), Math.cos(angle(p) - origin))
  const lo = Math.min(0, ...nodes.map((e) => delta(e.at))),
    hi = Math.max(0, ...nodes.map((e) => delta(e.at)))
  const bus = Array.from({ length: 85 }, (_, i) => at(origin + lo + ((hi - lo) * i) / 84))
  const traces = [bus, [anchor, at(origin)], ...nodes.map((e) => [at(angle(e.at)), e.at])]
  if (selected.branch.group === 'west' && floor) {
    const bridge = westLink(floor).line.map(([x, y]): XYZ => [x, y, plates[floor].z + 2.4])
    const landing = descent(floor)
      .slice(0, 5)
      .map(([x, y, z]): XYZ => [x, y, z + 1.2])
    traces.splice(2, nodes.length, [
      at(angle(bridge[0])),
      ...bridge,
      nodes[2].at,
      ...landing,
      nodes[3].at,
    ])
  }
  const svg: ReactNode[] = []
  for (const [stroke, sw] of [
    ['var(--paper)', 4],
    [ink, 2],
  ]) {
    svg.push(
      <g
        key={svg.length}
        stroke={String(stroke)}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={sw}
        fill="none"
        strokeDasharray={selected.reason === 'On' ? undefined : '5 5'}
      >
        {traces.map((line, i) => (
          <polyline key={i} points={path(line)} />
        ))}
      </g>,
    )
  }
  if (plant) {
    const base = selected.branch.emergency ? boards[0].emergencyAt : boards[0].at
    const feeder = path([supply.plant, [-15, 30, 0], base, anchor])
    svg.push(
      <Fragment key={svg.length}>
        <polyline points={feeder} stroke="var(--paper)" strokeWidth="5" fill="none" />
        <polyline
          points={feeder}
          stroke="var(--blue)"
          strokeDasharray="7 4"
          strokeWidth="2.5"
          fill="none"
        />
      </Fragment>,
    )
  }
  const pins = [...level.filter((c) => c !== selected && c.branch.emergency), selected]
  for (const c of pins) {
    const color = tone(c)
    for (const point of c.branch.items) {
      const [x, y] = project(point.at)
      const r = point.id === item ? 7 : c.branch.emergency ? 5.5 : 3.9
      if (c.reason === 'On' && c.branch.emergency)
        svg.push(<circle key={svg.length} cx={x} cy={y} r="13" fill={color} opacity=".16" />)
      svg.push(
        <StudyMarker key={svg.length} command={point.id} data-item={point.id}>
          <title>
            {point.name} · {point.watts} W · {c.reason}
          </title>
          <circle cx={x} cy={y} r={r} fill={color} stroke="var(--paper)" strokeWidth="1.7" />
          {c.reason === 'On' ? (
            ''
          ) : (
            <path d={`M${x - 2},${y}h4`} stroke="var(--paper)" strokeWidth="1.6" />
          )}
        </StudyMarker>,
      )
    }
  }
  const label = (p: XYZ, name: string, dy: number, color: string) => {
    const [x, y] = project(p)
    if (x < 0 || x > w || y < 0 || y > h) return
    const width = name.length * 6.8 + 20
    const [u, v] = placeLabel(x, y + dy, width)
    svg.push(
      <Fragment key={svg.length}>
        <path d={`M${x},${y}L${u},${v}`} stroke={color} strokeWidth="1.5" />
        <rect
          x={u - width / 2}
          y={v - 12}
          width={width}
          height="24"
          rx="7"
          fill={color}
          stroke="var(--paper)"
        />
        <text x={u} y={v + 4} fill="var(--paper)" textAnchor="middle">
          {name}
        </text>
      </Fragment>,
    )
  }
  const [bx, by] = project(anchor)
  svg.push(
    <rect
      key={svg.length}
      x={bx - 6}
      y={by - 6}
      width="12"
      height="12"
      rx="2.5"
      stroke="var(--paper)"
      strokeWidth="2"
      fill={ink}
    />,
  )
  label(anchor, selected.branch.board, selected.branch.emergency ? 42 : -43, ink)
  if (plant) label(supply.plant, 'SITE SUPPLY', 40, 'var(--blue)')
  const picked = nodes.find((e) => e.id === item)
  if (picked) label(picked.at, picked.name + ' · ' + picked.watts + ' W', -38, ink)
  else if (emergency && w > 510) {
    for (const c of pins.filter((c) => ['east', 'west'].includes(c.branch.group))) {
      const point = c.branch.items.find((e) => e.name === 'West landing') ?? c.branch.items[0]
      label(point.at, c.branch.group.toUpperCase() + ' · ' + c.reason.toUpperCase(), -38, tone(c))
    }
  }
  return svg
}
export function electricalScene(
  ui: Controls,
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  hud: HTMLElement,
) {
  const { model, light, studioFloor, tower } = studyModel(canvas)
  let active: Drawing
  const rig = studyCamera(
    canvas,
    stage,
    hud,
    { light, model },
    (view) => {
      const { floor } = active
      if (
        model.sync(
          view.plan ? 'plan' : 'orbit',
          { ...normalLayers, people: false, facade: false },
          0,
          floor,
          view.heading,
        )
      )
        light.relight()
      studioFloor.position.z = -0.83
      tower.forEach((g, i) => {
        g.visible = i <= floor
        const run = g.getObjectByName('Return stair')
        if (run) run.visible = i < floor
        const span = g.getObjectByName('Bridge span')
        if (span) span.visible = i === floor
      })
      light.draw(view.camera, false)
      ui.show('spHud', active.visible)
      if (active.visible) ui.content('spHud', overlay(view, active))
    },
    85,
    72,
  )
  return {
    ...rig,
    show(v: Drawing) {
      if (!active || active.floor !== v.floor) light.relight()
      const first = !active
      active = v
      rig.show(v.floor, first ? [-6, 0] : undefined)
    },
  }
}
