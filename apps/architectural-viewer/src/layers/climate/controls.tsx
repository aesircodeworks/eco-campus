import { StudyHeader } from '@/components/Study'
import { type ReactNode } from 'react'
import { Panel, Control, type Controls, Input, NativeSelect, Readout } from '@/components/Controls'
import type { Scene } from 'three'
import {
  CloudSun,
  Sun,
  ThermometerSun,
  CloudRainWind,
  Sunset,
  Moon,
  Wind,
  Building2,
  PanelTop,
  Droplets,
  SunMedium,
  Pause,
  Play,
  ChevronUp,
  SkipForward,
  SkipBack,
  type LucideIcon,
} from 'lucide-react'
import { clock, type Season } from '@aesircodeworks/eco-campus/systems/lighting'
import { world } from '@aesircodeworks/eco-campus/three'
import { type XYZ } from '@aesircodeworks/eco-campus/core'
import {
  capacity,
  detention,
  bufferCapacity,
  tank,
  gallery,
  vault,
} from '@aesircodeworks/eco-campus/systems/water'
import { design, ventPair } from '@aesircodeworks/eco-campus/systems/energy'
import {
  defaultRun,
  moments,
  simulate,
  steps,
  type Frame,
} from '@aesircodeworks/eco-campus/systems/climate'
import { climateScene, type Lens } from './scene'
import type { navigation } from '../../navigation/navigation'
import type { energyModel } from '../energy/model'
import type { waterModel } from '../water/model'

const el = (id: string) => document.getElementById(id)!
const btn = (id: string) => el(id) as HTMLButtonElement

