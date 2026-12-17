import { type Controls, Control } from '@/components/Controls'
import { planOverlay } from './plan'
import {
  CircleDashed,
  CircleDot,
  Columns3,
  Cuboid,
  Eye,
  EyeOff,
  Layers2,
  MoveUpRight,
  RectangleVertical,
  Trees,
  type LucideIcon,
} from 'lucide-react'
import {
  families,
  familyIds,
  projection,
  type Family,
} from '@aesircodeworks/eco-campus/architecture'
import type { buildStudy } from '@aesircodeworks/eco-campus/architecture'
import type { navigation } from '../../navigation/navigation'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, type Mode } from '@aesircodeworks/eco-campus/core'

const el = (id: string) => document.getElementById(id)!
const glyphs: Record<Family, LucideIcon> = {
  columns: Columns3,
  slabs: Layers2,
  core: RectangleVertical,
  beams: CircleDashed,
  tips: MoveUpRight,
  pads: Cuboid,
  reserve: Trees,
  rings: CircleDot,
}
const atLevel = (z: number) => (z > 0 ? '+' : '') + z.toFixed(2) + ' m'
export function frameUI(
  ui: Controls,
  frame: ReturnType<typeof buildStudy>,
  nav: ReturnType<typeof navigation>,
  actions: {
    choose: (i: number) => void
    mode: (m: Mode) => void
    redraw: () => void
    close: () => void
    compact: () => boolean
    hideFloors: () => void
  },
) {
  const { state, enabled } = frame
  const overlay = planOverlay(ui, nav)
  const whole = () => nav.mode === 'assembly' || nav.mode === 'exploded'
  const card = el('memberCard')
  function expand(open: boolean) {
    ui.set('frameToggle', { expanded: open })
    ui.show('frameBody', open)
    if (open && actions.compact()) actions.hideFloors()
    actions.redraw()
  }
  ui.click('frameToggle', () => expand(!!ui.get('frameBody').hidden))
  ui.click('backModel', actions.close)
  const levelButtons: HTMLButtonElement[] = []
  ui.content(
    'datum',
    plates.map((p, i) => (
      <Control
        className="datum"
        id={'datum-' + p.id}
        key={p.id}
        ref={(b) => {
          if (b) {
            levelButtons[i] = b
            actions.redraw()
          }
        }}
        title={'Inspect ' + p.id}
        hidden
        onClick={() => actions.choose(i)}
      >
        {p.id} {p.z ? '+' : ''}
        {p.z} m
      </Control>
    )),
  )
  function isolate(k: Family) {
    state.isolate = state.isolate === k ? null : k
    refresh()
  }
  function toggle(k: Family) {
    if (state.isolate) {
      enabled.clear()
      enabled.add(state.isolate)
      state.isolate = null
    }
    if (enabled.has(k)) enabled.delete(k)
    else enabled.add(k)
    refresh()
  }
  function reset() {
    state.isolate = null
    familyIds.forEach((k) => enabled.add(k))
    state.solid = false
    refresh()
  }
  ui.click('frameReset', reset)
  ui.click('slabFinish', () => {
    if (state.isolate) state.isolate = null
    enabled.add('slabs')
    state.solid = !state.solid
    refresh()
  })
  function refresh() {
    inspect(null)
    if (actions.compact()) expand(false)
    update()
    actions.redraw()
  }
  for (const bay of frame.traces) {
    ui.click('bay' + bay.level, () => {
      if (state.trace === bay) return inspect(null)
      reset()
      if (nav.mode !== 'assembly') actions.mode('assembly')
      else nav.home()
      inspect(bay.tip.id, bay)
    })
  }
  function inspect(id: string | null, bay: typeof state.trace = null) {
    state.trace = bay
    for (const t of frame.traces) ui.set('bay' + t.level, { pressed: t === bay })
    const m = id ? frame.index.get(id) : undefined
    actions.redraw()
    state.selected = m?.id ?? ''
    ui.show('memberCard', !!m)
    if (!m) return
    if (actions.compact()) {
      expand(false)
      actions.hideFloors()
    }
    let title = m.name,
      desc = m.description
    if (bay) {
      title = bay.level === 1 ? 'East bay' : 'Southwest bay'
      const pad = frame.members.find((m) => bay.ids.has(m.id) && m.family === 'pads')!
      desc =
        'The slab projects ' +
        projection(m.i)!.length.toFixed(2) +
        ' m past ' +
        plates[m.i - 1].id +
        '. The highlighted beam runs from the façade ring to the edge beam. Follow the column line down to ' +
        pad.id +
        '. This trace shows geometry only.'
    }
    ui.content(
      'memberText',
      <>
        <div className="code">
          {m.id} / {families[m.family]}
        </div>
        <h2>{title}</h2>
        <dl>
          {[
            ['Geometry', m.measure],
            ['Top', atLevel(m.top)],
            ['Base', atLevel(m.base)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p>{desc}</p>
      </>,
    )
    ui.content('memberLevel', whole() ? 'Inspect ' + plates[m.i].id + ' frame' : 'See in assembly')
    const b = el('memberLevel')
    ui.click(b.id, () => {
      if (whole()) actions.choose(m.i)
      else actions.mode('assembly')
      inspect(m.id)
    })
  }
  ui.click('closeMember', () => inspect(null))
  function update() {
    const on = state.active
    ui.set('bayExamples', { hidden: !on || !whole() })
    ui.show('framePanel', on)
    ui.show('frameSummary', on)
    el('viewer').classList.toggle('framing', on)
    if (!on) {
      overlay(false, 0, 0)
      levelButtons.forEach((b) => (b.hidden = true))
      ui.set('memberCard', { hidden: true })
      return
    }
    const i = nav.level
    const all = whole()
    ui.content('floorName', all ? 'All' : plates[i].id)
    el('floors').classList.toggle('all', all)
    for (const [j, p] of plates.entries()) ui.set('floor-' + p.id, { pressed: !all && i === j })
    const members = frame.members.filter((m) => all || m.i === i)
    const available = (k: Family) => members.some((m) => m.family === k)
    if (state.isolate && !available(state.isolate)) state.isolate = null
    if (!familyIds.some((k) => available(k) && enabled.has(k)))
      familyIds.forEach((k) => enabled.add(k))
    const visible = (k: Family) => (state.isolate ? state.isolate === k : enabled.has(k))
    const shown = familyIds.filter((k) => available(k) && visible(k))
    ui.content(
      'frameFamilies',
      familyIds.map((k) => {
        const count = members.filter((m) => m.family === k).length
        const name = families[k],
          Icon = glyphs[k],
          title = 'Isolate ' + name.toLowerCase(),
          on = visible(k)
        return (
          <div hidden={count === 0} key={k}>
            <Control
              id={'only-' + k}
              title={title}
              aria-label={title}
              aria-pressed={state.isolate === k}
              onClick={() => isolate(k)}
            >
              <Icon />
              {name}
              <small>{count}</small>
            </Control>
            <Control
              id={'show-' + k}
              aria-label={name + ' visibility'}
              role="switch"
              aria-checked={on}
              title={(on ? 'Hide ' : 'Show ') + name.toLowerCase()}
              disabled={on && shown.length === 1}
              onClick={() => toggle(k)}
            >
              {on ? <Eye /> : <EyeOff />}
            </Control>
          </div>
        )
      }),
    )
    ui.set('slabFinish', { pressed: state.solid })
    const ext = projection(i)
    ui.set('frameKey', {
      hidden: nav.mode !== 'plan' || !!state.isolate || !enabled.has(i ? 'slabs' : 'reserve'),
    })
    ui.content('frameKey', i ? plates[i - 1].id + ' outline below' : 'Study radius')
    ui.content(
      'frameSummary',
      all
        ? nav.mode === 'exploded'
          ? '8 m display gaps · true level labels'
          : '5 plates · 20 m rise'
        : !i
          ? 'Foundations · 8 m root reserve'
          : ext?.length
            ? ext.length.toFixed(2) + ' m max beyond ' + plates[i - 1].id
            : 'Inside the ' + plates[i - 1].id + ' outline',
    )
  }
  function position(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const theta = nav.northAngle()
    const guide = !state.isolate && enabled.has(nav.level ? 'slabs' : 'reserve')
    overlay(nav.mode === 'plan' && guide && nav.controls.getPolarAngle() < 0.001, w, h)
    levelButtons.forEach((button, i) => {
      const p = plates[i]
      button.hidden =
        !whole() || actions.compact() || !card.hidden || !!state.isolate || !enabled.has('slabs')
      if (button.hidden) return
      const pt = world(
        p.center[0] + p.radius * Math.cos(theta),
        p.center[1] + p.radius * Math.sin(theta),
        frame.decks[i].position.z,
      ).project(nav.camera)
      const x = ((pt.x + 1) * w) / 2,
        y = ((1 - pt.y) * h) / 2
      button.hidden =
        x < 265 || x > w - 110 || y < 22 || y > h - 46 || (x > w - 180 && (y < 120 || y > h - 240))
      button.style.left = x + 'px'
      button.style.top = y + 'px'
    })
  }
  return { update, expand, position, inspect, reset }
}
