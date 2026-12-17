import { StudyBoard, StudyStage, StudyButton } from '@/components/Study'
import { type ReactNode, Fragment } from 'react'
import { Panel, type Controls, Input, NativeSelect, Readout } from '@/components/Controls'
import {
  Box,
  CloudRain,
  Download,
  Eye,
  EyeOff,
  Map,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  type LucideIcon,
} from 'lucide-react'
import { capacity, detention, bufferCapacity } from '@aesircodeworks/eco-campus/systems/water'
import { steps } from '@aesircodeworks/eco-campus/systems/climate'
import {
  stormRun,
  stormCSV,
  scenarios,
  defaults,
  faults,
  station,
  reference,
  normals,
  localCapacity,
  remoteCapacity,
  dirtyCapacity,
  receiver,
  type StormOptions,
  type StormRun,
} from '@aesircodeworks/eco-campus/systems/stormwater'
import { stormScene, type View } from './scene'

const glyph = (Icon: LucideIcon) => <Icon />
const choice = (list: Record<string, string>) =>
  Object.entries(list).map(([id, text], index) => (
    <option key={index} value={id}>
      {text}
    </option>
  ))
const btn = (id: string, label: ReactNode, title?: string) => (
  <StudyButton id={id} command={id} title={title} aria-label={title}>
    {label}
  </StudyButton>
)
const row = (name: string, value: string) => (
  <div>
    <dt>{name}</dt>
    <dd>{value}</dd>
  </div>
)
const vol = (v: number) => v.toFixed(2) + ' m³'
const pair = (k: string, x: string, j: string, y: string) => (
  <div className="sp-metrics">
    <div>
      <small>{k}</small>
      <strong>{x}</strong>
    </div>
    <div>
      <small>{j}</small>
      <strong>{y}</strong>
    </div>
  </div>
)
const slider = (key: string, name: string) => (
  <Panel className="sw-range" id={key + 'Range'}>
    <label htmlFor={key}>
      {name}
      <output>
        <Readout name={key + 'Value'} />
      </output>
    </label>
    <Input id={key} type="range" min="0" max="100" step="5" />
  </Panel>
)
const bar = (label: string, n: number, max: number) => (
  <div className="sw-bar">
    <div>
      {label}
      <span>
        {n.toFixed(1)} / {Number(max.toFixed(1))} m³
      </span>
    </div>
    <meter min="0" max={max} value={n} aria-label={label}></meter>
  </div>
)
const tabs = { weather: 'Weather', plant: 'Drainage', route: 'Overflow' }
const clock = (step: number) =>
  'Day ' +
  (step > 24 * steps ? 2 : 1) +
  ' · ' +
  String(Math.floor((step > 24 * steps ? step - 24 * steps : step) / steps)).padStart(2, '0') +
  ':' +
  String((step % steps) * 10).padStart(2, '0')