const one = (v: number) => v.toFixed(1)
const symbol = (Icon: LucideIcon) => <Icon />
const weatherIcons = [Sun, ThermometerSun, CloudRainWind, Sunset, Moon]
const lenses: Record<Lens, [string, LucideIcon]> = {
  building: ['Building', Building2],
  air: ['Airflow', Wind],
  facade: ['Façade', PanelTop],
  pv: ['Solar', SunMedium],
  water: ['Storage', Droplets],
}
const order = Object.keys(lenses) as Lens[]
const meter = (id: string, name: string) => (
  <div className="cwMeter">
    <div>
      {name}
      <b id={id}>
        <Readout name={id} />
      </b>
    </div>
    <i>
      <span id={`${id}Fill`}>
        <Readout name={`${id}Fill`} />
      </span>
    </i>
  </div>
)
function level(ui: Controls, id: string, value: number, max: number, unit: string) {
  ui.content(id, one(value) + ' / ' + max + ' ' + unit)
  el(id + 'Fill').style.width = (value / max) * 100 + '%'
}
function graph(ui: Controls, frames: Frame[]) {
  const max = Math.max(...frames.map((f) => Math.max(f.demand, f.h.pv)), 1)
  const path = (get: (f: Frame) => number) =>
    frames
      .map(
        (f, i) =>
          (i ? 'L' : 'M') +
          ((1000 * i) / (frames.length - 1)).toFixed(2) +
          ' ' +
          (57 - (53 * get(f)) / max).toFixed(2),
      )
      .join(' ')
  const body: ReactNode[] = []
  const n = 1000 / (frames.length - 1)
  frames.forEach((f, i) => {
    if (f.w.rate || f.h.sun.altitude < 0)
      body.push(
        <rect
          key={body.length}
          x={i * n}
          width={n + 0.1}
          y="0"
          height="60"
          fill={f.w.rate ? 'rgb(from var(--blue) r g b / 24%)' : 'rgb(from var(--ink) r g b / 6%)'}
        />,
      )
  })
  for (let j = 1; j < 8; j++)
    body.push(
      <path key={body.length} d={`M${125 * j} 0v60`} stroke="rgb(from var(--ink) r g b / 10%)" />,
    )
  const curve = path((f) => f.h.pv)
  ui.content(
    'cwChart',
    <svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
      {body}
      <path d={`${curve} L1000 59H0Z`} fill="rgb(from var(--amber) r g b / 12%)" />
      <path d={curve} stroke="var(--amber)" />
      <path d={path((f) => f.demand)} stroke="var(--green)" />
    </svg>,
  )
  ui.content(
    'cwHours',
    Array.from({ length: 9 }, (_, j) => (
      <span key={j}>
        {j === 8
          ? '24'
          : frames.length === 288 && j === 4
            ? 'D2'
            : String(((j * frames.length) / steps / 8) % 24).padStart(2, '0')}
      </span>
    )),
  )
}
export function ClimatePanel() {
  return (
    <>
      <StudyHeader prefix="cw" className="cwHeader" title="climate" reset="Reset climate">
        <CloudSun />
        Climate
        <span id="cwMini">
          <Readout name="cwMini" />
        </span>
        <ChevronUp />
      </StudyHeader>
      <Panel id="cwBody">
        <section className="cwWeather">
          <div className="cwNow">
            <div id="cwSymbol">
              <Readout name="cwSymbol" />
            </div>
            <div>
              <strong id="cwTemp">
                <Readout name="cwTemp" />
              </strong>
              <div id="cwCondition">
                <Readout name="cwCondition" />
              </div>
            </div>
            <div className="cwWeatherData">
              <span>
                <Wind />
                <b id="cwWind">
                  <Readout name="cwWind" />
                </b>
              </span>
              <span>
                <Droplets />
                <b id="cwRain">
                  <Readout name="cwRain" />
                </b>
              </span>
            </div>
          </div>
          <div className="cwMoments">
            {moments.map((m, i) => (
              <Control
                key={i}
                id={`cwMoment${i}`}
                title={`${m.title} · ${clock(m.h)}`}
                aria-label={m.title}
              >
                {symbol(weatherIcons[i])}
                {m.short}
              </Control>
            ))}
          </div>
        </section>
        <section className="cwSetup">
          <div className="cwRow">
            <strong>Dome</strong>
            <div className="cwGroup">
              <Control id="cwOpen">Vented</Control>
              <Control id="cwClosed">Closed</Control>
            </div>
          </div>
          <div className="cwRow">
            <strong>Façade</strong>
            <div className="cwGroup">
              <Control id="cwAuto">Auto</Control>
              <Control id="cwFixed">Fixed</Control>
            </div>
          </div>
          <div className="cwSelect">
            <NativeSelect id="cwSeason" aria-label="Climate season">
              <option value="equinox">Equinox</option>
              <option value="june">June solstice</option>
              <option value="december">Dec solstice</option>
            </NativeSelect>
            <NativeSelect id="cwStorm" aria-label="Storm depth per day">
              {[0, 12, 60, 100].map((n, index) => (
                <option key={index} value={n}>
                  {n ? n + ' mm storm' : 'Dry day'}
                </option>
              ))}
            </NativeSelect>
          </div>
        </section>
        <section>
          <div className="cwRow">
            <strong>Building response</strong>
            <span id="cwResponse">
              <Readout name="cwResponse" />
            </span>
          </div>
          <div className="cwData">
            <div>
              <b id="cwInside">
                <Readout name="cwInside" />
              </b>
              Indoor air
            </div>
            <div>
              <b id="cwAch">
                <Readout name="cwAch" />
              </b>
              Air changes/h
            </div>
            <div>
              <b id="cwCool">
                <Readout name="cwCool" />
              </b>
              Cooling kW
            </div>
          </div>
          <div id="cwActions">
            <Readout name="cwActions" />
          </div>
          <div id="cwActionNote">
            <Readout name="cwActionNote" />
          </div>
        </section>
        <section>
          <div className="cwRow">
            <strong>Electricity</strong>
            <span id="cwSource">
              <Readout name="cwSource" />
            </span>
          </div>
          <div className="cwData">
            <div>
              <b id="cwPV">
                <Readout name="cwPV" />
              </b>
              Solar kW
            </div>
            <div>
              <b id="cwLoad">
                <Readout name="cwLoad" />
              </b>
              Load kW
            </div>
            <div>
              <b id="cwGrid">
                <Readout name="cwGrid" />
              </b>
              Grid kW
            </div>
          </div>
          {meter('cwBattery', 'Battery')}
        </section>
        <section className="cwWater">
          <div className="cwRow">
            <strong>Rainwater</strong>
            <span id="cwIrrigation">
              <Readout name="cwIrrigation" />
            </span>
          </div>
          {meter('cwTank', 'Cistern')}
          {meter('cwVault', 'Vault')}
          <div id="cwGallery">
            <Readout name="cwGallery" />
          </div>
          <div id="cwExcess" role="status">
            <Readout name="cwExcess" />
          </div>
        </section>
        <details id="cwSummary">
          <summary>
            Compare domes ·{' '}
            <span id="cwSpan">
              <Readout name="cwSpan" />
            </span>
          </summary>
          <div id="cwCompare">
            <Readout name="cwCompare" />
          </div>
          <p>
            Each run starts with a 40% cistern, empty overflow stores and a 50% battery. The vented
            option collects exposed deck runoff. The closed option uses the D01 gutter sector.
          </p>
          <p>
            Illustrative solar time at 23.5° S. Values show each 10-minute interval and its end
            state. Fixed leaves transoms 80% open with 65% shade. Weather repeats on day two.
          </p>
        </details>
      </Panel>
    </>
  )
}
export function ClimateBar() {
  return (
    <>
      <div id="cwLenses" className="float">
        {order.map((k) => (
          <Control key={k} id={`cw-${k}`} aria-label={lenses[k][0]} title={lenses[k][0]}>
            {symbol(lenses[k][1])}
            <span>{lenses[k][0]}</span>
          </Control>
        ))}
      </div>
      <div id="cwTimeline" className="float">
        <div className="cwControl">
          <Control id="cwPlay" aria-label="Play climate" />
          <div className="cwTime">
            <strong id="cwClock">
              <Readout name="cwClock" />
            </strong>
            <small id="cwDay">
              <Readout name="cwDay" />
            </small>
          </div>
          <Control id="cwBack" aria-label="Previous hour" title="Previous hour">
            <SkipBack />
          </Control>
          <Control id="cwNext" aria-label="Next hour" title="Next hour">
            <SkipForward />
          </Control>
          <NativeSelect
            id="cwSpeed"
            aria-label="Playback speed"
            title="1× advances half a solar hour per second"
          >
            <option value="1">1×</option>
            <option value="2">2×</option>
            <option value="6">6×</option>
          </NativeSelect>
          <div className="cwKey">
            <i></i>Solar<i></i>Load<i></i>Rain
          </div>
          <div className="cwGroup">
            <Control id="cw24">24 h</Control>
            <Control id="cw48">48 h</Control>
          </div>
        </div>
        <div id="cwPlot">
          <div id="cwChart">
            <Readout name="cwChart" />
          </div>
          <div id="cwNeedle">
            <Readout name="cwNeedle" />
          </div>
          <Input id="cwSeek" aria-label="Solar time" type="range" min="0" step="1" />
        </div>
        <div id="cwHours">
          <Readout name="cwHours" />
        </div>
      </div>
    </>
  )
}
export function climateUI(
  ui: Controls,
  scene: Scene,
  energy: ReturnType<typeof energyModel>,
  water: ReturnType<typeof waterModel>,
  nav: ReturnType<typeof navigation>,
  actions: { compact: () => boolean; close: () => void; draw: () => void; relight: () => void },
) {
  const text = ui.content,
    press = ui.pressed

  const model = climateScene(scene, energy, water)
  const panel = el('climatePanel'),
    stage = el('climateStage')
  let run = defaultRun(),
    duration: 24 | 48 = 24,
    view: Lens = 'building',
    idx = 9 * steps,
    playing = false,
    progress = 0
  let record = simulate(run, duration)
  let frame = record.frames[idx]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  const probes = [tank, gallery, vault].map((_, i) => el('probe-' + i))
  function position(canvas: HTMLCanvasElement) {
    if (view !== 'water') return
    const { water: w } = frame
    const stations: [string, number, XYZ][] = [
      ['Cistern', w.tank, [tank.x, tank.y, tank.base + w.tank / 32]],
      ['Gallery', w.gallery, [gallery.x, gallery.y, -2]],
      ['Vault', w.vault, [vault.x, vault.y, vault.base + w.vault / 60]],
    ]
    const bounds: DOMRect[] = []
    stations.forEach(([label, value, at], i) => {
      const mark = probes[i]
      const p = world(...at).project(nav.camera)
      const x = (canvas.clientWidth * (1 + p.x)) / 2,
        y = (canvas.clientHeight * (1 - p.y)) / 2
      mark.style.left = x + 'px'
      mark.style.top = y + 'px'
      ui.content(mark.id, label + ' · ' + one(value) + ' m³')
      mark.hidden = false
      const r = mark.getBoundingClientRect()
      mark.hidden =
        r.left < (actions.compact() ? 6 : panel.getBoundingClientRect().right + 6) ||
        r.right > canvas.clientWidth - 8 ||
        y < (actions.compact() ? 174 : 118) ||
        r.bottom > el('cwTimeline').getBoundingClientRect().top - 25 ||
        bounds.some(
          (b) =>
            b.right > r.left && b.left < r.right && b.bottom + 20 > r.top && b.top - 20 < r.bottom,
        )
      if (!mark.hidden) bounds.push(r)
    })
  }

  function fold(on: boolean) {
    if (!on && el('cwBody').contains(document.activeElement))
      btn('cwFold').focus({ preventScroll: true })
    ui.show('cwBody', on)
    el('cwBody').scrollTop = 0
    ui.set('cwFold', { expanded: on })
    el('sidebar').scrollTop = 0
  }
  function setPlaying(value: boolean) {
    playing = value
    progress = 0
    const label = playing ? 'Pause climate' : 'Play climate'
    ui.content('cwPlay', symbol(playing ? Pause : Play))
    ui.set('cwPlay', { title: label })
    ui.set('cwPlay', { label: label })
    press('cwPlay', playing)
  }
  function focus(smooth = true) {
    if (view === 'building') nav.home(smooth)
    if (view === 'air') nav.studyView([0, 0, 14.6], 76, 11, 63, 68, smooth)
    if (view === 'facade') {
      const b = ventPair(1, 235)[0]
      nav.studyView(
        [b.x, b.y, b.z - 0.72],
        77,
        (Math.atan2(b.nx, -b.ny) * 180) / Math.PI + 24,
        12,
        17,
        smooth,
      )
    }
    if (view === 'pv') nav.studyView([0, 2, 18], 55, 150, 140, 162, smooth)
    if (view === 'water') nav.studyView([-18, 32, -1.6], 54, 210, 23, 26, smooth)
  }
  function refresh() {
    frame = record.frames[idx]
    const { t, w, settings, h, water: v, power, total } = frame
    const direction = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(w.bearing / 45) % 8]
    const period = w.period
    stage.classList.toggle('afterSunset', view !== 'water' && h.sun.altitude < 2)
    if (view !== 'water') probes.forEach((p) => (p.hidden = true))
    const day = 1 + Math.floor(t / 24)
    const temp = one(w.temperature) + '°C'
    text('cwTemp', temp)
    text('cwMini', moments[period].short + ' · ' + w.temperature.toFixed(0) + '°C')
    text('cwCondition', moments[period].title)
    if (el('cwSymbol').dataset.period !== String(period)) {
      el('cwSymbol').dataset.period = String(period)
      ui.content('cwSymbol', symbol(weatherIcons[period]))
    }
    text('cwWind', direction + ' ' + one(w.speed) + ' m/s')
    text('cwRain', Math.round(w.rate) + ' mm/h')
    text('cwClock', clock(w.h))
    text('cwDay', 'Day ' + day)
    ui.set('cwSeek', { value: idx, valueText: 'Day ' + day + ' · ' + clock(w.h) })
    el('cwNeedle').style.left = (idx / (record.frames.length - 1)) * 100 + '%'
    ui.set('cwBack', { disabled: idx === 0 })
    ui.set('cwNext', { disabled: idx === record.frames.length - 1 })
    moments.forEach((_, i) => press('cwMoment' + i, period === i))
    text('cwInside', one(h.temperature) + '°C')
    text('cwCool', one(h.cooling))
    text('cwAch', one(h.ach))
    text(
      'cwResponse',
      !run.auto
        ? 'Fixed façade'
        : w.rate
          ? 'Rain closure'
          : settings.vents > 30
            ? 'Free cooling'
            : settings.shade >= 70
              ? 'Solar control'
              : 'Low flow',
    )
    text(
      'cwActions',
      'Vents ' +
        settings.vents +
        '%  ·  Shade ' +
        settings.shade +
        '%  ·  Lights ' +
        Math.round(100 * w.lamps) +
        '%',
    )
    text(
      'cwActionNote',
      'Stack ' +
        (settings.stack ? 'open' : 'shut') +
        '  ·  ' +
        (run.closed ? 'Sheltered beds' : 'Exposed decks'),
    )
    text('cwPV', one(h.pv))
    text('cwLoad', one(frame.demand))
    text('cwGrid', one(power.grid))
    text(
      'cwSource',
      power.charge > 0.01
        ? 'Charging'
        : power.discharge > 0.01
          ? 'Discharging'
          : power.grid > 0
            ? 'Grid supply'
            : 'Surplus',
    )
    level(ui, 'cwBattery', power.state, design.storage, 'kWh')
    level(ui, 'cwTank', v.tank, capacity, 'm³')
    level(ui, 'cwVault', v.vault, bufferCapacity, 'm³')
    text(
      'cwIrrigation',
      v.hold ? 'Rain hold' : v.reuse ? 'Watering' : v.returned ? 'Refilling' : 'Standby',
    )
    text(
      'cwGallery',
      'Gallery ' +
        one(v.gallery) +
        ' / ' +
        one(detention) +
        ' m³  ·  Reused ' +
        one(total.reuse) +
        ' m³',
    )
    text(
      'cwExcess',
      total.excess > 0.001 ? one(total.excess) + ' m³ uncontained · check discharge' : '',
    )
    model.update(frame, view)
    actions.relight()
    actions.draw()
  }
  function compare() {
    const other = simulate({ ...run, closed: !run.closed }, duration)
    const pair = run.closed ? [other, record] : [record, other]
    type Result = typeof record
    const rows: [string, (r: Result) => number][] = [
      ['PV · kWh', (r) => r.total.pv],
      ['Load · kWh', (r) => r.total.load],
      ['Grid · kWh', (r) => r.total.grid],
      ['Grid share · %', (r) => (100 * r.total.grid) / r.total.load],
      ['Cooling · kWh', (r) => r.total.cooling],
      ['End charge · kWh', (r) => r.final.battery],
      ['Harvest · m³', (r) => r.total.harvest],
      ['Reuse · m³', (r) => r.total.reuse],
      ['End vault · m³', (r) => r.final.vault],
      ['Excess · m³', (r) => r.total.excess],
    ]
    text('cwSpan', duration + ' h')
    ui.content(
      'cwCompare',
      <table>
        <thead>
          <tr>
            <th>Full run</th>
            <th>Vented</th>
            <th>Closed</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([title, fn], index) => (
            <tr key={index}>
              <td>{title}</td>
              {pair.map((r, index) => (
                <td key={index}>{one(fn(r))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>,
    )
  }
  function rebuild() {
    record = simulate(run, duration)
    idx = Math.min(idx, record.frames.length - 1)
    ui.set('cwSeek', { max: record.frames.length - 1 })
    graph(ui, record.frames)
    compare()
    ui.set('cwStorm', { value: String(run.storm) })
    ui.set('cwSeason', { value: run.season })
    press('cwOpen', !run.closed)
    press('cwClosed', run.closed)
    press('cwAuto', run.auto)
    press('cwFixed', !run.auto)
    press('cw24', duration === 24)
    press('cw48', duration === 48)
    ui.set('cwMoment2', {
      title: run.storm ? 'Tropical storm · 16:20' : 'Choose a rain depth to enable storms',
    })
    ui.set('cwMoment2', { disabled: !run.storm })
    refresh()
  }
  function jump(i: number) {
    setPlaying(false)
    idx = Math.max(0, Math.min(record.frames.length - 1, i))
    refresh()
  }
  function lens(k: Lens, smooth = true) {
    view = k
    order.forEach((n) => press('cw-' + n, n === k))
    if (actions.compact()) fold(false)
    refresh()
    focus(smooth)
  }
  for (const k of order) ui.click('cw-' + k, () => lens(k))
  ui.click('cwPlay', () => {
    if (!playing && idx === record.frames.length - 1) jump(0)
    setPlaying(!playing)
  })
  ui.click('cwNext', () => jump(idx + steps))
  ui.click('cwBack', () => jump(idx - steps))
  ui.input('cwSeek', (value) => jump(Number(value)))
  moments.forEach(({ h }, j) =>
    ui.click('cwMoment' + j, () => {
      jump(Math.floor(idx / (24 * steps)) * 24 * steps + Math.round(h * steps))
      if (actions.compact()) fold(false)
    }),
  )
  for (const hours of [24, 48] as const)
    ui.click('cw' + hours, () => {
      duration = hours
      if (hours === 24) idx %= 24 * steps
      rebuild()
    })
  ui.click('cwAuto', () => {
    run.auto = true
    rebuild()
  })
  ui.click('cwFixed', () => {
    run.auto = false
    rebuild()
  })
  ui.click('cwOpen', () => {
    run.closed = false
    rebuild()
  })
  ui.click('cwClosed', () => {
    run.closed = true
    rebuild()
  })
  ui.change('cwSpeed', (value) => ui.set('cwSpeed', { value }))
  ui.change('cwStorm', (value) => {
    run.storm = +value
    rebuild()
  })
  ui.change('cwSeason', (value) => {
    run.season = value as Season
    rebuild()
  })
  el('cwSummary').ontoggle = () => {
    const d = el('cwSummary') as HTMLDetailsElement
    if (d.open) d.scrollIntoView({ block: 'nearest' })
  }
  ui.click('cwFold', () => fold(!!ui.get('cwBody').hidden))
  ui.click('cwReset', () => {
    setPlaying(false)
    run = defaultRun()
    duration = 24
    idx = 9 * steps
    ui.set('cwSpeed', { value: '1' })
    ;(el('cwSummary') as HTMLDetailsElement).open = false
    view = 'building'
    rebuild()
    lens('building')
  })
  ui.click('cwClose', actions.close)
  function show(on: boolean) {
    ui.show('climatePanel', on)
    ui.show('climateStage', on)
    model.root.visible = on
    setPlaying(false)
    if (!on) {
      probes.forEach((p) => (p.hidden = true))
      return
    }
    fold(!actions.compact())
    view = 'building'
    order.forEach((k) => press('cw-' + k, k === view))
    rebuild()
    focus(false)
  }
  return {
    show,
    focus,
    fold,
    position,
    get sky() {
      return { ...frame.w, season: run.season, inspection: view === 'water' }
    },
    get exportView() {
      return (
        view + '-day' + (1 + Math.floor(frame.t / 24)) + '-' + clock(frame.w.h).replace(':', '')
      )
    },
    tick(seconds: number) {
      if (playing) {
        progress += seconds * Number(ui.get('cwSpeed').value ?? 1) * steps * 0.5
        if (progress >= 1) {
          idx = Math.min(record.frames.length - 1, idx + Math.floor(progress))
          progress %= 1
          refresh()
          if (idx === record.frames.length - 1) setPlaying(false)
        }
      }
      if ((playing || !reduced.matches) && model.tick(seconds, frame, view)) actions.draw()
    },
  }
}
