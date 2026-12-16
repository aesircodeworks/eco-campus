import type { Scene } from 'three'
import {
  createElement,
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
  RotateCcw,
  ChevronUp,
  X,
  SkipForward,
  SkipBack,
  type IconNode,
} from 'lucide'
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
import '../../styles/climate.css'

const el = (id: string) => document.getElementById(id)!
const btn = (id: string) => el(id) as HTMLButtonElement
const select = (id: string) => el(id) as HTMLSelectElement
const text = (id: string, value: string) => {
  if (el(id).textContent !== value) el(id).textContent = value
}
const press = (id: string, on: boolean) => el(id).setAttribute('aria-pressed', String(on))
const one = (v: number) => v.toFixed(1)
const symbol = (name: IconNode) => createElement(name).outerHTML
const weatherIcons = [Sun, ThermometerSun, CloudRainWind, Sunset, Moon]
const lenses: Record<Lens, [string, IconNode]> = {
  building: ['Building', Building2],
  air: ['Airflow', Wind],
  facade: ['Façade', PanelTop],
  pv: ['Solar', SunMedium],
  water: ['Storage', Droplets],
}
const order = Object.keys(lenses) as Lens[]
const meter = (id: string, name: string) =>
  `<div class="cwMeter"><div>${name}<b id="${id}"></b></div><i><span id="${id}Fill"></span></i></div>`
