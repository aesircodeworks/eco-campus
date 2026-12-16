import { type Controls, Control, LayerSwitch } from '@/components/Controls'
import {
  ArrowUpRight,
  Columns3,
  PanelTop,
  PanelsTopLeft,
  Trees,
  type LucideIcon,
} from 'lucide-react'
import type { buildEnvelope } from '@aesircodeworks/eco-campus/architecture'
import type { navigation } from '../../navigation/navigation'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates } from '@aesircodeworks/eco-campus/core'

const el = (id: string) => document.getElementById(id)!
type Study = ReturnType<typeof buildEnvelope>
type Portal = Study['doors'][number]
export function envelopeUI(
  ui: Controls,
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
  const panel = el('envelopePanel')
  const terraces = el('terraces') as HTMLSelectElement
  const parts: [keyof Omit<typeof state, 'cut'>, string, LucideIcon][] = [
    ['glass', 'Glazing', PanelTop],
    ['frames', 'Frames & mullions', Columns3],
    ['shades', 'Sunshades', PanelsTopLeft],
    ['tree', 'Central tree', Trees],
  ]
  let selected: Portal | undefined
  ui.content(
    'skinParts',
    parts.map(([key, title, Icon]) => (
      <LayerSwitch
        key={key}
        id={'skin-' + key}
        icon={Icon}
        onClick={() => {
          state[key] = !state[key]
          refresh()
        }}
      >
        {title}
      </LayerSwitch>
    )),
  )
  function expand(open: boolean) {
    ui.set('envelopeToggle', { expanded: open })
    ui.show('envelopeBody', open)
  }
  ui.click('envelopeToggle', () => expand(!!ui.get('envelopeBody').hidden))
  ui.click('returnInside', actions.close)
  const links = doors.filter((d) => !d.door.spec.floor)
  ui.content(
    'entryList',
    links.map((item) => {
      const { id, name } = item.door.spec
      return (
        <Control key={id} id={'entry-' + id} onClick={() => inspect(item)}>
          <span>{id}</span>
          {name}
          <ArrowUpRight />
        </Control>
      )
    }),
  )
  ui.content(
    'terraces',
    doors.map(({ door: { spec: d } }) =>
      d.floor ? (
        <option key={d.id} value={d.id}>
          {plates[d.floor].id} · {d.name}
        </option>
      ) : null,
    ),
  )
  ui.change('terraces', (value) => {
    inspect(doors.find((d) => d.door.spec.id === value))
    terraces.blur()
  })
  const pin = el('entryPin')
  function refresh() {
    for (const [key] of parts) ui.set('skin-' + key, { checked: state[key] })
    for (const item of links) ui.pressed('entry-' + item.door.spec.id, selected === item)
    ui.set('skinFull', { pressed: !state.cut })
    ui.set('skinCut', { pressed: state.cut })
    ui.show('doorCard', !!selected)
    const d = selected?.door.spec
    ui.set('terraces', { value: d?.floor ? d.id : '' })
    if (d) {
      ui.content(
        'doorCode',
        plates[d.floor].id + '   /   ' + d.id + '    ·    ' + (d.floor ? 'Telescopic' : 'Sliding'),
      )
      ui.content('doorName', d.name)
      ui.content('doorSize', d.clear.toFixed(2) + ' × ' + d.height.toFixed(2) + ' m clear')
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
  ui.click('skinFull', () => view(false))
  ui.click('skinCut', () => view(true))
  ui.click('closeDoor', () => inspect())
  function operate() {
    if (!selected) return
    const d = selected.door
    state.frames = state.glass = true
    if (d.requested) d.close()
    else d.open()
    refresh()
  }
  ui.click('operateDoor', operate)
  ui.click('walkDoor', () => {
    if (!selected) return
    const d = selected.door.spec
    actions.walk()
    nav.walkAtDoor(d)
  })
  function update(active: boolean) {
    ui.show('envelopePanel', active)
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
      ui.content(status.id, door.state)
      const button = el('operateDoor')
      const text = door.requested ? 'Close doors' : 'Open doors'
      ui.content(button.id, text)
    }
    const front = links.find((item) => Math.cos(item.door.spec.angle - nav.northAngle()) > 0.71)
    pin.hidden = true
    if (!front || selected || state.cut || actions.compact() || nav.state().phi < 1.05) return
    const d = front.door.spec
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
    ui.content(pin.id, d.name)
    pin.style.left = x + 'px'
    pin.style.top = y + 'px'
    ui.click(pin.id, () => inspect(front))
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
