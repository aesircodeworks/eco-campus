import { planOverlay } from './plan'
import {
  ArrowUpDown,
  Box,
  CircleDashed,
  CircleDot,
  Columns3,
  Cuboid,
  Eye,
  EyeOff,
  Layers2,
  MoveUpRight,
  Orbit,
  PanelTop,
  RectangleVertical,
  Trees,
  createElement,
  type IconNode,
} from 'lucide'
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
const icon = (glyph: IconNode) => createElement(glyph)
const glyphs: Record<Family, IconNode> = {
  columns: Columns3,
  slabs: Layers2,
  core: RectangleVertical,
  beams: CircleDashed,
  tips: MoveUpRight,
  pads: Cuboid,
  reserve: Trees,
  rings: CircleDot,
}
const views: [Mode, string, IconNode][] = [
  ['assembly', 'Assembly', Box],
  ['orbit', 'Floor', Orbit],
  ['plan', 'Plan', PanelTop],
  ['exploded', 'Exploded', ArrowUpDown],
]
const atLevel = (z: number) => (z > 0 ? '+' : '') + z.toFixed(2) + ' m'
export function frameUI(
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
  const overlay = planOverlay(el('labels'), nav)
  const whole = () => nav.mode === 'assembly' || nav.mode === 'exploded'
  const card = el('memberCard')
  const panel = el('framePanel')
  function expand(open: boolean) {
    el('frameToggle').setAttribute('aria-expanded', String(open))
    el('frameBody').hidden = !open
    if (open && actions.compact()) actions.hideFloors()
    actions.redraw()
  }
  el('frameToggle').onclick = () => expand(!!el('frameBody').hidden)
  el('backModel').onclick = actions.close
  const viewButtons = views.map(([mode, name, glyph]) => {
    const b = document.createElement('button')
    b.id = 'frame-' + mode
    b.append(icon(glyph), name)
    b.onclick = () => actions.mode(mode)
    el('frameModes').append(b)
    return b
  })
  const levelButtons = plates.map((p, i) => {
    const b = document.createElement('button')
    b.className = 'datum'
    b.id = 'datum-' + p.id
    b.title = 'Inspect ' + p.id
    b.textContent = p.id + '  ' + (p.z ? '+' : '') + p.z + ' m'
    b.onclick = () => actions.choose(i)
    el('labels').append(b)
    return b
  })
  const rows = familyIds.map((k) => {
    const row = document.createElement('div')
    const name = families[k]
    const solo = document.createElement('button')
    solo.id = 'only-' + k
    solo.title = 'Isolate ' + name.toLowerCase()
    solo.setAttribute('aria-label', solo.title)
    const count = document.createElement('small')
    solo.append(icon(glyphs[k]), name, count)
    const eye = document.createElement('button')
    eye.id = 'show-' + k
    eye.setAttribute('aria-label', name + ' visibility')
    eye.setAttribute('role', 'switch')
    row.append(solo, eye)
    el('frameFamilies').append(row)
    solo.onclick = () => {
      state.isolate = state.isolate === k ? null : k
      refresh()
    }
    eye.onclick = () => {
      if (state.isolate) {
        enabled.clear()
        enabled.add(state.isolate)
        state.isolate = null
      }
      if (enabled.has(k)) enabled.delete(k)
      else enabled.add(k)
      refresh()
    }
    return { row, k, solo, eye, count }
  })
  function reset() {
    state.isolate = null
    familyIds.forEach((k) => enabled.add(k))
    state.solid = false
    refresh()
  }
  el('frameReset').onclick = reset
  el('slabFinish').onclick = () => {
    if (state.isolate) state.isolate = null
    enabled.add('slabs')
    state.solid = !state.solid
    refresh()
  }
  function refresh() {
    inspect(null)
    if (actions.compact()) expand(false)
    update()
    actions.redraw()
  }
  for (const bay of frame.traces) {
    el('bay' + bay.level).onclick = () => {
      if (state.trace === bay) return inspect(null)
      reset()
      if (nav.mode !== 'assembly') actions.mode('assembly')
      else nav.home()
      inspect(bay.tip.id, bay)
    }
  }
  function inspect(id: string | null, bay: typeof state.trace = null) {
    state.trace = bay
    for (const t of frame.traces)
      el('bay' + t.level).setAttribute('aria-pressed', String(t === bay))
    const m = id ? frame.index.get(id) : undefined
    actions.redraw()
    state.selected = m?.id ?? ''
    card.hidden = !m
    if (!m) return
    if (actions.compact()) {
      expand(false)
      actions.hideFloors()
    }
    const code = document.createElement('div')
    code.className = 'code'
    code.textContent = m.id + '  /  ' + families[m.family]
    const title = document.createElement('h2')
    title.textContent = m.name
    const desc = document.createElement('p')
    desc.textContent = m.description
    if (bay) {
      title.textContent = bay.level === 1 ? 'East bay' : 'Southwest bay'
      const pad = frame.members.find((m) => bay.ids.has(m.id) && m.family === 'pads')!
      desc.textContent =
        'The slab projects ' +
        projection(m.i)!.length.toFixed(2) +
        ' m past ' +
        plates[m.i - 1].id +
        '. The highlighted beam runs from the façade ring to the edge beam. Follow the column line down to ' +
        pad.id +
        '. This trace shows geometry only.'
    }
    const dl = document.createElement('dl')
    for (const [key, value] of [
      ['Geometry', m.measure],
      ['Top', atLevel(m.top)],
      ['Base', atLevel(m.base)],
    ]) {
      const row = document.createElement('div')
      const dt = document.createElement('dt'),
        dd = document.createElement('dd')
      dt.textContent = key
      dd.textContent = value
      row.append(dt, dd)
      dl.append(row)
    }
    el('memberText').replaceChildren(code, title, dl, desc)
    const b = el('memberLevel')
    b.textContent = whole() ? 'Inspect ' + plates[m.i].id + ' frame' : 'See in assembly'
    b.onclick = () => {
      if (whole()) actions.choose(m.i)
      else actions.mode('assembly')
      inspect(m.id)
    }
  }
  el('closeMember').onclick = () => inspect(null)
  function update() {
    const on = state.active
    el('bayExamples').hidden = !on || !whole()
    panel.hidden = el('frameModes').hidden = el('frameSummary').hidden = !on
    el('modes').hidden = on
    el('structure').setAttribute('aria-pressed', String(on))
    el('structure').title = on ? 'Close Structure (S)' : 'Structure (S)'
    el('viewer').classList.toggle('framing', on)
    if (!on) {
      overlay(false, 0, 0)
      levelButtons.forEach((b) => (b.hidden = true))
      card.hidden = true
      return
    }
    viewButtons.forEach((b, j) => b.setAttribute('aria-pressed', String(nav.mode === views[j][0])))
    const i = nav.level
    const all = whole()
    el('storeyToggle').querySelector('small')!.textContent = all ? 'All' : plates[i].id
    el('floors').classList.toggle('all', all)
    for (const [j, p] of plates.entries())
      el('floor-' + p.id).setAttribute('aria-pressed', String(!all && i === j))
    const members = frame.members.filter((m) => all || m.i === i)
    const available = (k: Family) => members.some((m) => m.family === k)
    if (state.isolate && !available(state.isolate)) state.isolate = null
    if (!familyIds.some((k) => available(k) && enabled.has(k)))
      familyIds.forEach((k) => enabled.add(k))
    const visible = (k: Family) => (state.isolate ? state.isolate === k : enabled.has(k))
    const shown = rows.filter((r) => available(r.k) && visible(r.k))
    for (const { row, k, solo, eye, count } of rows) {
      const n = members.filter((m) => m.family === k).length
      row.hidden = n === 0
      count.textContent = String(n)
      solo.setAttribute('aria-pressed', String(state.isolate === k))
      eye.setAttribute('aria-checked', String(visible(k)))
      eye.replaceChildren(icon(visible(k) ? Eye : EyeOff))
      eye.title = (visible(k) ? 'Hide ' : 'Show ') + families[k].toLowerCase()
      eye.disabled = visible(k) && shown.length === 1
    }
    el('slabFinish').setAttribute('aria-pressed', String(state.solid))
    const ext = projection(i)
    el('frameKey').hidden =
      nav.mode !== 'plan' || !!state.isolate || !enabled.has(i ? 'slabs' : 'reserve')
    el('frameKey').textContent = i ? plates[i - 1].id + ' outline below' : 'Study radius'
    el('frameSummary').textContent = all
      ? nav.mode === 'exploded'
        ? '8 m display gaps · true level labels'
        : '5 plates · 20 m rise'
      : !i
        ? 'Foundations · 8 m root reserve'
        : ext?.length
          ? ext.length.toFixed(2) + ' m max beyond ' + plates[i - 1].id
          : 'Inside the ' + plates[i - 1].id + ' outline'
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
