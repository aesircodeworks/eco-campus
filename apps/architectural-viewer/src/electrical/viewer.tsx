import { StudyBoard, StudyStage, StudyButton } from '@/components/Study'
import { type ReactNode, Fragment } from 'react'
import { Panel, type Controls, Input, NativeSelect, Readout } from '@/components/Controls'
import {
  BatteryCharging,
  Box,
  Cable,
  ChartNoAxesCombined,
  Download,
  Eye,
  EyeOff,
  Lightbulb,
  Map,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { plates } from '@aesircodeworks/eco-campus/core'
import { steps } from '@aesircodeworks/eco-campus/systems/climate'
import { design } from '@aesircodeworks/eco-campus/systems/energy'
import {
  electricalDay,
  electricalCSV,
  groups,
  schedule,
  supply,
  type Study,
  type ElectricalDay,
} from '@aesircodeworks/eco-campus/systems/electrical'
import { electricalScene, tone } from './scene'

const icon = (Icon: LucideIcon) => <Icon />
const clock = (i: number) =>
  String(Math.floor(i / steps)).padStart(2, '0') + ':' + String((i % steps) * 10).padStart(2, '0')
const power = (n: number) => (n >= 1 ? n.toFixed(2) + ' kW' : Math.round(n * 1000) + ' W')
const row = (k: string, v: string) => (
  <div>
    <dt>{k}</dt>
    <dd>{v}</dd>
  </div>
)
const metrics = (a: string, x: string, b: string, y: string) => (
  <div className="sp-metrics">
    <div>
      <small>{a}</small>
      <strong>{x}</strong>
    </div>
    <div>
      <small>{b}</small>
      <strong>{y}</strong>
    </div>
  </div>
)
const button = (id: string, name: ReactNode, active?: boolean, title?: string) => (
  <StudyButton command={id} aria-pressed={active} title={title} aria-label={title}>
    {name}
  </StudyButton>
)
const slider = (id: string, label: string, v: number, max: number, txt: string) => (
  <div className="el-slider">
    <label htmlFor={id}>
      {label}
      <output>{txt}</output>
    </label>
    <Input id={id} type="range" min="0" max={max} step="1" value={v} aria-valuetext={txt} />
  </div>
)
const line = (day: ElectricalDay, index: number) => {
  const max = Math.max(1, ...day.frames.map((f) => Math.max(f.pv, f.kW)))
  const plot = (k: 'pv' | 'kW') =>
    day.frames.map((f, i) => i * 2 + ',' + (78 - (73 * f[k]) / max)).join(' ')
  return (
    <div className="el-chart">
      <div>
        <i></i>Demand <i></i>Solar <b>{max.toFixed(1)} kW</b>
      </div>
      <svg
        viewBox="0 0 286 82"
        role="img"
        aria-label="Daily load and solar generation in ten-minute intervals"
      >
        <path
          d="M0 5 H286 M0 42 H286 M0 78 H286"
          stroke="rgb(from var(--ink) r g b / 14%)"
          fill="none"
        />
        <polygon
          points={`0,78 ${plot('pv')} 286,78`}
          fill="rgb(from var(--amber) r g b / 35%)"
          opacity=".52"
        />
        <polyline points={plot('pv')} fill="none" stroke="var(--amber)" strokeWidth="1.5" />
        <polyline points={plot('kW')} fill="none" stroke="var(--green)" strokeWidth="2" />
        <path d={`M${index * 2} 1 V80`} stroke="var(--green)" strokeDasharray="3 2" />
        <circle
          cx={index * 2}
          cy={78 - (73 * day.frames[index].kW) / max}
          r="4"
          fill="var(--green)"
          stroke="var(--paper)"
        />
      </svg>
      <div>
        00<span>06</span>
        <span>12</span>
        <span>18</span>24
      </div>
    </div>
  )
}

export function ElectricalStudy({ children }: { children: ReactNode; view: string }) {
  return (
    <>
      <StudyBoard
        title="Electrical"
        icon={Zap}
        action={
          <span id="elState">
            <Readout name="elState" />
          </span>
        }
        footer={
          <>
            <span>Concept · Assumed ratings</span>
            {button(
              'export',
              <>
                <Download /> CSV
              </>,
              undefined,
              'Download equipment CSV for all floors',
            )}
          </>
        }
      >
        <div id="elSource">
          <Readout name="elSource" />
        </div>
        <div id="elRange">
          <Readout name="elRange" />
        </div>
        <div id="elReadout">
          <Readout name="elReadout" />
        </div>
      </StudyBoard>
      <StudyStage canvas={children} fit="reset" label="White model and circuit diagram">
        <div
          id="spFloors"
          className="sp-float max-[350px]:left-[45%] [&_button]:min-h-[44px] md:[&_button]:min-h-[36px]"
          role="group"
          aria-label="Select floor"
        >
          <Readout name="spFloors" />
        </div>
        <Panel id="spLegend">
          <i></i>Load<i className="caution"></i>Emergency<i className="blue"></i>Call
        </Panel>
      </StudyStage>
    </>
  )
}
export function electricalViewer(ui: Controls, canvas: HTMLCanvasElement, viewer: HTMLElement) {
  const get = (id: string) => document.getElementById(id)!
  const panel = get('spPanel'),
    stage = get('spStage'),
    hud = get('spHud')

  const scene = electricalScene(ui, canvas, stage, hud)
  let floor = 2,
    index = 16 * steps,
    selected = 'L02-ROOMS',
    item = '',
    tab = 'circuits',
    plan = false,
    visible = true
  const options: Study = { mode: 'normal', elapsedHours: 0 }
  let day = electricalDay()
  function recalculate() {
    day = electricalDay(undefined, options)
  }
  function draw(reset = false) {
    const before = document.activeElement as HTMLElement | null
    const focus = before?.dataset.do
      ? '[data-do="' + before.dataset.do + '"]'
      : before?.id
        ? '#' + before.id
        : ''
    const y = panel.scrollTop
    const emergency = tab === 'emergency',
      lost = day.mode !== 'normal'
    const frame = day.frames[index],
      p = frame.power
    const level = frame.circuits.filter(
      (c) => c.branch.floor === floor && (!emergency || c.branch.emergency),
    )
    const current =
      level.find((c) => c.branch.id === selected) ?? level.find((c) => c.branch.group === 'west')!
    const b = current.branch
    selected = b.id
    const supplyName = !lost ? 'Normal' : day.reserve > 0 ? 'Backup' : 'Depleted'
    ui.content('elState', supplyName)
    get('elState').dataset.state = supplyName
    ui.content(
      'studyTabs',
      <>
        {button(
          'circuits',
          <>
            <Cable />
            Circuits
          </>,
          tab === 'circuits',
        )}
        {button(
          'supply',
          <>
            <ChartNoAxesCombined />
            Supply
          </>,
          tab === 'supply',
        )}
        {button(
          'emergency',
          <>
            <Lightbulb />
            Emergency
          </>,
          emergency,
        )}
      </>,
    )
    const time = slider('elTime', 'Solar time', index, day.frames.length - 1, clock(index))
    const source = (
      <div className="sp-gates" role="group" aria-label="Supply condition">
        {button('normal', 'Normal', !lost)}
        {button('outage', 'Power loss', day.mode === 'outage')}
        {button('depleted', 'Depleted', day.mode === 'depleted')}
      </div>
    )
    const restore = options.isolated ? (
      <div className="el-warning">
        {options.isolated} isolated {button('restore', 'Restore')}
      </div>
    ) : (
      ''
    )
    const gap =
      frame.essentialGapKW > 1e-8 ? (
        <p className="sp-note" role="status">
          {power(frame.essentialGapKW)} of emergency demand unavailable.
        </p>
      ) : (
        ''
      )
    const detail = (
      <>
        <div className="el-branch">
          <label htmlFor="elCircuit">
            {plates[floor].id} · {emergency ? 'Emergency circuits' : 'Circuit'}
          </label>
          <NativeSelect id="elCircuit" value={selected}>
            {level.map((c, index) => (
              <option key={index} value={c.branch.id}>
                {groups[c.branch.group]} · {power(c.kW)}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="el-trace">
          <span>
            {!lost ? b.source : b.emergency && day.reserve > 0 ? 'Backup bus' : 'Supply off'}
          </span>
          <span>{b.board}</span>
          <span>{b.protection}</span>
        </div>
        <dl>
          {row('Control', b.control)}
          {row('Protection reference', b.protectionClass)}
          {row('Circuit state', current.reason)}
          {row('Connected', power(b.kW))}
        </dl>
        <div>
          <label htmlFor="elItem">Equipment · {b.items.length}</label>
          <NativeSelect id="elItem" value={item}>
            <option value="">All equipment</option>
            {b.items.map((e, index) => (
              <option key={index} value={e.id}>
                {e.id.split('-').at(-1)} · {e.name} · {e.watts} W
              </option>
            ))}
          </NativeSelect>
        </div>
        {!options.isolated ? button('trip', 'Isolate selected circuit') : ''}
      </>
    )
    // Keep the input mounted while dragging or using keyboard repeat.
    const elapsed = Math.round((options.elapsedHours ?? 0) * steps)
    ui.content('elSource', tab === 'circuits' ? '' : source)
    ui.content(
      'elRange',
      emergency
        ? day.mode === 'outage'
          ? slider('elElapsed', 'Since transfer', elapsed, 8 * steps, clock(elapsed))
          : null
        : time,
    )
    if (tab === 'supply') {
      ui.content(
        'elReadout',
        <>
          {restore}
          {gap}
          {metrics('Served', power(frame.kW), 'Unserved', power(frame.unmetKW))}
          {lost ? (
            <p className="sp-note">
              Main bus disconnected. The dedicated reserve supplies emergency circuits only. The
              passenger lift is off.
            </p>
          ) : (
            line(day, index)
          )}
          <dl>
            {row('Solar generation', power(frame.pv))}
            {row('Grid import', power(p.grid))}
            {row('Site battery out / in', power(p.discharge) + ' / ' + power(p.charge))}
            {row('Solar surplus', power(p.surplus))}
            {row('Emergency supply', power(frame.emergencyKW))}
            {lost ? '' : row('Site battery', p.state.toFixed(1) + ' / ' + design.storage + ' kWh')}
          </dl>
          <span className="sp-eyebrow">Building · P10.7 review</span>
          <dl>
            {row('Connected', power(day.connectedKW))}
            {lost ? (
              ''
            ) : (
              <>
                {row('Daily use', day.dailyKWh!.toFixed(1) + ' kWh')}
                {row('Peak at ' + clock(day.frames.indexOf(day.peak)), power(day.peak.kW))}
                {row('Plus site allowance', power(supply.siteAllowanceKW))}
                {row('Review capacity', power(day.siteReviewKW!))}
              </>
            )}
          </dl>
          <p className="sp-sub">
            The grid represents a future campus supply. The allowance is provisional. The loads use
            P03.11 storm-day controls.
          </p>
        </>,
      )
    } else if (emergency) {
      ui.content(
        'elReadout',
        <>
          {restore}
          {gap}
          {metrics(
            'Essential load',
            power(day.essentialKW),
            'Reserve left',
            day.reserve.toFixed(2) + ' kWh',
          )}
          <div className="el-energy">
            <BatteryCharging />
            <meter
              min="0"
              max={supply.emergencyKWh}
              value={day.reserve}
              aria-label="Available reserve"
            ></meter>
            {day.remainingHours.toFixed(2)} h
          </div>
          <p className="sp-sub">
            {lost
              ? 'Only the emergency bus can draw from the reserve.'
              : 'Maintained lights and call points use the main supply.'}{' '}
            Runtime assumes a constant load on a separate 2 kWh reserve. Isolation applies from
            transfer.
          </p>
          {detail}
        </>,
      )
    } else {
      ui.content(
        'elReadout',
        <>
          {restore}
          {gap}
          {metrics('Circuit load', power(current.kW), 'All floors', power(frame.kW))}
          {detail}
          <p className="sp-sub">
            Select a symbol to inspect its equipment. Lines show connections only. Device ratings
            and cable routes need review.
          </p>
        </>,
      )
    }
    ui.content('spCode', plates[floor].id + ' · ' + clock(index) + ' · ' + supplyName)
    ui.content('spName', groups[b.group])
    ui.content(
      'spCamera',
      <>
        {button(
          '3d',
          <>
            <Box />
            3D
          </>,
          !plan,
        )}
        {button(
          'plan',
          <>
            <Map />
            Plan
          </>,
          plan,
        )}
        <i></i>
        {button('layer', icon(visible ? Eye : EyeOff), visible, 'Show circuit diagram')}
      </>,
    )
    ui.content(
      'spFloors',
      plates.map((p, i) => <Fragment key={i}>{button('floor-' + i, p.id, floor === i)}</Fragment>),
    )
    ui.show('spLegend', visible)
    get('spName').style.color = tone(current)
    scene.show({
      floor,
      frame,
      branch: selected,
      item,
      visible,
      emergency,
      plant: tab === 'supply' && !lost,
    })
    if (focus) viewer.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true })
    panel.scrollTop = reset ? 0 : y
    if (reset) viewer.querySelector('.sp-board')!.scrollTop = 0
  }
  function changeCircuit(id: string) {
    selected = id
    item = ''
  }
  ui.change('elCircuit', (value) => {
    changeCircuit(value)
    draw()
  })
  ui.change('elItem', (value) => {
    item = value
    draw()
  })
  ui.input('elTime', (value) => {
    index = Number(value)
    draw()
  })
  ui.input('elElapsed', (value) => {
    options.elapsedHours = Number(value) / steps
    recalculate()
    draw()
  })
  ui.actions.run = (action, marker) => {
    if (marker) {
      const id = action
      const circuit = schedule.find((b) => b.items.some((e) => e.id === id))!
      if (tab === 'supply') tab = 'circuits'
      selected = circuit.id
      item = id
    } else if (['circuits', 'emergency', 'supply'].includes(action)) {
      tab = action
      item = ''
      if (tab === 'emergency') changeCircuit(plates[floor].id + '-WEST')
      draw(true)
      return
    } else if (action.startsWith('floor-')) {
      floor = Number(action.slice(6))
      const group = schedule.find((b) => b.id === selected)!.group
      changeCircuit(
        schedule.find((b) => b.floor === floor && b.group === group)?.id ??
          plates[floor].id + '-WEST',
      )
    } else if (action === 'outage' || action === 'normal' || action === 'depleted') {
      options.mode = action
      options.elapsedHours = 0
      recalculate()
    } else if (action === 'trip' || action === 'restore') {
      options.isolated = action === 'trip' ? selected : undefined
      recalculate()
    } else if (action === '3d' || action === 'plan') {
      plan = action === 'plan'
      scene.orient(plan)
    } else if (action === 'layer') visible = !visible
    else if (action === 'plus' || action === 'minus')
      return scene.zoom(action === 'plus' ? 1.2 : 1 / 1.2)
    else if (action === 'reset') return scene.center([-6, 0])
    else if (action === 'export') {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([electricalCSV(day, index)], { type: 'text/csv;charset=utf-8' }),
      )
      a.download = 'EC-P03.13-Electrical.csv'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 15000)
      return
    } else return
    draw()
  }
  draw()
  ui.show('loading', false)
  return scene.dispose
}
