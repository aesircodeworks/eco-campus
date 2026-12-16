import {
  createElement,
  Zap,
  Wind,
  Sun,
  BatteryCharging,
  PanelTop,
  ChevronUp,
  X,
  Thermometer,
  RotateCcw,
  Play,
  Pause,
} from 'lucide'
import type { navigation } from '../../navigation/navigation'
import {
  dayResult,
  initialEnergy,
  scenarios,
  design,
  branches,
  nameplate,
  modules,
  ventPair,
  type Energy,
} from '@aesircodeworks/eco-campus/systems/energy'
import { plant } from '@aesircodeworks/eco-campus/systems/energy'
import { energyViews, type EnergyView, type energyModel } from './model'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, type XYZ } from '@aesircodeworks/eco-campus/core'
import { clock, type Season } from '@aesircodeworks/eco-campus/systems/lighting'
import '../../styles/energy.css'
const el = (id: string) => document.getElementById(id)!
const input = (key: string) => el('ec-' + key) as HTMLInputElement
const press = (id: string, on: boolean) => el(id).setAttribute('aria-pressed', String(on))
const set = (id: string, value: string) => (el(id).textContent = value)
const one = (n: number) => n.toFixed(1)
const views = Object.keys(energyViews) as EnergyView[]
const icons = { air: Wind, heat: Thermometer, facade: PanelTop, pv: Sun, bank: BatteryCharging }
const steps = { breeze: 'Breeze', heat: 'Hot day', purge: 'Night' }
const options = {
  stack: 'Stack vent',
  canopy: 'Tree canopy',
  green: 'Green roof',
  solar: 'Dome PV',
  battery: 'Battery',
}
const sliders = {
  hour: ['Solar time', 0, 23, 1],
  temperature: ['Outdoor air', 12, 40, 1],
  speed: ['Wind speed', 0, 10, 0.5],
  bearing: ['Wind from', 0, 345, 15],
  vents: ['Transoms', 0, 100, 5],
  shade: ['Shading', 0, 100, 5],
} as const
const toggles = Object.keys(options) as (keyof typeof options)[]
const ranges = Object.keys(sliders) as (keyof typeof sliders)[]
const range = (key: keyof typeof sliders) => {
  const [title, min, max, step] = sliders[key]
  return `<label for="ec-${key}">${title}<output id="num-${key}"></output></label><input type="range" min="${min}" max="${max}" step="${step}" id="ec-${key}">`
}
type Pin = [XYZ, string, EnergyView?]
export function energyUI(
  model: ReturnType<typeof energyModel>,
  nav: ReturnType<typeof navigation>,
  actions: { close: () => void; compact: () => boolean; draw: () => void; relight: () => void },
) {
  const panel = el('energyPanel'),
    bar = el('ecBar')
  let s = initialEnergy(),
    view: EnergyView = 'air',
    level = 0,
    playing = false
  panel.innerHTML = `<div class="ecTop"><button id="ecFold" aria-expanded="true" aria-controls="ecBody"><i></i>Energy<span id="ecMini"></span><i></i></button><button id="ecReset" aria-label="Reset scenario" title="Reset scenario"></button><button id="ecClose" aria-label="Close Energy"></button></div>
 <div id="ecBody">
 <section>
 <div class="waterTabs" id="ecWeather">${Object.entries(steps)
   .map(([key, title]) => `<button id="weather-${key}">${title}</button>`)
   .join('')}</div>
 <div class="ecSplit"><select aria-label="Season" id="ecSeason"><option value="equinox">Equinox</option><option value="june">June solstice</option><option value="december">Dec solstice</option></select><select id="ecShell" aria-label="Dome enclosure"><option value="open">Vented dome</option><option value="closed">Closed dome</option></select></div>
 <div class="ecPair">${ranges.map((k) => '<div>' + range(k) + '</div>').join('')}</div>
 <div class="ecChecks">${toggles.map((k) => `<label><input id="ec-${k}" type="checkbox">${options[k]}</label>`).join('')}</div>
 </section>
 <section>
 <div class="ecRow"><strong id="ecHeading">Ventilation</strong><span id="ecTime"></span></div>
 <div class="waterTabs" id="ecLevels">${branches.map((z) => `<button id="thermal-${z.id}">${z.id}</button>`).join('')}</div>
 <div id="ecMetrics" aria-live="polite"></div>
 <p id="ecNote"></p>
 <div id="ecKey"></div>
 </section>
 <section class="ecLast">
 <div class="ecRow"><strong>Electricity · 24 h</strong><span id="ecSoc"></span></div>
 <div id="ecChart" aria-label="Hourly power, choose a solar hour"></div><div id="ecAxis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
 <div id="ecTotals"></div>
 <details><summary>Assumptions &amp; balance</summary><div id="ecMore"></div>
 <p>Illustrative hourly estimates at 23.5° S. Each hour starts at 25°C with fixed outdoor weather. Battery carries over from 50% at midnight. Air paths are schematic.</p></details>
 </section></div>`
  bar.innerHTML =
    '<button id="ecPlay" aria-label="Animate air" title="Animate air"></button>' +
    views.map((v) => `<button id="energy-${v}">${energyViews[v]}</button>`).join('')
  for (const key of views) el('energy-' + key).prepend(createElement(icons[key]))
  el('ecFold').firstElementChild!.append(createElement(Zap))
  el('ecFold').lastElementChild!.append(createElement(ChevronUp))
  el('ecReset').append(createElement(RotateCcw))
  el('ecClose').append(createElement(X))
  const chart = Array.from({ length: 24 }, (_, h) => {
    const col = document.createElement('button')
    col.innerHTML = '<i></i><i></i>'
    col.onclick = () => {
      s.hour = h
      refresh()
    }
    el('ecChart').append(col)
    return col
  })
  let pins: { p: XYZ; button: HTMLButtonElement }[] = []
  function label(items: Pin[]) {
    el('ecPins').replaceChildren()
    pins = items.map(([p, title, destination]) => {
      const button = document.createElement('button')
      button.className = 'rainTag ecTag'
      button.textContent = title
      if (destination) button.onclick = () => visit(destination)
      else button.disabled = true
      el('ecPins').append(button)
      return { p, button }
    })
  }
  function position(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const left = actions.compact() ? 0 : panel.getBoundingClientRect().right
    const boxes: number[][] = []
    for (const { p, button } of pins) {
      const pt = world(...p).project(nav.camera)
      const x = (w * (1 + pt.x)) / 2,
        y = (h * (1 - pt.y)) / 2
      button.style.left = x + 'px'
      button.style.top = y + 'px'
      button.hidden = false
      const r = button.offsetWidth / 2
      button.hidden =
        x - r < left + 5 ||
        x + r > w - 10 ||
        y < (actions.compact() ? 174 : 68) ||
        y > h - 64 ||
        boxes.some(([u, v, b]) => Math.abs(u - x) < r + b + 7 && Math.abs(v - y) < 48)
      if (!button.hidden) boxes.push([x, y, r])
    }
  }
  function fold(on: boolean) {
    const body = el('ecBody')
    if (!on && body.contains(document.activeElement)) el('ecFold').focus({ preventScroll: true })
    body.hidden = !on
    body.scrollTop = 0
    el('ecFold').setAttribute('aria-expanded', String(on))
    el('sidebar').scrollTop = 0
  }
  function focus(smooth = true) {
    const p = plates[level]
    if (view === 'air') nav.studyView([0, 0, 14.6], 76, 280 - s.bearing, 48, 62, smooth)
    if (view === 'heat')
      nav.studyView([p.center[0], p.center[1], p.z], 8, 0, p.radius * 2.48, p.radius * 2.38, smooth)
    if (view === 'facade') {
      const b = ventPair(level, s.bearing)[0]
      nav.studyView(
        [b.x, b.y, b.z - 0.69],
        76,
        (Math.atan2(b.nx, -b.ny) * 180) / Math.PI + 24,
        9.7,
        15,
        smooth,
      )
    }
    if (view === 'pv') nav.studyView([0, 3, 20], 54, 148, 119, 162, smooth)
    if (view === 'bank') nav.studyView([plant[0], plant[1], 1.56], 69, 22, 7.3, 12, smooth)
  }
  function refresh() {
    const day = dayResult(s),
      d = day.now,
      f = d.floors[level]
    const inspect = view === 'heat' || view === 'facade'
    const flow = view === 'heat' || view === 'air'
    model.update(view, level, s, day)
    for (const v of views) press('energy-' + v, v === view)
    for (const z of branches) press('thermal-' + z.id, z.i === level)
    for (const k of Object.keys(scenarios) as (keyof typeof scenarios)[]) {
      const preset = scenarios[k]
      press(
        'weather-' + k,
        Object.entries(preset).every(([k, v]) => s[k as keyof Energy] === v),
      )
    }
    for (const key of toggles) input(key).checked = s[key]
    const direction = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(s.bearing / 45) % 8]
    const text = {
      hour: clock(s.hour),
      temperature: s.temperature + '°C',
      speed: s.speed + ' m/s',
      bearing: direction + ' ' + s.bearing + '°',
      vents: s.vents + '%',
      shade: s.shade + '%',
    }
    for (const key of ranges) {
      input(key).value = String(s[key])
      set('num-' + key, text[key])
      input(key).setAttribute('aria-valuetext', text[key])
    }
    ;(el('ecSeason') as HTMLSelectElement).value = s.season
    ;(el('ecShell') as HTMLSelectElement).value = s.closed ? 'closed' : 'open'
    const charge = Math.round((100 * d.state) / design.storage)
    set('ecMini', text.hour)
    set('ecTime', clock(d.h))
    set(
      'ecHeading',
      {
        air: 'Air through the atrium',
        heat: 'Temperature estimate',
        facade: 'Operable façade',
        pv: 'Dome array',
        bank: 'Storage & distribution',
      }[view],
    )
    el('ecLevels').hidden = !inspect
    const temp = inspect ? f.temperature : d.temperature
    const status = !s.vents
      ? 'Transoms shut.'
      : d.ach < 0.01
        ? 'Still air.'
        : d.outside > design.baseline
          ? 'Incoming air adds heat.'
          : 'Incoming air removes heat.'
    const metrics =
      flow || view === 'facade'
        ? [
            [one(temp) + '°C', 'After 1 hour'],
            [one(inspect ? f.ach : d.ach), 'Air changes/h'],
            [one(inspect ? f.cooling : d.cooling), 'Cooling kW'],
          ]
        : [
            [one(d.pv), 'Solar kW'],
            [one(d.demand), 'Load kW'],
            [one(d.grid), 'Grid kW'],
          ]
    el('ecMetrics').innerHTML = metrics
      .map(([v, u]) => `<div><b>${v}</b><small>${u}</small></div>`)
      .join('')
    const notes = {
      air:
        status +
        ' ' +
        (s.closed
          ? 'Dome throttles airflow.'
          : d.floors.some((v) => v.stack > 0.01)
            ? 'Warm air rises through the central opening.'
            : 'No upward stack flow.'),
      heat:
        'Sector range ' +
        one(Math.min(...f.zones)) +
        '–' +
        one(Math.max(...f.zones)) +
        '°C. ' +
        status,
      facade:
        branches[level].vents.length +
        ' top-hung vents · ' +
        one(f.open) +
        ' m² effective opening. Solar gain ' +
        one(f.solarGain) +
        ' kW.',
      pv:
        modules.length +
        ' modules · ' +
        one(nameplate) +
        ' kWp installed. ' +
        (s.solar ? 'The north gutter sector stays clear.' : 'Generation switched off.'),
      bank: !s.battery
        ? 'Battery bypassed.'
        : one(d.state) +
          ' / ' +
          design.storage +
          ' kWh at hour end. ' +
          (d.charge > 0.01
            ? 'Charging at ' + one(d.charge) + ' kW.'
            : d.discharge > 0.01
              ? 'Supplying ' + one(d.discharge) + ' kW.'
              : 'Idle.'),
    }
    set('ecNote', notes[view])
    const key = el('ecKey')
    key.innerHTML =
      view === 'heat'
        ? '<span>22°C</span><i class="tempRamp"></i><span>30°C+</span>'
        : view === 'air'
          ? '<span>Inlet</span><span>Outlet</span><span>Stack</span>'
          : ''
    key.hidden = !flow
    set('ecSoc', s.battery ? 'Battery ' + charge + '%' : 'Battery off')
    const peak = Math.max(1, ...day.hours.flatMap((r) => [r.demand, r.pv]))
    day.hours.forEach((r, j) => {
      const btn = chart[j]
      btn.title = clock(j) + ' · PV ' + one(r.pv) + ' kW · Load ' + one(r.demand) + ' kW'
      btn.setAttribute('aria-label', btn.title)
      btn.setAttribute('aria-pressed', String(j === s.hour))
      btn.style.setProperty('--pv', (r.pv / peak) * 100 + '%')
      btn.style.setProperty('--load', (r.demand / peak) * 100 + '%')
    })
    el('ecTotals').innerHTML =
      [
        ['Solar', day.pv],
        ['Load', day.demand],
        ['Grid', day.grid],
      ]
        .map(([k, v]) => `<div>${k} <b>${Math.round(+v)}</b></div>`)
        .join('') + ' kWh'
    el('ecMore').innerHTML =
      `<p>Daily surplus ${one(day.surplus)} kWh · cooling ${one(day.cooling)} kWh. Current net grid ${one(d.grid - d.surplus)} kW. Negative values indicate surplus.</p>`
    const [inlet, outlet] = ventPair(2, s.bearing)
    if (view === 'air')
      label([
        [
          [inlet.x, inlet.y, inlet.z],
          s.vents ? direction + ' · ' + s.speed + ' m/s' : 'Closed',
          'facade',
        ],
        [[outlet.x, outlet.y, outlet.z], one(d.ach) + ' ACH', 'heat'],
        [[0, 0, 22], d.floors.some((v) => v.stack > 0.01) ? 'Stack vent' : 'Atrium', 'heat'],
      ])
    if (view === 'heat')
      label([
        [[0, 0, plates[level].z], plates[level].id + ' · ' + one(temp) + '°C'],
        ...f.zones.flatMap((t, j): Pin[] =>
          j % 3 === 0
            ? [
                [
                  [
                    12 * Math.cos(((j + 0.5) * Math.PI) / 6),
                    12 * Math.sin(((j + 0.5) * Math.PI) / 6),
                    plates[level].z + 0.1,
                  ],
                  one(t) + '°C',
                ],
              ]
            : [],
        ),
      ])
    if (view === 'facade') {
      const v = ventPair(level, s.bearing)[0]
      label([
        [[v.x, v.y, v.z], 'Opening · ' + s.vents + '%'],
        [[v.x + v.nx * 0.45, v.y + v.ny * 0.45, v.z - 2.2], 'Shade · ' + s.shade + '%'],
      ])
    }
    if (view === 'pv')
      label([
        [modules[84].at, one(d.pv) + ' kW'],
        [[plant[0], plant[1], 3], 'Inverter', 'bank'],
        [[0, 0, 18], 'B01 · ' + one(d.demand) + ' kW', 'air'],
      ])
    if (view === 'bank')
      label([
        [[plant[0] - 3.63, plant[1], 2.76], 'Inverter', 'pv'],
        [
          [plant[0] + 1.8, plant[1], 2.85],
          s.battery ? charge + '% · ' + one(d.state) + ' kWh' : 'Battery off',
        ],
        [[plant[0] - 2.36, plant[1] - 3.1, 1.4], 'Building load', 'air'],
      ])
    el('ecPlay').hidden = !flow
    ;(el('ecPlay') as HTMLButtonElement).disabled = !model.moving
    el('ecPlay').replaceChildren(createElement(playing ? Pause : Play))
    press('ecPlay', playing)
    actions.relight()
    actions.draw()
  }
  function visit(v: EnergyView) {
    view = v
    if (actions.compact()) fold(false)
    refresh()
    focus()
  }
  for (const v of views) el('energy-' + v).onclick = () => visit(v)
  for (const b of branches)
    el('thermal-' + b.id).onclick = () => {
      level = b.i
      visit(view)
    }
  for (const k of Object.keys(scenarios) as (keyof typeof scenarios)[])
    el('weather-' + k).onclick = () => {
      Object.assign(s, scenarios[k])
      refresh()
      focus()
    }
  for (const k of ranges)
    input(k).oninput = () => {
      s[k] = +input(k).value
      refresh()
      if (k === 'bearing' && (view === 'air' || view === 'facade')) focus(false)
    }
  for (const k of toggles)
    input(k).onchange = () => {
      s[k] = input(k).checked
      refresh()
    }
  el('ecSeason').onchange = () => {
    s.season = (el('ecSeason') as HTMLSelectElement).value as Season
    refresh()
  }
  el('ecShell').onchange = () => {
    s.closed = (el('ecShell') as HTMLSelectElement).value === 'closed'
    refresh()
  }
  el('ecPlay').onclick = () => {
    playing = !playing
    refresh()
  }
  el('ecFold').onclick = () => fold(!!el('ecBody').hidden)
  el('ecReset').onclick = () => {
    s = initialEnergy()
    playing = false
    refresh()
    focus()
  }
  el('ecClose').onclick = actions.close
  function show(on: boolean) {
    model.root.visible = on
    panel.hidden = bar.hidden = el('ecPins').hidden = !on
    press('energy', on)
    playing = false
    if (on) {
      view = 'air'
      fold(!actions.compact())
      refresh()
      focus(false)
    }
  }
  return {
    show,
    focus,
    position,
    fold,
    get exportView() {
      return view + (view === 'heat' || view === 'facade' ? '-' + plates[level].id : '')
    },
    tick(dt: number) {
      if (model.root.visible && playing && model.moving) {
        model.tick(dt)
        actions.draw()
      }
    },
  }
}