function level(id: string, value: number, max: number, unit: string) {
  text(id, one(value) + ' / ' + max + ' ' + unit)
  el(id + 'Fill').style.width = (value / max) * 100 + '%'
}
function graph(frames: Frame[]) {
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
  let body = ''
  const n = 1000 / (frames.length - 1)
  frames.forEach((f, i) => {
    if (f.w.rate || f.h.sun.altitude < 0)
      body += `<rect x="${i * n}" width="${n + 0.1}" y="0" height="60" fill="${f.w.rate ? 'rgb(from var(--blue) r g b / 24%)' : 'rgb(from var(--ink) r g b / 6%)'}"/>`
  })
  for (let j = 1; j < 8; j++)
    body += `<path d="M${125 * j} 0v60" stroke="rgb(from var(--ink) r g b / 10%)"/>`
  const curve = path((f) => f.h.pv)
  el('cwChart').innerHTML =
    `<svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">${body}<path d="${curve} L1000 59H0Z" fill="rgb(from var(--amber) r g b / 12%)"/><path d="${curve}" stroke="var(--amber)"/><path d="${path((f) => f.demand)}" stroke="var(--green)"/></svg>`
  el('cwHours').innerHTML = Array.from(
    { length: 9 },
    (_, j) =>
      '<span>' +
      (j === 8
        ? '24'
        : frames.length === 288 && j === 4
          ? 'D2'
          : String(((j * frames.length) / steps / 8) % 24).padStart(2, '0')) +
      '</span>',
  ).join('')
}
export function climateUI(
  scene: Scene,
  energy: ReturnType<typeof energyModel>,
  water: ReturnType<typeof waterModel>,
  nav: ReturnType<typeof navigation>,
  actions: { compact: () => boolean; close: () => void; draw: () => void; relight: () => void },
) {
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
  panel.innerHTML = `<div class="cwHeader"><button id="cwFold" aria-controls="cwBody">${symbol(CloudSun)}Climate<span id="cwMini"></span>${symbol(ChevronUp)}</button><button id="cwReset" title="Reset study" aria-label="Reset climate">${symbol(RotateCcw)}</button><button id="cwClose" title="Close" aria-label="Close climate">${symbol(X)}</button></div>
 <div id="cwBody">
 <section class="cwWeather">
 <div class="cwNow"><div id="cwSymbol"></div><div><strong id="cwTemp"></strong><div id="cwCondition"></div></div><div class="cwWeatherData"><span>${symbol(Wind)}<b id="cwWind"></b></span><span>${symbol(Droplets)}<b id="cwRain"></b></span></div></div>
 <div class="cwMoments">${moments.map((m, i) => `<button id="cwMoment${i}" title="${m.title} · ${clock(m.h)}" aria-label="${m.title}">${symbol(weatherIcons[i])}${m.short}</button>`).join('')}</div>
 </section>
 <section class="cwSetup">
 <div class="cwRow"><strong>Dome</strong><div class="cwGroup"><button id="cwOpen">Vented</button><button id="cwClosed">Closed</button></div></div>
 <div class="cwRow"><strong>Façade</strong><div class="cwGroup"><button id="cwAuto">Auto</button><button id="cwFixed">Fixed</button></div></div>
 <div class="cwSelect"><select id="cwSeason" aria-label="Climate season"><option value="equinox">Equinox</option><option value="june">June solstice</option><option value="december">Dec solstice</option></select>
 <select id="cwStorm" aria-label="Storm depth per day">${[0, 12, 60, 100].map((n) => `<option value="${n}">${n ? n + ' mm storm' : 'Dry day'}</option>`).join('')}</select></div>
 </section>
 <section>
 <div class="cwRow"><strong>Building response</strong><span id="cwResponse"></span></div>
 <div class="cwData"><div><b id="cwInside"></b>Indoor air</div><div><b id="cwAch"></b>Air changes/h</div><div><b id="cwCool"></b>Cooling kW</div></div>
 <div id="cwActions"></div><div id="cwActionNote"></div>
 </section>
 <section>
 <div class="cwRow"><strong>Electricity</strong><span id="cwSource"></span></div>
 <div class="cwData"><div><b id="cwPV"></b>Solar kW</div><div><b id="cwLoad"></b>Load kW</div><div><b id="cwGrid"></b>Grid kW</div></div>
 ${meter('cwBattery', 'Battery')}
 </section>
 <section class="cwWater"><div class="cwRow"><strong>Rainwater</strong><span id="cwIrrigation"></span></div>
 ${meter('cwTank', 'Cistern')}${meter('cwVault', 'Vault')}
 <div id="cwGallery"></div><div id="cwExcess" role="status"></div></section>
 <details id="cwSummary"><summary>Compare domes · <span id="cwSpan"></span></summary><div id="cwCompare"></div>
 <p>Each run starts with a 40% cistern, empty overflow stores and a 50% battery. The vented option collects exposed deck runoff. The closed option uses the D01 gutter sector.</p><p>Illustrative solar time at 23.5° S. Values show each 10-minute interval and its end state. Fixed leaves transoms 80% open with 65% shade. Weather repeats on day two.</p></details>
 </div>`
  stage.innerHTML = `<div id="cwLenses" class="float">${order.map((k) => `<button id="cw-${k}" aria-label="${lenses[k][0]}" title="${lenses[k][0]}">${symbol(lenses[k][1])}<span>${lenses[k][0]}</span></button>`).join('')}</div>
 <div id="cwTimeline" class="float">
 <div class="cwControl"><button id="cwPlay" aria-label="Play climate"></button>
 <div class="cwTime"><strong id="cwClock"></strong><small id="cwDay"></small></div>
 <button id="cwBack" aria-label="Previous hour" title="Previous hour">${symbol(SkipBack)}</button><button id="cwNext" aria-label="Next hour" title="Next hour">${symbol(SkipForward)}</button>
 <select id="cwSpeed" aria-label="Playback speed" title="1× advances half a solar hour per second"><option value="1">1×</option><option value="2">2×</option><option value="6">6×</option></select>
 <div class="cwKey"><i></i>Solar<i></i>Load<i></i>Rain</div>
 <div class="cwGroup"><button id="cw24">24 h</button><button id="cw48">48 h</button></div></div>
 <div id="cwPlot"><div id="cwChart"></div><div id="cwNeedle"></div><input id="cwSeek" aria-label="Solar time" type="range" min="0" step="1"></div><div id="cwHours"></div>
 </div>`
  const probes = [tank, gallery, vault].map(() => {
    const mark = document.createElement('span')
    mark.className = 'rainTag'
    mark.hidden = true
    mark.style.pointerEvents = 'none'
    el('viewer').append(mark)
    return mark
  })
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
      mark.textContent = label + ' · ' + one(value) + ' m³'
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
  const seek = el('cwSeek') as HTMLInputElement
  function fold(on: boolean) {
    if (!on && el('cwBody').contains(document.activeElement))
      btn('cwFold').focus({ preventScroll: true })
    el('cwBody').hidden = !on
    el('cwBody').scrollTop = 0
    el('cwFold').setAttribute('aria-expanded', String(on))
    el('sidebar').scrollTop = 0
  }
  function setPlaying(value: boolean) {
    playing = value
    progress = 0
    const label = playing ? 'Pause climate' : 'Play climate'
    btn('cwPlay').innerHTML = symbol(playing ? Pause : Play)
    btn('cwPlay').title = label
    btn('cwPlay').setAttribute('aria-label', label)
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
      el('cwSymbol').innerHTML = symbol(weatherIcons[period])
    }
    text('cwWind', direction + ' ' + one(w.speed) + ' m/s')
    text('cwRain', Math.round(w.rate) + ' mm/h')
    text('cwClock', clock(w.h))
    text('cwDay', 'Day ' + day)
    seek.value = String(idx)
    seek.setAttribute('aria-valuetext', 'Day ' + day + ' · ' + clock(w.h))
    el('cwNeedle').style.left = (idx / (record.frames.length - 1)) * 100 + '%'
    btn('cwBack').disabled = idx === 0
    btn('cwNext').disabled = idx === record.frames.length - 1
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
    level('cwBattery', power.state, design.storage, 'kWh')
    level('cwTank', v.tank, capacity, 'm³')
    level('cwVault', v.vault, bufferCapacity, 'm³')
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
    el('cwCompare').innerHTML =
      `<table><thead><tr><th>Full run</th><th>Vented</th><th>Closed</th></tr></thead><tbody>${rows.map(([title, fn]) => `<tr><td>${title}</td>${pair.map((r) => `<td>${one(fn(r))}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  }
  function rebuild() {
    record = simulate(run, duration)
    idx = Math.min(idx, record.frames.length - 1)
    seek.max = String(record.frames.length - 1)
    graph(record.frames)
    compare()
    select('cwStorm').value = String(run.storm)
    select('cwSeason').value = run.season
    press('cwOpen', !run.closed)
    press('cwClosed', run.closed)
    press('cwAuto', run.auto)
    press('cwFixed', !run.auto)
    press('cw24', duration === 24)
    press('cw48', duration === 48)
    el('cwMoment2').title = run.storm
      ? 'Tropical storm · 16:20'
      : 'Choose a rain depth to enable storms'
    btn('cwMoment2').disabled = !run.storm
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
  for (const k of order) el('cw-' + k).onclick = () => lens(k)
  el('cwPlay').onclick = () => {
    if (!playing && idx === record.frames.length - 1) jump(0)
    setPlaying(!playing)
  }
  el('cwNext').onclick = () => jump(idx + steps)
  el('cwBack').onclick = () => jump(idx - steps)
  seek.oninput = () => jump(+seek.value)
  moments.forEach(
    ({ h }, j) =>
      (el('cwMoment' + j).onclick = () => {
        jump(Math.floor(idx / (24 * steps)) * 24 * steps + Math.round(h * steps))
        if (actions.compact()) fold(false)
      }),
  )
  for (const hours of [24, 48] as const)
    el('cw' + hours).onclick = () => {
      duration = hours
      if (hours === 24) idx %= 24 * steps
      rebuild()
    }
  el('cwAuto').onclick = () => {
    run.auto = true
    rebuild()
  }
  el('cwFixed').onclick = () => {
    run.auto = false
    rebuild()
  }
  el('cwOpen').onclick = () => {
    run.closed = false
    rebuild()
  }
  el('cwClosed').onclick = () => {
    run.closed = true
    rebuild()
  }
  select('cwStorm').onchange = () => {
    run.storm = +select('cwStorm').value
    rebuild()
  }
  select('cwSeason').onchange = () => {
    run.season = select('cwSeason').value as Season
    rebuild()
  }
  el('cwSummary').ontoggle = () => {
    const d = el('cwSummary') as HTMLDetailsElement
    if (d.open) d.scrollIntoView({ block: 'nearest' })
  }
  el('cwFold').onclick = () => fold(!!el('cwBody').hidden)
  el('cwReset').onclick = () => {
    setPlaying(false)
    run = defaultRun()
    duration = 24
    idx = 9 * steps
    select('cwSpeed').value = '1'
    ;(el('cwSummary') as HTMLDetailsElement).open = false
    view = 'building'
    rebuild()
    lens('building')
  }
  el('cwClose').onclick = actions.close
  function show(on: boolean) {
    panel.hidden = stage.hidden = !on
    model.root.visible = on
    press('climate', on)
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
        progress += seconds * Number(select('cwSpeed').value) * steps * 0.5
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
