import { StudyHeader } from '@/components/Study'
import { Fragment } from 'react'
import { Panel, Control, type Controls, Input, NativeSelect, Readout } from '@/components/Controls'
import { Droplets, ChevronUp, Play, Pause, RotateCcw, type LucideIcon } from 'lucide-react'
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

const el = (id: string) => document.getElementById(id)!
const fmt = (value: number) => value.toFixed(2) + ' m³'
const liters = (value: number) => Math.round(value * 1000).toLocaleString('en-US') + ' L'
const keys = Object.keys(views) as WaterView[]
type Tag = [XYZ, string, WaterView?]
export function WaterPanel() {
  return (
    <>
      <StudyHeader prefix="water" className="waterTop" title="water study">
        <i id="waterIcon">
          <Droplets />
        </i>
        Water cycle
        <span id="waterMini">
          <Readout name="waterMini" />
        </span>
        <i id="waterChevron">
          <ChevronUp />
        </i>
      </StudyHeader>
      <Panel id="waterBody">
        <div className="waterGroup">
          <NativeSelect id="waterView" aria-label="Water study view">
            {keys.map((k, j) => (
              <option key={j} value={k}>
                0{j + 1} · {views[k]}
              </option>
            ))}
          </NativeSelect>
          <Panel className="waterTabs" id="waterLevels" role="group" aria-label="Inspect deck">
            {zones.map((z, index) => (
              <Control key={index} id={`water-${z.id}`}>
                {z.id}
              </Control>
            ))}
          </Panel>
          <p id="catchmentNote">
            <Readout name="catchmentNote" />
          </p>
        </div>
        <div className="waterGroup">
          <div className="waterRow">
            <h2>Rainfall</h2>
            <Control id="rainReset" title="Restore scenario" aria-label="Restore scenario" />
          </div>
          <div className="waterTabs" role="group" aria-label="Rainwater source">
            <Control id="useDeck">Exposed decks</Control>
            <Control id="useDome">Dome sector</Control>
          </div>
          <div className="waterTabs rainEvents" role="group" aria-label="Storm preset">
            {Object.keys(presets).map((k) => (
              <Control key={k} id={`rain${k}`}>
                {k}
              </Control>
            ))}
          </div>
          <label htmlFor="rainDepth">
            Event depth{' '}
            <output id="rainMM">
              <Readout name="rainMM" />
            </output>
          </label>
          <Input id="rainDepth" type="range" min="0" max="100" />
          <label htmlFor="initialFill">
            Starting level{' '}
            <output id="rainStart">
              <Readout name="rainStart" />
            </output>
          </label>
          <Input id="initialFill" type="range" min="0" max="100" />
        </div>
        <div className="waterGroup">
          <div className="waterRow">
            <h2>Irrigation</h2>
            <label id="holdLabel">
              <Input type="checkbox" id="rainHold" />
              Rain hold
            </label>
          </div>
          <div className="waterTabs" role="group" aria-label="Enable irrigation zones">
            {zones.map((z, index) => (
              <Control key={index} id={`valve-${z.id}`} title={`Toggle ${z.id} · ${z.count} beds`}>
                {z.id}
                <small id={`demand-${z.id}`}>
                  <Readout name={`demand-${z.id}`} />
                </small>
              </Control>
            ))}
          </div>
          <p id="rainStatus">
            <Readout name="rainStatus" />
          </p>
        </div>
        <Panel className="waterGroup" id="surgeControls" hidden>
          <label htmlFor="vaultStart">
            Vault before rain{' '}
            <output id="vaultInitial">
              <Readout name="vaultInitial" />
            </output>
          </label>
          <Input id="vaultStart" type="range" min="0" max="100" defaultValue="0" />
          <label htmlFor="dryCycles">
            Later dry cycles{' '}
            <output id="cycleCount">
              <Readout name="cycleCount" />
            </output>
          </label>
          <Input id="dryCycles" type="range" min="0" max="180" step="1" defaultValue="0" />
          <p id="pumpNote">
            <Readout name="pumpNote" />
          </p>
        </Panel>
        <div className="waterGroup waterTotals" aria-live="polite">
          <div className="waterRow">
            <h2 id="tankLabel">
              <Readout name="tankLabel">Tank after use</Readout>
            </h2>
            <strong id="tankEnd">
              <Readout name="tankEnd" />
            </strong>
          </div>
          <div id="waterGauge">
            <i></i>
          </div>
          <dl>
            <dt>Captured</dt>
            <dd id="rainCapture">
              <Readout name="rainCapture" />
            </dd>
            <dt>Reused</dt>
            <dd id="rainReuse">
              <Readout name="rainReuse" />
            </dd>
            <dt>Tank overflow</dt>
            <dd id="rainOverflow">
              <Readout name="rainOverflow" />
            </dd>
            <dt>Into vault</dt>
            <dd id="surgeIn">
              <Readout name="surgeIn" />
            </dd>
            <dt>Uncontained</dt>
            <dd id="rainExcess">
              <Readout name="rainExcess" />
            </dd>
          </dl>
          <details id="waterMore">
            <summary>Event balance · concept only</summary>
            <dl id="waterDetails">
              <Readout name="waterDetails" />
            </dl>
            <p>
              One event followed by one watering cycle. No potable supply or infiltration credit.
            </p>
          </details>
        </div>
      </Panel>
    </>
  )
}
export function WaterBar() {
  return (
    <>
      <Control id="flowPlay">
        <i id="flowIcon">
          <Readout name="flowIcon" />
        </i>
        <span id="flowText">
          <Readout name="flowText">Play flow</Readout>
        </span>
      </Control>
      <Control id="flowRain">Rain</Control>
      <Control id="flowDrip">Reuse</Control>
      <Control id="flowSpill">Overflow</Control>
    </>
  )
}
export function waterUI(
  ui: Controls,
  model: ReturnType<typeof waterModel>,
  nav: ReturnType<typeof navigation>,
  actions: { compact: () => boolean; close: () => void; draw: () => void; relight: () => void },
) {
  const text = ui.content,
    pressed = ui.pressed,
    icon = (id: string, Icon: LucideIcon) => ui.content(id, <Icon />)

  let s = initialRain(),
    view: WaterView = 'system',
    index = 0,
    playing = false
  const panel = el('waterPanel')

  icon('rainReset', RotateCcw)

  const callouts: { node: HTMLButtonElement; anchor: XYZ }[] = []
  function labels(tags: Tag[]) {
    callouts.length = 0
    ui.content(
      'waterTags',
      tags.map(([anchor, title, target], i) => (
        <Control
          key={i}
          className="rainTag"
          disabled={!target}
          ref={(node) => {
            if (node) {
              callouts[i] = { node, anchor }
              actions.draw()
            }
          }}
          onClick={() => target && visit(target)}
        >
          {title}
        </Control>
      )),
    )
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
    ui.show('waterBody', expand)
    body.scrollTop = 0
    ui.set('waterFold', { expanded: expand })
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
    const cycles = view === 'garden' ? Number(ui.get('dryCycles').value ?? 0) : 0
    const later = recover(b, cycles)
    text('cycleCount', String(cycles))
    const deck = view === 'drip' || (view === 'catch' && !s.covered)
    ui.set('waterView', { value: view })
    ui.show('waterLevels', deck)
    pressed('useDeck', !s.covered)
    pressed('useDome', s.covered)
    for (const [k, v] of Object.entries(presets)) pressed('rain' + k, s.mm === v)
    ui.set('rainDepth', { value: String(s.mm) })
    ui.set('initialFill', { value: String(s.fill) })
    ui.set('rainHold', { checked: s.hold })
    ui.set('rainHold', { disabled: s.covered })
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
    ui.set('surgeControls', { hidden: view !== 'garden' })
    ui.set('vaultStart', { value: String(s.reserve) })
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
    ui.content(
      'waterDetails',
      [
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
      ].map(([name, value], index) => (
        <Fragment key={index}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </Fragment>
      )),
    )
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
    ui.set('flowPlay', {
      title:
        playing && !model.moving
          ? 'No active flow here. Click to stop playback.'
          : 'Trace the active routes',
    })
    actions.relight()
    actions.draw()
  }
  function visit(next: WaterView) {
    view = next
    if (actions.compact()) fold(false)
    refresh()
    focus()
  }
  ui.click('waterFold', () => fold(!!ui.get('waterBody').hidden))
  ui.click('waterClose', actions.close)
  ui.change('waterView', (value) => visit(value as WaterView))
  ui.click('flowPlay', () => {
    playing = !playing
    refresh()
  })
  ui.click('flowRain', () => visit('catch'))
  ui.click('flowDrip', () => visit('drip'))
  ui.click('flowSpill', () => visit('garden'))
  ui.click('rainReset', () => {
    ui.set('dryCycles', { value: '0' })
    s = initialRain()
    playing = false
    ;(el('waterMore') as HTMLDetailsElement).open = false
    refresh()
    focus()
  })
  for (const covered of [false, true])
    ui.click(covered ? 'useDome' : 'useDeck', () => {
      s.covered = covered
      refresh()
      if (view === 'catch') focus()
    })
  for (const [k, v] of Object.entries(presets))
    ui.click('rain' + k, () => {
      s.mm = v
      refresh()
    })
  ui.input('rainDepth', (value) => {
    s.mm = +value
    refresh()
  })
  ui.input('dryCycles', (value) => {
    ui.set('dryCycles', { value })
    refresh()
  })
  ui.input('vaultStart', (value) => {
    s.reserve = +value
    refresh()
  })
  ui.input('initialFill', (value) => {
    s.fill = +value
    refresh()
  })
  ui.change('rainHold', (_, checked) => {
    s.hold = checked
    refresh()
  })
  zones.forEach(({ id }, j) => {
    ui.click('valve-' + id, () => {
      s.enabled[j] = !s.enabled[j]
      refresh()
    })
    ui.click('water-' + id, () => {
      index = j
      visit(view)
    })
  })
  function show(active: boolean) {
    ui.show('waterPanel', active)
    ui.show('waterBar', active)
    ui.show('waterTags', active)
    model.root.visible = active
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
