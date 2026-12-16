import {
  ArrowUpRight,
  Box,
  CloudRain,
  Download,
  Eye,
  EyeOff,
  Map,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
  SkipBack,
  SkipForward,
  createElement,
  type IconNode,
} from 'lucide'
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
import './storm.css'

const glyph = (icon: IconNode) => createElement(icon).outerHTML
const choice = (list: Record<string, string>) =>
  Object.entries(list)
    .map(([id, text]) => `<option value="${id}">${text}</option>`)
    .join('')
const btn = (id: string, label: string, title?: string) =>
  `<button data-do="${id}" ${title ? 'title="' + title + '" aria-label="' + title + '"' : ''}>${label}</button>`
const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`
const vol = (v: number) => v.toFixed(2) + ' m³'
const pair = (k: string, x: string, j: string, y: string) =>
  `<div class="sp-metrics"><div><small>${k}</small><strong>${x}</strong></div><div><small>${j}</small><strong>${y}</strong></div></div>`
const slider = (key: string, name: string) =>
  `<div class="sw-range"><label for="${key}">${name}<output></output></label><input id="${key}" type="range" min="0" max="100" step="5"></div>`
const bar = (label: string, n: number, max: number) =>
  `<div class="sw-bar"><div>${label}<span>${n.toFixed(1)} / ${Number(max.toFixed(1))} m³</span></div><meter min="0" max="${max}" value="${n}" aria-label="${label}"></meter></div>`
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
  const blocks = run.frames
    .map((f) => {
      const height = (40 * f.weather.rate) / peak
      return height > 0
        ? `<rect x="${f.i * 3}" y="${46 - height}" width="3.1" height="${height}" fill="#63a2bf"/>`
        : ''
    })
    .join('')
  const lines = run.frames
    .map((f) => [3 * f.i + 1.5, 46 - (40 * f.local) / localCapacity].join(','))
    .join(' ')
  const spill = run.frames
    .filter((f) => f.water.excess + f.dirtyExcess > 0)
    .map((f) => `<rect x="${f.i * 3}" y="1" width="3.1" height="5" fill="#bb5b13"/>`)
    .join('')
  return `<svg viewBox="0 0 864 48" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 6 H864 M0 26 H864 M0 46 H864 M432 0 V46" stroke="#d7e3de"/>
    ${blocks}<polyline points="${lines}" fill="none" stroke="#22634e" stroke-width="2" vector-effect="non-scaling-stroke"/>${spill}</svg>`
}
export function stormViewer(canvas: HTMLCanvasElement, viewer: HTMLElement, loading: HTMLElement) {
  document.title = 'Eco Campus · P03.14 Stormwater'
  document.body.classList.add('sp-body', 'sw-body')
  const header = document.querySelector('header')!
  header.innerHTML = `<a class="identity" href="#home" aria-label="Eco Campus home">${header.querySelector('.mark')!.outerHTML}<h1>Eco Campus</h1><span class="revision">P03.14</span></a>
    <div class="sp-links"><a href="#climate">Climate ${glyph(ArrowUpRight)}</a><a href="#water">Water ${glyph(ArrowUpRight)}</a><a href="#electrical">Electrical ${glyph(ArrowUpRight)}</a></div>`
  viewer.dataset.mode = 'stormwater'
  viewer.setAttribute('aria-label', 'Stormwater study')
  viewer.innerHTML = `<section class="sp-board" aria-label="Stormwater layer">
    <div class="sp-title">${glyph(CloudRain)}<h2>Stormwater</h2>${btn('reset', glyph(RotateCcw), 'Reset study')}</div>
    <div class="sp-tabs" role="group" aria-label="Stormwater study">${Object.entries(tabs)
      .map(([id, label]) => btn(id, label))
      .join('')}</div>
    <div id="spPanel">
      <div><label for="swEvent">48-hour scenario</label><select id="swEvent">${choice(scenarios)}</select></div>
      <div class="sp-gates" role="group" aria-label="D01 rain exposure">${btn('vented', 'Vented dome')}${btn('closed', 'Closed dome')}</div>
      <div class="sw-links">${btn('baseline', 'P03.11 stress test')}${btn('peak', 'Peak rain')}${btn('spill', 'First spill')}</div>
      <div id="swSummary"></div>
      <div id="swFaultBox"><label for="swFault">Pump availability</label><select id="swFault">${choice(faults)}</select></div>
      <div id="swFill">${slider('swTank', 'Initial cistern')}${slider('swReserve', 'Initial gallery & vault')}</div>
      <div id="swTrial">
        <label class="sw-toggle"><input type="checkbox" id="swTransfer">Trial transfer to W2</label>
        ${slider('swRemote', 'Initial W2 storage')}
      </div>
      <div id="swDetails"></div>
      <div id="swNotes"></div>
    </div>
    <div class="sp-footer"><span>Study · No discharge assumed</span>${btn('csv', glyph(Download) + ' CSV', 'Export the full 48-hour water balance')}</div>
  </section>
  <div id="swVisual">
    <section id="spStage" aria-label="Interactive white model">
      <div id="spHud"></div><div class="sp-caption"><div id="spCode" class="sp-eyebrow"></div><strong id="spName"></strong></div>
      <div id="spCamera" class="sp-float">${btn('orbit', glyph(Box) + '3D')}${btn('plan', glyph(Map) + 'Plan')}<i></i>${btn('layer', glyph(Eye), 'Show labels and flow paths')}</div>
      <div id="spTools" class="sp-float">${btn('plus', glyph(Plus), 'Zoom in')}${btn('minus', glyph(Minus), 'Zoom out')}${btn('fit', glyph(Scan), 'Fit view')}</div>
    </section>
    <section class="sw-timeline" aria-label="Storm playback">
      <div class="sw-transport">${btn('start', glyph(SkipBack), 'First interval')}${btn('play', glyph(Play), 'Play storm')}${btn('end', glyph(SkipForward), 'Last interval')}
        <output for="swTime" id="swClock"></output><div id="swKey"><i></i>Rain<i></i>Local storage<i></i>Spill</div>
      </div>
      <div class="sw-scrub"><div id="swChart"></div><span id="swCursor"></span><input type="range" id="swTime" aria-label="Time in ten-minute steps" min="0" max="287" step="1"></div>
      <div class="sw-axis"><span>0 h</span><span>12 h</span><span>24 h</span><span>36 h</span><span>48 h</span></div>
    </section>
  </div>`
  const get = (id: string) => document.getElementById(id)!
  const input = (id: string) => get(id) as HTMLInputElement
  const button = (id: string) => viewer.querySelector<HTMLButtonElement>('[data-do="' + id + '"]')!
  const press = (id: string, value: boolean) =>
    button(id).setAttribute('aria-pressed', String(value))
  const stage = get('spStage')
  stage.prepend(canvas)
  canvas.setAttribute(
    'aria-label',
    'Drag to orbit or use arrow keys. Plus and minus zoom. Home fits the view.',
  )
  viewer.append(loading)
  const scene = stormScene(canvas, stage, get('spHud'))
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
    get('spCode').textContent = weather
      ? a.date
        ? 'A101 · ' +
          new Date(
            Date.parse(a.date + 'T00:00:00Z') + Math.floor(f.t / 24) * 86400000,
          ).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
        : 'P03.11 · Synthetic'
      : plant
        ? 'B01 · Section'
        : 'MP-X02 · Trial'
    get('spName').textContent = weather
      ? o.closed
        ? 'D01 collector'
        : 'Exposed terraces'
      : plant
        ? 'Storage plant'
        : 'B01 to W2'
    input('swTime').value = String(index)
    input('swTime').setAttribute('aria-valuetext', clock(index + 1))
    get('swCursor').style.left = ((index + 0.5) / run.frames.length) * 100 + '%'
    get('swClock').textContent = clock(index + 1)
    get('swSummary').innerHTML = weather
      ? pair(
          'Rain over 48 h',
          run.totals.rain.toFixed(1) + ' mm',
          'Current rate',
          a.rate.toFixed(1) + ' mm/h',
        )
      : pair('Local storage', vol(f.local), 'Spill over 48 h', vol(run.last.uncontained))
    if (weather) {
      get('swDetails').innerHTML =
        `<dl>${row('Air temperature', a.temperature.toFixed(1) + ' °C')}${row('Relative humidity', a.humidity === null ? 'Unavailable' : a.humidity + '%')}
      ${row('Wind from', degrees(a.bearing) + ' · ' + a.speed.toFixed(1) + ' m/s')}${row('Sun altitude / bearing', a.sun ? degrees(a.sun.altitude) + ' / ' + degrees(a.sun.azimuth) : 'Synthetic')}
      ${row('Catchment', w.area.toFixed(1) + ' m²')}${row('Runoff to date', vol(f.total.harvest + f.total.diverted))}</dl>`
    } else if (plant) {
      get('swDetails').innerHTML =
        `<div class="sw-stores">${bar('Cistern', w.tank, capacity)}${bar('Gallery', w.gallery, detention)}${bar('Vault', w.vault, bufferCapacity)}${bar('First flush', f.dirty, dirtyCapacity)}</div>
        <dl>${row('Rain on collectors', vol(f.total.gross))}${row('Runoff losses', vol(f.total.loss))}${row('After first flush', vol(f.total.harvest))}
        ${row('Returned to cistern', vol(f.total.returned))}${row('Irrigation delivered', vol(f.total.reuse))}${row('Demand missed', vol(f.total.unmet))}${row('Spill to date', vol(f.uncontained))}</dl>`
    } else {
      get('swDetails').innerHTML =
        `${o.transfer ? bar('W2 trial store', f.remote, remoteCapacity) : ''}
        <dl>${row('Pumped to date', vol(f.total.sent))}${row('Local excess', vol(f.total.excess))}${row('First-flush excess', vol(f.total.dirtyExcess))}${row('First spill interval', run.firstSpill ? clock(run.firstSpill.i) + ' start' : 'None')}
        ${row('48 h balance error', vol(Math.abs(run.last.error)))}</dl>`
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
    input('swEvent').value = o.event
    input('swFault').value = o.fault
    get('swFaultBox').hidden = weather
    get('swFill').hidden = tab !== 'plant'
    get('swTrial').hidden = tab !== 'route'
    input('swTransfer').checked = o.transfer
    input('swRemote').parentElement!.hidden = !o.transfer
    for (const [id, n] of [
      ['swTank', o.fill],
      ['swReserve', o.reserve],
      ['swRemote', o.receiverFill],
    ] as const) {
      const range = input(id)
      range.value = String(n)
      range.parentElement!.querySelector('output')!.value = n + '%'
    }
    button('spill').disabled = !run.firstSpill
    button('peak').disabled = !run.peak.weather.rate
    get('swChart').innerHTML = chart(run)
    const m = o.event === 'august' ? 7 : o.event === 'april' ? 3 : 4
    const exposure = o.closed
      ? 'The closed shell shelters decks and blocks low and high openings. Only one 12° sector feeds the plant.'
      : 'Rain reaches the exposed decks. Low inlets and high vents are assumed open.'
    get('swNotes').innerHTML = weather
      ? `<div class="sw-place">
      <span class="sp-eyebrow">Amazon · Fictional site</span>
      <strong>${Math.abs(reference.latitude_deg).toFixed(2)}° S · ${Math.abs(reference.longitude_deg)}° W</strong>
      <p>${reference.nominal_elevation_m} m nominal · +Y true north<br>Manaus · UTC−04</p></div>
      <p class="sp-sub">${exposure} ${run.peak.weather.date ? 'Gold marks the sun above the horizon. Blue marks wind origin.' : ''}</p>
      <p class="sp-sub">${run.peak.weather.date ? `<a href="${station.source}" target="_blank" rel="noreferrer">INMET A101 · Regional record ↗</a><br>${station.credit}<br>1991–2020 monthly normal · ${normals.rain_mm[m]} mm. Rain is spread evenly within each recorded hour.` : 'Illustrative storms use P03.11 solar time and its 23.5° S sky. No station humidity is assumed.'}</p>`
      : tab === 'plant'
        ? `<p class="sp-sub">First flush is held separately. Irrigation and return pumps use the normal bus. ${o.transfer ? 'The W2 trial is enabled.' : 'W2 is disconnected.'}</p>`
        : `<div class="sp-note"><div><strong>Provisional route</strong>${receiver.rate} m³/h during dry intervals into a separate ${remoteCapacity} m³ trial store. Survey, power, treatment and downstream capacity remain open. No forest discharge.</div></div>
      <p class="sp-sub">The dashed box marks the trial footprint. Blue shows the fraction full.</p>
      <p class="sp-sub">Initial B01 storage · ${vol(run.initialLocal)}. Change the starting levels in Drainage.</p>`
  }
  function stop() {
    clearInterval(playing)
    playing = 0
    button('play').innerHTML = glyph(Play)
    button('play').setAttribute('aria-label', 'Play storm')
    button('play').title = 'Play storm'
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
  viewer.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement
    if (el.id === 'swTime') {
      stop()
      index = el.valueAsNumber
      render()
    }
    if (el.id === 'swTank') change({ fill: el.valueAsNumber })
    if (el.id === 'swReserve') change({ reserve: el.valueAsNumber })
    if (el.id === 'swRemote') change({ receiverFill: el.valueAsNumber })
  })
  viewer.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement
    if (el.id === 'swEvent') change({ event: el.value as StormOptions['event'] }, true)
    if (el.id === 'swFault') change({ fault: el.value as StormOptions['fault'] })
    if (el.id === 'swTransfer') change({ transfer: el.checked })
  })
  viewer.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-do],[data-go]')
    if (!el) return
    const id = el.dataset.do ?? el.dataset.go!
    if (id === 'weather' || id === 'plant' || id === 'route') return switchTab(id)
    if (id === 'vented' || id === 'closed') return change({ closed: id === 'closed' })
    if (id === 'plus' || id === 'minus') return scene.zoom(id === 'plus' ? 1.25 : 0.8)
    if (id === 'fit') return render(true)
    if (id === 'layer') {
      visible = !visible
      button(id).innerHTML = glyph(visible ? Eye : EyeOff)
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
      button('play').innerHTML = glyph(Pause)
      button('play').setAttribute('aria-label', 'Pause storm')
      button('play').title = 'Pause storm'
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
      button('layer').innerHTML = glyph(Eye)
      switchTab(id === 'baseline' ? 'plant' : 'weather')
      render(true)
      return
    }
    if (id === 'peak') index = run.peak.i
    if (id === 'spill' && run.firstSpill) index = run.firstSpill.i
    if (id === 'start') index = 0
    if (id === 'end') index = run.frames.length - 1
    render()
  })
  controls()
  render()
  loading.hidden = true
  return () => {
    stop()
    scene.dispose()
  }
}
