import {
  ArrowUpRight,
  BatteryCharging,
  Box,
  Cable,
  ChartNoAxesCombined,
  createElement,
  Download,
  Eye,
  EyeOff,
  Lightbulb,
  Map,
  Minus,
  Plus,
  Scan,
  Zap,
  type IconNode,
} from 'lucide'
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
import './electrical.css'

const icon = (i: IconNode) => createElement(i).outerHTML
const clock = (i: number) =>
  String(Math.floor(i / steps)).padStart(2, '0') + ':' + String((i % steps) * 10).padStart(2, '0')
const power = (n: number) => (n >= 1 ? n.toFixed(2) + ' kW' : Math.round(n * 1000) + ' W')
const row = (k: string, v: string) => `<div><dt>${k}</dt><dd>${v}</dd></div>`
const metrics = (a: string, x: string, b: string, y: string) =>
  `<div class="sp-metrics"><div><small>${a}</small><strong>${x}</strong></div><div><small>${b}</small><strong>${y}</strong></div></div>`
const button = (id: string, name: string, active?: boolean, title?: string) =>
  `<button data-do="${id}" ${active === undefined ? '' : 'aria-pressed="' + active + '"'} ${title ? 'aria-label="' + title + '" title="' + title + '"' : ''}>${name}</button>`
const slider = (id: string, label: string, v: number, max: number, txt: string) =>
  `<div class="el-slider"><label for="${id}">${label}<output>${txt}</output></label><input id="${id}" type="range" min="0" max="${max}" step="1" value="${v}" aria-valuetext="${txt}"/></div>`
const line = (day: ElectricalDay, index: number) => {
  const max = Math.max(1, ...day.frames.map((f) => Math.max(f.pv, f.kW)))
  const plot = (k: 'pv' | 'kW') =>
    day.frames.map((f, i) => i * 2 + ',' + (78 - (73 * f[k]) / max)).join(' ')
  return `<div class="el-chart"><div><i></i>Demand <i></i>Solar <b>${max.toFixed(1)} kW</b></div>
    <svg viewBox="0 0 286 82" role="img" aria-label="Daily load and solar generation in ten-minute intervals">
      <path d="M0 5 H286 M0 42 H286 M0 78 H286" stroke="rgb(from var(--ink) r g b / 14%)" fill="none"/>
      <polygon points="0,78 ${plot('pv')} 286,78" fill="rgb(from var(--amber) r g b / 35%)" opacity=".52"/>
      <polyline points="${plot('pv')}" fill="none" stroke="var(--amber)" stroke-width="1.5"/>
      <polyline points="${plot('kW')}" fill="none" stroke="var(--green)" stroke-width="2"/>
      <path d="M${index * 2} 1 V80" stroke="var(--green)" stroke-dasharray="3 2"/>
      <circle cx="${index * 2}" cy="${78 - (73 * day.frames[index].kW) / max}" r="4" fill="var(--green)" stroke="var(--paper)"/>
    </svg><div>00<span>06</span><span>12</span><span>18</span>24</div></div>`
}

