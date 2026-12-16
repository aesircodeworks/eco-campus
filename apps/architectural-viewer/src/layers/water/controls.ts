import {
  createElement,
  Droplets,
  ChevronUp,
  X,
  Play,
  Pause,
  RotateCcw,
  type IconNode,
} from 'lucide'
import {
  balance,
  recover,
  capacity,
  detention,
  bufferCapacity,
  tank,
  initialRain,
  presets,
  zones,
} from '@aesircodeworks/eco-campus/systems/water'
import { views, type WaterView, type waterModel } from './model'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, type XYZ } from '@aesircodeworks/eco-campus/core'
import type { navigation } from '../../navigation/navigation'
import '../../styles/water.css'

const el = (id: string) => document.getElementById(id)!
const icon = (id: string, glyph: IconNode) => el(id).replaceChildren(createElement(glyph))
const pressed = (id: string, v: boolean) => el(id).setAttribute('aria-pressed', String(v))
const text = (id: string, value: string) => (el(id).textContent = value)
const fmt = (value: number) => value.toFixed(2) + ' m³'
const liters = (value: number) => Math.round(value * 1000).toLocaleString('en-US') + ' L'
const keys = Object.keys(views) as WaterView[]
type Tag = [XYZ, string, WaterView?]
export function waterUI(
  model: ReturnType<typeof waterModel>,
  nav: ReturnType<typeof navigation>,
  actions: { compact: () => boolean; close: () => void; draw: () => void; relight: () => void },
) {
  let s = initialRain(),
    view: WaterView = 'system',
    index = 0,
    playing = false
  const panel = el('waterPanel')
  panel.innerHTML = `
 <div class="waterTop">
  <button id="waterFold" aria-controls="waterBody"><i id="waterIcon"></i>Water cycle<span id="waterMini"></span><i id="waterChevron"></i></button>
  <button id="waterClose" title="Close Water" aria-label="Close water study"></button>
 </div>
 <div id="waterBody">
 <div class="waterGroup">
  <select id="waterView" aria-label="Water study view">${keys.map((k, j) => `<option value="${k}">0${j + 1}  ·  ${views[k]}</option>`).join('')}</select>
  <div class="waterTabs" id="waterLevels" role="group" aria-label="Inspect deck">${zones.map((z) => `<button id="water-${z.id}">${z.id}</button>`).join('')}</div>
  <p id="catchmentNote"></p>
 </div>
 <div class="waterGroup">
  <div class="waterRow"><h2>Rainfall</h2><button id="rainReset" title="Restore scenario" aria-label="Restore scenario"></button></div>
  <div class="waterTabs" role="group" aria-label="Rainwater source"><button id="useDeck">Exposed decks</button><button id="useDome">Dome sector</button></div>
  <div class="waterTabs rainEvents" role="group" aria-label="Storm preset">${Object.keys(presets)
    .map((k) => `<button id="rain${k}">${k}</button>`)
    .join('')}</div>
  <label for="rainDepth">Event depth <output id="rainMM"></output></label><input id="rainDepth" type="range" min="0" max="100">
  <label for="initialFill">Starting level <output id="rainStart"></output></label><input id="initialFill" type="range" min="0" max="100">
 </div>
 <div class="waterGroup">
  <div class="waterRow"><h2>Irrigation</h2><label id="holdLabel"><input type="checkbox" id="rainHold">Rain hold</label></div>
  <div class="waterTabs" role="group" aria-label="Enable irrigation zones">${zones.map((z) => `<button id="valve-${z.id}" title="Toggle ${z.id} · ${z.count} beds">${z.id}<small id="demand-${z.id}"></small></button>`).join('')}</div>
  <p id="rainStatus"></p>
 </div>
 <div class="waterGroup" id="surgeControls" hidden>
  <label for="vaultStart">Vault before rain <output id="vaultInitial"></output></label>
  <input id="vaultStart" type="range" min="0" max="100" value="0">
  <label for="dryCycles">Later dry cycles <output id="cycleCount"></output></label>
  <input id="dryCycles" type="range" min="0" max="180" step="1" value="0">
  <p id="pumpNote"></p>
 </div>
 <div class="waterGroup waterTotals" aria-live="polite">
  <div class="waterRow"><h2 id="tankLabel">Tank after use</h2><strong id="tankEnd"></strong></div>
  <div id="waterGauge"><i></i></div>
  <dl><dt>Captured</dt><dd id="rainCapture"></dd><dt>Reused</dt><dd id="rainReuse"></dd><dt>Tank overflow</dt><dd id="rainOverflow"></dd><dt>Into vault</dt><dd id="surgeIn"></dd><dt>Uncontained</dt><dd id="rainExcess"></dd></dl>
  <details id="waterMore"><summary>Event balance · concept only</summary>
   <dl id="waterDetails"></dl><p>One event followed by one watering cycle. No potable supply or infiltration credit.</p>
  </details>
 </div></div>`
  const bar = el('waterBar')
  bar.innerHTML = `<button id="flowPlay"><i id="flowIcon"></i><span id="flowText">Play flow</span></button>
 <button id="flowRain">Rain</button><button id="flowDrip">Reuse</button><button id="flowSpill">Overflow</button>`
  icon('waterIcon', Droplets)
  icon('waterClose', X)
  icon('waterChevron', ChevronUp)
  icon('rainReset', RotateCcw)
  const input = (id: string) => el(id) as HTMLInputElement
  const picker = el('waterView') as HTMLSelectElement
  const callouts: { node: HTMLButtonElement; anchor: XYZ }[] = []
  function labels(tags: Tag[]) {
    el('waterTags').replaceChildren()
    callouts.length = 0
    for (const [anchor, title, target] of tags) {
      const node = document.createElement('button')
      node.className = 'rainTag'
      node.textContent = title
      if (target) node.onclick = () => visit(target)
      else node.disabled = true
      el('waterTags').append(node)
      callouts.push({ node, anchor })
    }
  }
  function position(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const inset = actions.compact() ? 0 : panel.getBoundingClientRect().right
    const boxes: number[][] = []
    for (const { anchor, node } of callouts) {
      const pt = world(...anchor).project(nav.camera)
      const x = (w * (1 + pt.x)) / 2,
        y = (h * (1 - pt.y)) / 2
      node.hidden = false
      node.style.left = x + 'px'
      node.style.top = y + 'px'
      const size = node.offsetWidth / 2
      if (
        x - size < inset + 5 ||
        x + size > w - 7 ||
        y < (actions.compact() ? 147 : 65) ||
        y > h - 60 ||
        boxes.some(([u, v, r]) => Math.abs(u - x) < size + r + 6 && Math.abs(y - v) < 42)
      ) {
        node.hidden = true
      } else boxes.push([x, y, size])
    }
  }
  function fold(expand: boolean) {
    const body = el('waterBody')
    if (!expand && body.contains(document.activeElement))
      el('waterFold').focus({ preventScroll: true })
    body.hidden = !expand
    body.scrollTop = 0
    el('waterFold').setAttribute('aria-expanded', String(expand))
    el('sidebar').scrollTop = 0
  }
  function focus(smooth = true) {
    const p = plates[zones[index].i]
    if (view === 'system') nav.studyView([0, 4, 9], 63, 157, 66, 68, smooth)
    else if (view === 'tank') nav.studyView([-9, 27, -1.54], 63, 162, 8.6, 15.7, smooth)
    else if (view === 'garden') nav.studyView([-18, 32, -1.6], 54, 210, 19, 26, smooth)
    else if (view === 'catch' && s.covered) nav.studyView([0, 16, 16], 60, 111, 80, 105, smooth)
    else
      nav.studyView(
        [p.center[0], p.center[1], p.z],
        18,
        0,
        p.radius * 2.34,
        p.radius * 2.35,
        smooth,
      )
  }
  function refresh() {
    const b = balance(s),
      z = zones[index],
      p = plates[z.i]
    const cycles = view === 'garden' ? +input('dryCycles').value : 0
    const later = recover(b, cycles)
    text('cycleCount', String(cycles))
    const deck = view === 'drip' || (view === 'catch' && !s.covered)
    picker.value = view
    el('waterLevels').hidden = !deck
    pressed('useDeck', !s.covered)
    pressed('useDome', s.covered)
    for (const [k, v] of Object.entries(presets)) pressed('rain' + k, s.mm === v)
    input('rainDepth').value = String(s.mm)
    input('initialFill').value = String(s.fill)
    input('rainHold').checked = s.hold
    input('rainHold').disabled = s.covered
    text('rainMM', s.mm + ' mm')
    text('rainStart', s.fill + '%')
    text('waterMini', Math.round((100 * later.final) / capacity) + '%')
    text('tankEnd', later.final.toFixed(1) + ' / ' + capacity + ' m³')
    el('waterGauge').firstElementChild!.setAttribute(
      'style',
      'width:' + (100 * later.final) / capacity + '%',
    )
    text('rainCapture', fmt(b.captured))
    text('rainReuse', liters(b.reused))
    text('rainOverflow', fmt(b.overflow))
    text('surgeIn', fmt(b.buffered))
    text('rainExcess', fmt(b.excess))
    el('rainExcess').style.color = b.excess > 0 ? 'var(--amber)' : 'var(--green)'
    text('tankLabel', cycles ? 'Cistern after recovery' : 'Tank after use')
    el('surgeControls').hidden = view !== 'garden'
    input('vaultStart').value = String(s.reserve)
    text('vaultInitial', s.reserve + '%')
    text(
      'pumpNote',
      cycles
        ? fmt(later.returned) +
            ' transferred to the cistern · ' +
            fmt(later.used) +
            ' used · ' +
            fmt(later.unmet) +
            ' unmet.'
        : b.excess > 0
          ? 'Emergency discharge required. Reduce the starting fill to test more headroom.'
          : 'Return pump isolated during rain. Transfer later as irrigation frees space.',
    )
    zones.forEach(({ id }, j) => {
      pressed('water-' + id, index === j)
      pressed('valve-' + id, s.enabled[j])
      text('demand-' + id, s.enabled[j] ? liters(b.delivered[j]) : 'Off')
    })
    text(
      'rainStatus',
      !s.enabled.some(Boolean)
        ? 'All zones off.'
        : b.held
          ? 'Paused · ≥ 5 mm on exposed decks.'
          : b.unmet > 0
            ? 'Supply short by ' + liters(b.unmet) + '.'
            : s.covered
              ? 'Sheltered beds · 3 L/m² per cycle.'
              : '3 L/m² per cycle · ' + liters(b.total) + ' requested.',
    )
    el('waterDetails').innerHTML = [
      ['Catchment', b.area.toFixed(1) + ' m²'],
      ['Incident rain', fmt(b.gross)],
      ['Runoff losses', fmt(b.loss)],
      ['First flush', fmt(b.diverted)],
      ['Stored before rain', fmt(b.start)],
      ['Held in gallery', fmt(b.retained)],
      ['Beyond gallery', fmt(b.incoming)],
      ['Vault remaining space', fmt(bufferCapacity - later.stored)],
      ['Unmet demand', liters(b.unmet)],
      [
        'Dry cycles left',
        b.dryDemand
          ? String(Math.floor((later.final + later.stored + later.retained) / b.dryDemand))
          : '—',
      ],
    ]
      .map(([name, value]) => `<dt>${name}</dt><dd>${value}</dd>`)
      .join('')
    const info = {
      system: `${b.area.toFixed(0)} m² · ${s.covered ? 'north dome sector over sheltered decks' : '10 outlets across 3 decks'}. Non-potable reuse for 38 beds.`,
      catch: s.covered
        ? '12° of the north shell feeds the screen. Decks receive no direct rain.'
        : `${z.id} · ${z.catchment.toFixed(1)} m² exposed. Blue traces show the drains above the slab.`,
      tank: `8 × 4 × 1.5 m usable. ${fmt(b.diverted)} diverted before storage.`,
      drip: `${z.id} · ${z.count} beds on ${z.area.toFixed(1)} m². ${liters(b.delivered[index])} supplied this cycle.`,
      garden: `Gallery · ${fmt(later.retained)} of ${fmt(detention)}. Vault · ${fmt(later.stored)} of ${bufferCapacity} m³.`,
    }
    text('catchmentNote', info[view])
    if (view === 'system')
      labels([
        [[-10, 27, -1.1], 'Cistern · ' + Math.round((100 * later.final) / capacity) + '%', 'tank'],
        [[-22, 29.1, 0], 'Detention', 'garden'],
        [
          s.covered ? [-4.5, 27, 0] : [-15, 2, 20.45],
          s.covered ? 'Dome feed' : 'Roof collection',
          'catch',
        ],
        [[22, 7, 5.5], 'Drip zones', 'drip'],
      ])
    if (view === 'tank')
      labels([
        [[-4.5, 27, -0.16], 'Screen'],
        [[-13, 27, -1.05], 'Pump', 'drip'],
        [[-9.2, 28, tank.base + b.final / (tank.width * tank.depth)], fmt(b.final)],
        [[-4.5, 28.6, -1.2], 'First flush'],
        [[-15, 26, -1.84], 'Overflow', 'garden'],
      ])
    if (view === 'garden')
      labels([
        [[-22, 30.9, -2.53], 'Detention · ' + fmt(later.retained)],
        [[-22, 28.1, 0.63], 'Planted cover'],
        [[-17, 35, -4.25 + later.stored / 60], 'Vault · ' + fmt(later.stored)],
        [[-12.9, 33, -1.58], 'Return pump'],
        [[-15.35, 26, -1.85], 'Tank spill', 'tank'],
      ])
    if (view === 'catch' && s.covered)
      labels([
        [[-8, 41, 32], 'D01 · 12° sector'],
        [[-9.7, 59, 0], 'North gutter'],
        [[-5, 27, 0], 'Screen', 'tank'],
      ])
    if (deck) {
      const anchors: Tag[] = [
        [
          [0, 0, p.z],
          z.id +
            ' · ' +
            (view === 'drip'
              ? z.count + ' beds'
              : z.paths.filter((p) => p.kind === 'Outlet').length + ' outlets'),
        ],
      ]
      for (const path of z.paths) {
        if (view === 'drip' && path.kind === 'Drip feed')
          anchors.push([path.points[0], path.target + ' · Feed'])
        if (view === 'catch' && path.kind === 'Outlet') anchors.push([path.points[0], path.source])
      }
      labels(anchors)
    }
    model.update(view, z.i, s, b, playing, cycles)
    pressed('flowPlay', playing)
    icon('flowIcon', playing ? Pause : Play)
    text('flowText', playing ? (model.moving ? 'Pause' : 'No flow') : 'Play flow')
    el('flowPlay').title =
      playing && !model.moving
        ? 'No active flow here. Click to stop playback.'
        : 'Trace the active routes'
    actions.relight()
    actions.draw()
  }
  function visit(next: WaterView) {
    view = next
    if (actions.compact()) fold(false)
    refresh()
    focus()
  }
  el('waterFold').onclick = () => fold(!!el('waterBody').hidden)
  el('waterClose').onclick = actions.close
  picker.onchange = () => visit(picker.value as WaterView)
  el('flowPlay').onclick = () => {
    playing = !playing
    refresh()
  }
  el('flowRain').onclick = () => visit('catch')
  el('flowDrip').onclick = () => visit('drip')
  el('flowSpill').onclick = () => visit('garden')
  el('rainReset').onclick = () => {
    input('dryCycles').value = '0'
    s = initialRain()
    playing = false
    ;(el('waterMore') as HTMLDetailsElement).open = false
    refresh()
    focus()
  }
  for (const covered of [false, true])
    el(covered ? 'useDome' : 'useDeck').onclick = () => {
      s.covered = covered
      refresh()
      if (view === 'catch') focus()
    }
  for (const [k, v] of Object.entries(presets))
    el('rain' + k).onclick = () => {
      s.mm = v
      refresh()
    }
  input('rainDepth').oninput = () => {
    s.mm = +input('rainDepth').value
    refresh()
  }
  input('dryCycles').oninput = refresh
  input('vaultStart').oninput = () => {
    s.reserve = +input('vaultStart').value
    refresh()
  }
  input('initialFill').oninput = () => {
    s.fill = +input('initialFill').value
    refresh()
  }
  input('rainHold').onchange = () => {
    s.hold = input('rainHold').checked
    refresh()
  }
  zones.forEach(({ id }, j) => {
    el('valve-' + id).onclick = () => {
      s.enabled[j] = !s.enabled[j]
      refresh()
    }
    el('water-' + id).onclick = () => {
      index = j
      visit(view)
    }
  })
  function show(active: boolean) {
    panel.hidden = bar.hidden = el('waterTags').hidden = !active
    model.root.visible = active
    pressed('water', active)
    if (active) {
      view = 'system'
      fold(!actions.compact())
      refresh()
    } else playing = false
  }
  return {
    show,
    position,
    fold,
    focus,
    get exportView() {
      return (
        view + (view === 'drip' || (view === 'catch' && !s.covered) ? '-' + zones[index].id : '')
      )
    },
    tick(dt: number) {
      if (model.root.visible && playing && model.moving) {
        model.tick(dt)
        actions.draw()
      }
    },
  }
}