const degrees = (d: number) => Math.round(d) + '°'
function chart(run: StormRun) {
  const peak = Math.max(1, run.peak.weather.rate)
  const blocks = run.frames.map((f) => {
    const height = (40 * f.weather.rate) / peak
    return height > 0 ? (
      <rect x={f.i * 3} y={46 - height} width="3.1" height={height} fill="#63a2bf" />
    ) : (
      ''
    )
  })
  const lines = run.frames
    .map((f) => [3 * f.i + 1.5, 46 - (40 * f.local) / localCapacity].join(','))
    .join(' ')
  const spill = run.frames
    .filter((f) => f.water.excess + f.dirtyExcess > 0)
    .map((f, index) => <rect key={index} x={f.i * 3} y="1" width="3.1" height="5" fill="#bb5b13" />)
  return (
    <svg viewBox="0 0 864 48" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 6 H864 M0 26 H864 M0 46 H864 M432 0 V46" stroke="#d7e3de" />
      {blocks}
      <polyline
        points={lines}
        fill="none"
        stroke="#22634e"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      {spill}
    </svg>
  )
}
export function StormwaterStudy({ children }: { children: ReactNode; view: string }) {
  return (
    <>
      <StudyBoard
        title="Stormwater"
        icon={CloudRain}
        action={btn('reset', <RotateCcw />, 'Reset study')}
        tabs={Object.entries(tabs).map(([id, label]) => (
          <Fragment key={id}>{btn(id, label)}</Fragment>
        ))}
        footer={
          <>
            <span>Study · No discharge assumed</span>
            {btn(
              'csv',
              <>
                <Download /> CSV
              </>,
              'Export the full 48-hour water balance',
            )}
          </>
        }
      >
        <div>
          <label htmlFor="swEvent">48-hour scenario</label>
          <NativeSelect id="swEvent">{choice(scenarios)}</NativeSelect>
        </div>
        <div className="sp-gates" role="group" aria-label="D01 rain exposure">
          {btn('vented', 'Vented dome')}
          {btn('closed', 'Closed dome')}
        </div>
        <div className="sw-links">
          {btn('baseline', 'P03.11 stress test')}
          {btn('peak', 'Peak rain')}
          {btn('spill', 'First spill')}
        </div>
        <div id="swSummary">
          <Readout name="swSummary" />
        </div>
        <Panel id="swFaultBox">
          <label htmlFor="swFault">Pump availability</label>
          <NativeSelect id="swFault">{choice(faults)}</NativeSelect>
        </Panel>
        <Panel id="swFill">
          {slider('swTank', 'Initial cistern')}
          {slider('swReserve', 'Initial gallery & vault')}
        </Panel>
        <Panel id="swTrial">
          <label className="sw-toggle">
            <Input type="checkbox" id="swTransfer" />
            Trial transfer to W2
          </label>
          {slider('swRemote', 'Initial W2 storage')}
        </Panel>
        <div id="swDetails">
          <Readout name="swDetails" />
        </div>
        <div id="swNotes">
          <Readout name="swNotes" />
        </div>
      </StudyBoard>
      <div id="swVisual">
        <StudyStage
          canvas={children}
          camera={
            <>
              {btn(
                'orbit',
                <>
                  <Box />
                  3D
                </>,
              )}
              {btn(
                'plan',
                <>
                  <Map />
                  Plan
                </>,
              )}
              <i></i>
              {btn('layer', <Eye />, 'Show labels and flow paths')}
            </>
          }
        />
        <section className="sw-timeline" aria-label="Storm playback">
          <div className="sw-transport max-md:[&_button]:min-h-[44px] max-md:[&_button]:min-w-[44px]">
            {btn('start', <SkipBack />, 'First interval')}
            {btn('play', <Play />, 'Play storm')}
            {btn('end', <SkipForward />, 'Last interval')}
            <output htmlFor="swTime" id="swClock">
              <Readout name="swClock" />
            </output>
            <div id="swKey">
              <i></i>Rain<i></i>Local storage<i></i>Spill
            </div>
          </div>
          <div className="sw-scrub">
            <div id="swChart">
              <Readout name="swChart" />
            </div>
            <span id="swCursor"></span>
            <Input
              type="range"
              id="swTime"
              aria-label="Time in ten-minute steps"
              min="0"
              max="287"
              step="1"
            />
          </div>
          <div className="sw-axis">
            <span>0 h</span>
            <span>12 h</span>
            <span>24 h</span>
            <span>36 h</span>
            <span>48 h</span>
          </div>
        </section>
      </div>
    </>
  )
}
export function stormViewer(ui: Controls, canvas: HTMLCanvasElement, viewer: HTMLElement) {
  const get = (id: string) => document.getElementById(id)!

  const press = ui.pressed
  const stage = get('spStage')

  const scene = stormScene(ui, canvas, stage, get('spHud'))
  let tab: View = 'weather',
    plan = false,
    visible = true,
    playing = 0
  let run = stormRun({ event: 'april' }),
    index = run.peak.i
  function render(refit = false) {
    const f = run.frames[index],
      w = f.water,
      a = f.weather,
      o = run.options
    const weather = tab === 'weather',
      plant = tab === 'plant'
    ui.content(
      'spCode',
      weather
        ? a.date
          ? 'A101 · ' +
            new Date(
              Date.parse(a.date + 'T00:00:00Z') + Math.floor(f.t / 24) * 86400000,
            ).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
          : 'P03.11 · Synthetic'
        : plant
          ? 'B01 · Section'
          : 'MP-X02 · Trial',
    )
    ui.content(
      'spName',
      weather
        ? o.closed
          ? 'D01 collector'
          : 'Exposed terraces'
        : plant
          ? 'Storage plant'
          : 'B01 to W2',
    )
    ui.set('swTime', { value: index, valueText: clock(index + 1) })
    get('swCursor').style.left = ((index + 0.5) / run.frames.length) * 100 + '%'
    ui.content('swClock', clock(index + 1))
    ui.content(
      'swSummary',
      weather
        ? pair(
            'Rain over 48 h',
            run.totals.rain.toFixed(1) + ' mm',
            'Current rate',
            a.rate.toFixed(1) + ' mm/h',
          )
        : pair('Local storage', vol(f.local), 'Spill over 48 h', vol(run.last.uncontained)),
    )
    if (weather) {
      ui.content(
        'swDetails',
        <dl>
          {row('Air temperature', a.temperature.toFixed(1) + ' °C')}
          {row('Relative humidity', a.humidity === null ? 'Unavailable' : a.humidity + '%')}
          {row('Wind from', degrees(a.bearing) + ' · ' + a.speed.toFixed(1) + ' m/s')}
          {row(
            'Sun altitude / bearing',
            a.sun ? degrees(a.sun.altitude) + ' / ' + degrees(a.sun.azimuth) : 'Synthetic',
          )}
          {row('Catchment', w.area.toFixed(1) + ' m²')}
          {row('Runoff to date', vol(f.total.harvest + f.total.diverted))}
        </dl>,
      )
    } else if (plant) {
      ui.content(
        'swDetails',
        <>
          <div className="sw-stores">
            {bar('Cistern', w.tank, capacity)}
            {bar('Gallery', w.gallery, detention)}
            {bar('Vault', w.vault, bufferCapacity)}
            {bar('First flush', f.dirty, dirtyCapacity)}
          </div>
          <dl>
            {row('Rain on collectors', vol(f.total.gross))}
            {row('Runoff losses', vol(f.total.loss))}
            {row('After first flush', vol(f.total.harvest))}
            {row('Returned to cistern', vol(f.total.returned))}
            {row('Irrigation delivered', vol(f.total.reuse))}
            {row('Demand missed', vol(f.total.unmet))}
            {row('Spill to date', vol(f.uncontained))}
          </dl>
        </>,
      )
    } else {
      ui.content(
        'swDetails',
        <>
          {o.transfer ? bar('W2 trial store', f.remote, remoteCapacity) : ''}
          <dl>
            {row('Pumped to date', vol(f.total.sent))}
            {row('Local excess', vol(f.total.excess))}
            {row('First-flush excess', vol(f.total.dirtyExcess))}
            {row(
              'First spill interval',
              run.firstSpill ? clock(run.firstSpill.i) + ' start' : 'None',
            )}
            {row('48 h balance error', vol(Math.abs(run.last.error)))}
          </dl>
        </>,
      )
    }
    scene.show({ view: tab, frame: f, run, visible }, refit)
  }
  function controls() {
    const o = run.options,
      weather = tab === 'weather'
    for (const [id, on] of Object.entries({
      weather,
      plant: tab === 'plant',
      route: tab === 'route',
      vented: !o.closed,
      closed: o.closed,
      orbit: !plan,
      plan,
      layer: visible,
    }))
      press(id, on)
    ui.set('swEvent', { value: o.event })
    ui.set('swFault', { value: o.fault })
    ui.set('swFaultBox', { hidden: weather })
    ui.set('swFill', { hidden: tab !== 'plant' })
    ui.set('swTrial', { hidden: tab !== 'route' })
    ui.set('swTransfer', { checked: o.transfer })
    ui.show('swRemoteRange', o.transfer)
    for (const [id, n] of [
      ['swTank', o.fill],
      ['swReserve', o.reserve],
      ['swRemote', o.receiverFill],
    ] as const) {
      ui.set(id, { value: n })
      ui.content(id + 'Value', n + '%')
    }
    ui.set('spill', { disabled: !run.firstSpill })
    ui.set('peak', { disabled: !run.peak.weather.rate })
    ui.content('swChart', chart(run))
    const m = o.event === 'august' ? 7 : o.event === 'april' ? 3 : 4
    const exposure = o.closed
      ? 'The closed shell shelters decks and blocks low and high openings. Only one 12° sector feeds the plant.'
      : 'Rain reaches the exposed decks. Low inlets and high vents are assumed open.'
    ui.content(
      'swNotes',
      weather ? (
        <>
          <div className="sw-place">
            <span className="sp-eyebrow">Amazon · Fictional site</span>
            <strong>
              {Math.abs(reference.latitude_deg).toFixed(2)}° S · {Math.abs(reference.longitude_deg)}
              ° W
            </strong>
            <p>
              {reference.nominal_elevation_m} m nominal · +Y true north
              <br />
              Manaus · UTC−04
            </p>
          </div>
          <p className="sp-sub">
            {exposure}{' '}
            {run.peak.weather.date
              ? 'Gold marks the sun above the horizon. Blue marks wind origin.'
              : ''}
          </p>
          <p className="sp-sub">
            {run.peak.weather.date ? (
              <>
                <a href={station.source} target="_blank" rel="noreferrer">
                  INMET A101 · Regional record ↗
                </a>
                <br />
                {station.credit}
                <br />
                1991–2020 monthly normal · {normals.rain_mm[m]} mm. Rain is spread evenly within
                each recorded hour.
              </>
            ) : (
              'Illustrative storms use P03.11 solar time and its 23.5° S sky. No station humidity is assumed.'
            )}
          </p>
        </>
      ) : tab === 'plant' ? (
        <p className="sp-sub">
          First flush is held separately. Irrigation and return pumps use the normal bus.{' '}
          {o.transfer ? 'The W2 trial is enabled.' : 'W2 is disconnected.'}
        </p>
      ) : (
        <>
          <div className="sp-note">
            <div>
              <strong>Provisional route</strong>
              {receiver.rate} m³/h during dry intervals into a separate {remoteCapacity} m³ trial
              store. Survey, power, treatment and downstream capacity remain open. No forest
              discharge.
            </div>
          </div>
          <p className="sp-sub">
            The dashed box marks the trial footprint. Blue shows the fraction full.
          </p>
          <p className="sp-sub">
            Initial B01 storage · {vol(run.initialLocal)}. Change the starting levels in Drainage.
          </p>
        </>
      ),
    )
  }
  function stop() {
    clearInterval(playing)
    playing = 0
    ui.content('play', <Play />)
    ui.set('play', { label: 'Play storm', title: 'Play storm' })
  }
  function change(options: Partial<StormOptions>, jump = false) {
    stop()
    run = stormRun({ ...run.options, ...options })
    if (jump) index = run.peak.weather.rate ? run.peak.i : 12 * steps
    controls()
    render()
  }
  function switchTab(v: View) {
    tab = v
    get('spPanel').scrollTop = 0
    viewer.querySelector('.sp-board')!.scrollTop = 0
    controls()
    render()
  }
  ui.input('swTime', (value) => {
    stop()
    index = Number(value)
    render()
  })
  ui.input('swTank', (value) => change({ fill: Number(value) }))
  ui.input('swReserve', (value) => change({ reserve: Number(value) }))
  ui.input('swRemote', (value) => change({ receiverFill: Number(value) }))
  ui.change('swEvent', (value) => change({ event: value as StormOptions['event'] }, true))
  ui.change('swFault', (value) => change({ fault: value as StormOptions['fault'] }))
  ui.change('swTransfer', (_, checked) => change({ transfer: checked }))
  ui.actions.run = (id) => {
    if (id === 'weather' || id === 'plant' || id === 'route') return switchTab(id)
    if (id === 'vented' || id === 'closed') return change({ closed: id === 'closed' })
    if (id === 'plus' || id === 'minus') return scene.zoom(id === 'plus' ? 1.25 : 0.8)
    if (id === 'fit') return render(true)
    if (id === 'layer') {
      visible = !visible
      ui.content('layer', glyph(visible ? Eye : EyeOff))
      press(id, visible)
      render()
      return
    }
    if (id === 'plan' || id === 'orbit') {
      plan = id === 'plan'
      scene.orient(plan)
      press('plan', plan)
      press('orbit', !plan)
      return
    }
    if (id === 'csv') {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([stormCSV(run)], { type: 'text/csv;charset=utf-8' }))
      link.download =
        'EC-P03.14-Stormwater-' + run.options.event + (run.options.transfer ? '-W2' : '') + '.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 15000)
      return
    }
    if (id === 'play' && !playing) {
      if (index === run.frames.length - 1) {
        index = 0
        render()
      }
      ui.content('play', <Pause />)
      ui.set('play', { label: 'Pause storm', title: 'Pause storm' })
      playing = window.setInterval(() => {
        index++
        if (index >= run.frames.length - 1) stop()
        render()
      }, 140)
      return
    }
    stop()
    if (id === 'reset' || id === 'baseline') {
      run = stormRun(id === 'baseline' ? defaults : { event: 'april' })
      index = id === 'baseline' ? run.frames.length - 1 : run.peak.i
      visible = true
      plan = false
      scene.orient(false)
      ui.content('layer', <Eye />)
      switchTab(id === 'baseline' ? 'plant' : 'weather')
      render(true)
      return
    }
    if (id === 'peak') index = run.peak.i
    if (id === 'spill' && run.firstSpill) index = run.firstSpill.i
    if (id === 'start') index = 0
    if (id === 'end') index = run.frames.length - 1
    render()
  }
  controls()
  render()
  ui.show('loading', false)
  return () => {
    stop()
    scene.dispose()
  }
}
