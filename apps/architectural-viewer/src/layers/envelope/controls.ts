import {
  ArrowUpRight,
  Columns3,
  createElement,
  PanelTop,
  PanelsTopLeft,
  Trees,
  type IconNode,
} from 'lucide'
import type { buildEnvelope } from '@aesircodeworks/eco-campus/architecture'
import type { navigation } from '../../navigation/navigation'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates } from '@aesircodeworks/eco-campus/core'

const el = (id: string) => document.getElementById(id)!
type Study = ReturnType<typeof buildEnvelope>
type Portal = Study['doors'][number]
export function envelopeUI(
  study: Study,
  nav: ReturnType<typeof navigation>,
  actions: {
    compact: () => boolean
    refresh: () => void
    walk: () => void
    close: () => void
  },
) {
  const { state, doors } = study
  const card = el('doorCard')
  const panel = el('envelopePanel')
  const terraces = el('terraces') as HTMLSelectElement
  const parts: [keyof Omit<typeof state, 'cut'>, string, IconNode][] = [
    ['glass', 'Glazing', PanelTop],
    ['frames', 'Frames & mullions', Columns3],
    ['shades', 'Sunshades', PanelsTopLeft],
    ['tree', 'Central tree', Trees],
  ]
  let selected: Portal | undefined
  const switches = parts.map(([key, title, glyph]) => {
    const b = document.createElement('button')
    b.id = 'skin-' + key
    b.setAttribute('role', 'switch')
    const sw = document.createElement('span')
    sw.className = 'switch'
    b.append(createElement(glyph), title, sw)
    b.onclick = () => {
      state[key] = !state[key]
      refresh()
    }
    el('skinParts').append(b)
    return { b, key }
  })
  function expand(open: boolean) {
    el('envelopeToggle').setAttribute('aria-expanded', String(open))
    el('envelopeBody').hidden = !open
  }
  el('envelopeToggle').onclick = () => expand(!!el('envelopeBody').hidden)
  el('returnInside').onclick = actions.close
  const links = doors
    .filter((d) => !d.door.spec.floor)
    .map((item) => {
      const { id, name } = item.door.spec
      const b = document.createElement('button')
      b.id = 'entry-' + id
      const code = document.createElement('span')
      code.textContent = id
      b.append(code, name, createElement(ArrowUpRight))
      b.onclick = () => inspect(item)
      el('entryList').append(b)
      return { b, item }
    })
  for (const item of doors) {
    const d = item.door.spec
    if (d.floor) terraces.add(new Option(plates[d.floor].id + ' · ' + d.name, d.id))
  }
  terraces.onchange = () => {
    inspect(doors.find((d) => d.door.spec.id === terraces.value))
    terraces.blur()
  }
  const pin = document.createElement('button')
  pin.id = 'entryPin'
  pin.className = 'tag'
  pin.hidden = true
  el('labels').append(pin)
  function refresh() {
    for (const { b, key } of switches) b.setAttribute('aria-checked', String(state[key]))
    for (const { b, item } of links) b.setAttribute('aria-pressed', String(selected === item))
    el('skinFull').setAttribute('aria-pressed', String(!state.cut))
    el('skinCut').setAttribute('aria-pressed', String(state.cut))
    card.hidden = !selected
    const d = selected?.door.spec
    terraces.value = d?.floor ? d.id : ''
    if (d) {
      el('doorCode').textContent =
        plates[d.floor].id + '   /   ' + d.id + '    ·    ' + (d.floor ? 'Telescopic' : 'Sliding')
      el('doorName').textContent = d.name
      el('doorSize').textContent = d.clear.toFixed(2) + ' × ' + d.height.toFixed(2) + ' m clear'
    }
    actions.refresh()
  }
  function inspect(item?: Portal) {
    if (selected && selected !== item) selected.door.close()
    selected = item
    if (item) {
      state.cut = false
      state.glass = state.frames = true
      nav.doorView(item.door.spec)
    } else nav.home()
    if (actions.compact()) expand(false)
    refresh()
  }
  function view(cut: boolean) {
    state.cut = cut
    if (selected) inspect()
    else refresh()
    if (actions.compact()) expand(false)
  }
  el('skinFull').onclick = () => view(false)
  el('skinCut').onclick = () => view(true)
  el('closeDoor').onclick = () => inspect()
  function operate() {
    if (!selected) return
    const d = selected.door
    state.frames = state.glass = true
    if (d.requested) d.close()
    else d.open()
    refresh()
  }
  el('operateDoor').onclick = operate
  el('walkDoor').onclick = () => {
    if (!selected) return
    const d = selected.door.spec
    actions.walk()
    nav.walkAtDoor(d)
  }
  function update(active: boolean) {
    el('envelope').setAttribute('aria-pressed', String(active))
    panel.hidden = !active
    pin.hidden = true
    selected?.door.close()
    selected = undefined
    state.cut = false
    expand(!actions.compact())
    refresh()
  }
  function position(canvas: HTMLCanvasElement) {
    if (selected) {
      const { door } = selected
      const status = el('doorStatus')
      if (status.textContent !== door.state) status.textContent = door.state
      const button = el('operateDoor')
      const text = door.requested ? 'Close doors' : 'Open doors'
      if (button.textContent !== text) button.textContent = text
    }
    const front = links.find(({ item }) => Math.cos(item.door.spec.angle - nav.northAngle()) > 0.71)
    pin.hidden = true
    if (!front || selected || state.cut || actions.compact() || nav.state().phi < 1.05) return
    const d = front.item.door.spec
    const v = world(...d.at(0, -2), 3.25).project(nav.camera)
    const x = ((v.x + 1) * canvas.clientWidth) / 2,
      y = ((1 - v.y) * canvas.clientHeight) / 2 - 16
    if (
      x < panel.getBoundingClientRect().right + 85 ||
      x > canvas.clientWidth - 115 ||
      y < 48 ||
      y > canvas.clientHeight - 65
    )
      return
    pin.hidden = false
    pin.textContent = d.name
    pin.style.left = x + 'px'
    pin.style.top = y + 'px'
    pin.onclick = () => inspect(front.item)
  }
  function pick(item?: Portal) {
    if (!item) return
    if (item === selected) operate()
    else inspect(item)
  }
  return {
    expand,
    update,
    inspect,
    position,
    pick,
    get detail() {
      return !!selected
    },
  }
}