export function electricalViewer(
  canvas: HTMLCanvasElement,
  viewer: HTMLElement,
  loading: HTMLElement,
) {
  document.title = 'Eco Campus · P03.13 Electrical'
  document.body.classList.add('sp-body', 'el-body')
  const header = document.querySelector('header')!
  header.innerHTML = `<a class="identity" href="#home" title="Home" aria-label="Eco Campus home">${header.querySelector('.mark')!.outerHTML}<h1>Eco Campus</h1><span class="revision">P03.13</span></a>
    <div class="sp-links"><a href="#interior">Tree building ${icon(ArrowUpRight)}</a><a href="#stormwater">Stormwater ${icon(ArrowUpRight)}</a><a href="#safety">Safety ${icon(ArrowUpRight)}</a></div>`
  viewer.dataset.mode = 'electrical'
  viewer.setAttribute('aria-label', 'Tree building electrical study')
  viewer.innerHTML = `<section class="sp-board" aria-label="Electrical layer">
    <div class="sp-title">${icon(Zap)}<h2>Electrical</h2><span id="elState"></span></div>
    <div class="sp-tabs" role="group" aria-label="Electrical study"></div>
    <div id="spPanel"><div id="elSource"></div><div id="elRange"></div><div id="elReadout"></div></div>
    <div class="sp-footer"><span>Concept · Assumed ratings</span>${button('export', icon(Download) + ' CSV', undefined, 'Download equipment CSV for all floors')}</div>
    </section>
    <section id="spStage" aria-label="White model and circuit diagram">
      <div id="spHud"></div><div class="sp-caption"><div id="spCode" class="sp-eyebrow"></div><strong id="spName"></strong></div>
      <div id="spCamera" class="sp-float"></div>
      <div id="spTools" class="sp-float">${button('plus', icon(Plus), undefined, 'Zoom in')}${button('minus', icon(Minus), undefined, 'Zoom out')}${button('reset', icon(Scan), undefined, 'Fit building')}</div>
      <div id="spFloors" class="sp-float" role="group" aria-label="Select floor"></div>
      <div id="spLegend"><i></i>Load<i class="caution"></i>Emergency<i class="blue"></i>Call</div>
    </section>`
  const get = (id: string) => document.getElementById(id)!
  const panel = get('spPanel'),
    stage = get('spStage'),
    hud = get('spHud')
  canvas.setAttribute(
    'aria-label',
    'Drag to orbit. Arrow keys rotate. Plus and minus zoom. Home fits the building.',
  )
  stage.prepend(canvas)
  viewer.append(loading)
  const scene = electricalScene(canvas, stage, hud)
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
    get('elState').textContent = supplyName
    get('elState').dataset.state = supplyName
    viewer.querySelector('.sp-tabs')!.innerHTML =
      button('circuits', icon(Cable) + 'Circuits', tab === 'circuits') +
      button('supply', icon(ChartNoAxesCombined) + 'Supply', tab === 'supply') +
      button('emergency', icon(Lightbulb) + 'Emergency', emergency)
    const time = slider('elTime', 'Solar time', index, day.frames.length - 1, clock(index))
    const source = `<div class="sp-gates" role="group" aria-label="Supply condition">${button('normal', 'Normal', !lost)}${button('outage', 'Power loss', day.mode === 'outage')}${button('depleted', 'Depleted', day.mode === 'depleted')}</div>`
    const restore = options.isolated
      ? `<div class="el-warning">${options.isolated} isolated ${button('restore', 'Restore')}</div>`
      : ''
    const gap =
      frame.essentialGapKW > 1e-8
        ? `<p class="sp-note" role="status">${power(frame.essentialGapKW)} of emergency demand unavailable.</p>`
        : ''
    const detail = `<div class="el-branch">
      <label for="elCircuit">${plates[floor].id} · ${emergency ? 'Emergency circuits' : 'Circuit'}</label>
      <select id="elCircuit">${level.map((c) => `<option value="${c.branch.id}" ${c === current ? 'selected' : ''}>${groups[c.branch.group]} · ${power(c.kW)}</option>`).join('')}</select>
      </div>
      <div class="el-trace"><span>${!lost ? b.source : b.emergency && day.reserve > 0 ? 'Backup bus' : 'Supply off'}</span><span>${b.board}</span><span>${b.protection}</span></div>
      <dl>${row('Control', b.control)}${row('Protection reference', b.protectionClass)}${row('Circuit state', current.reason)}${row('Connected', power(b.kW))}</dl>
      <div><label for="elItem">Equipment · ${b.items.length}</label>
      <select id="elItem"><option value="">All equipment</option>${b.items.map((e) => `<option value="${e.id}" ${item === e.id ? 'selected' : ''}>${e.id.split('-').at(-1)} · ${e.name} · ${e.watts} W</option>`).join('')}</select></div>
      ${!options.isolated ? button('trip', 'Isolate selected circuit') : ''}`
    // Keep the input mounted while dragging or using keyboard repeat.
    const elapsed = Math.round((options.elapsedHours ?? 0) * steps)
    const range = get('elRange')
    const rangeId = emergency ? 'elElapsed' : 'elTime'
    const value = emergency ? elapsed : index
    get('elSource').innerHTML = tab === 'circuits' ? '' : source
    if (emergency && day.mode !== 'outage') range.replaceChildren()
    else if (!range.querySelector('#' + rangeId))
      range.innerHTML = emergency
        ? slider('elElapsed', 'Since transfer', elapsed, 8 * steps, clock(elapsed))
        : time
    else {
      const input = get(rangeId) as HTMLInputElement
      if (input.value !== String(value)) input.value = String(value)
      input.setAttribute('aria-valuetext', clock(value))
      range.querySelector('output')!.textContent = clock(value)
    }
    const readout = get('elReadout')
    if (tab === 'supply') {
      readout.innerHTML =
        restore +
        gap +
        metrics('Served', power(frame.kW), 'Unserved', power(frame.unmetKW)) +
        (lost
          ? `<p class="sp-note">Main bus disconnected. The dedicated reserve supplies emergency circuits only. The passenger lift is off.</p>`
          : line(day, index)) +
        `<dl>${row('Solar generation', power(frame.pv))}${row('Grid import', power(p.grid))}
        ${row('Site battery out / in', power(p.discharge) + ' / ' + power(p.charge))}${row('Solar surplus', power(p.surplus))}
        ${row('Emergency supply', power(frame.emergencyKW))}${lost ? '' : row('Site battery', p.state.toFixed(1) + ' / ' + design.storage + ' kWh')}</dl>
        <span class="sp-eyebrow">Building · P10.7 review</span>
        <dl>${row('Connected', power(day.connectedKW))}${lost ? '' : row('Daily use', day.dailyKWh!.toFixed(1) + ' kWh') + row('Peak at ' + clock(day.frames.indexOf(day.peak)), power(day.peak.kW)) + row('Plus site allowance', power(supply.siteAllowanceKW)) + row('Review capacity', power(day.siteReviewKW!))}</dl>
        <p class="sp-sub">The grid represents a future campus supply. The allowance is provisional. The loads use P03.11 storm-day controls.</p>`
    } else if (emergency) {
      readout.innerHTML =
        restore +
        gap +
        metrics(
          'Essential load',
          power(day.essentialKW),
          'Reserve left',
          day.reserve.toFixed(2) + ' kWh',
        ) +
        `<div class="el-energy">${icon(BatteryCharging)}<meter min="0" max="${supply.emergencyKWh}" value="${day.reserve}" aria-label="Available reserve"></meter>${day.remainingHours.toFixed(2)} h</div>
        <p class="sp-sub">${lost ? 'Only the emergency bus can draw from the reserve.' : 'Maintained lights and call points use the main supply.'} Runtime assumes a constant load on a separate 2 kWh reserve. Isolation applies from transfer.</p>` +
        detail
    } else {
      readout.innerHTML =
        restore +
        gap +
        metrics('Circuit load', power(current.kW), 'All floors', power(frame.kW)) +
        detail +
        `<p class="sp-sub">Select a symbol to inspect its equipment. Lines show connections only. Device ratings and cable routes need review.</p>`
    }
    get('spCode').textContent = plates[floor].id + ' · ' + clock(index) + ' · ' + supplyName
    get('spName').textContent = groups[b.group]
    get('spCamera').innerHTML =
      button('3d', icon(Box) + '3D', !plan) +
      button('plan', icon(Map) + 'Plan', plan) +
      '<i></i>' +
      button('layer', icon(visible ? Eye : EyeOff), visible, 'Show circuit diagram')
    get('spFloors').innerHTML = plates
      .map((p, i) => button('floor-' + i, p.id, floor === i))
      .join('')
    get('spLegend').hidden = !visible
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
  viewer.addEventListener('change', (e) => {
    const el = e.target as HTMLSelectElement
    if (el.id === 'elCircuit') changeCircuit(el.value)
    else if (el.id === 'elItem') item = el.value
    else return
    draw()
  })
  viewer.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement
    if (el.id === 'elTime') index = Number(el.value)
    else if (el.id === 'elElapsed') {
      options.elapsedHours = Number(el.value) / steps
      recalculate()
    } else return
    draw()
  })
  viewer.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-do],[data-item]')
    if (!el) return
    const action = el.dataset.do ?? ''
    if (el.dataset.item) {
      const id = el.dataset.item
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
  })
  draw()
  loading.hidden = true
  return scene.dispose
}
