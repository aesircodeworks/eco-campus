import { type Controls, Control, LayerSwitch } from '@/components/Controls'
import { Armchair, Droplets, Layers, Sprout, Waves } from 'lucide-react'
import type { outdoorStudy } from '@aesircodeworks/eco-campus/landscape'
import type { navigation } from '../../navigation/navigation'
import { decks, beds, bedStats } from '@aesircodeworks/eco-campus/landscape'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates } from '@aesircodeworks/eco-campus/core'

const el = (id: string) => document.getElementById(id)!
type Focus = {
  id: string
  title: string
  x: number
  y: number
  angle: number
  size: number
  note?: string
  walk: () => void
}
export function outdoorUI(
  ui: Controls,
  study: ReturnType<typeof outdoorStudy>,
  nav: ReturnType<typeof navigation>,
  actions: {
    compact: () => boolean
    refresh: () => void
    walk: () => void
  },
) {
  const { state } = study
  const directory = el('deckPlaces') as HTMLSelectElement
  let places: Focus[] = []
  let focus: Focus | undefined
  const pins = el('deckPins')
  for (const i of decks) ui.click('deck-' + plates[i].id, () => choose(i))
  function expand(open: boolean) {
    ui.set('deckToggle', { expanded: open })
    ui.show('deckBody', open)
  }
  ui.click('deckToggle', () => expand(!!ui.get('deckBody').hidden))
  const options = [
    ['planting', 'Vegetation', Sprout],
    ['beds', 'Planting beds', Layers],
    ['furniture', 'Furniture', Armchair],
    ['drainage', 'Drainage', Waves],
    ['irrigation', 'Drip irrigation', Droplets],
  ] as const
  ui.content(
    'deckParts',
    options.map(([key, name, Icon]) => (
      <LayerSwitch
        key={key}
        id={'deck-' + key}
        icon={Icon}
        onClick={() => {
          state[key] = !state[key]
          if (key === 'beds' && !state.beds) state.planting = false
          if (key === 'planting' && state.planting) state.beds = true
          refresh()
        }}
      >
        {name}
      </LayerSwitch>
    )),
  )
  function refresh() {
    for (const i of decks) ui.pressed('deck-' + plates[i].id, nav.level === i)
    for (const [key] of options) ui.set('deck-' + key, { checked: state[key] })
    ui.set('deckPlan', { pressed: state.plan })
    ui.set('deckOrbit', { pressed: !state.plan })
    const w = study.water.find((w) => w.i === nav.level)!
    const count = beds.filter((b) => b.floor === nav.level).length
    ui.content(
      'deckTitle',
      nav.level === 4 ? 'Roof garden' : nav.level === 1 ? 'Coworking terrace' : 'Review terraces',
    )
    ui.content(
      'deckSummary',
      count +
        ' beds  ·  +' +
        plates[nav.level].z +
        ' m  ·  ' +
        (nav.level === 4 ? 'Stairs only' : '3 doors'),
    )
    ui.show('drainKey', state.drainage)
    ui.content('drainKey', w.drains.length + ' storm outlets · 0.5% channel fall')
    ui.show('dripKey', state.irrigation)
    ui.content('dripKey', 'Separate supply · ' + count + ' drip lines')
    ui.set('waterNote', { hidden: !state.drainage && !state.irrigation })
    ui.set('deckPlaces', { value: focus?.id ?? '' })
    ui.set('bedNote', { hidden: !focus?.note })
    ui.content('bedNote', focus?.note ?? '')
    ui.content('deckPins', null)
    if (!focus) {
      const tags = state.drainage
        ? places.filter((p) => p.id.includes('-RW'))
        : places.filter(
            (p) =>
              p.title.startsWith('Lookout') ||
              (nav.level === 1 && p.id.startsWith('D')) ||
              (nav.level === 2 && p.id.startsWith('zone-')),
          )
      ui.content(
        'deckPins',
        tags.map((p) => (
          <Control
            className={'tag deckTag' + (state.drainage ? ' waterTag' : '')}
            data-x={p.x}
            data-y={p.y}
            key={p.id}
            onClick={() => inspect(p)}
          >
            {p.title}
          </Control>
        )),
      )
    }
    actions.refresh()
  }
  function inspect(p?: Focus, smooth = true) {
    focus = p
    if (p?.id.includes('-RW')) state.drainage = true
    if (p?.id.startsWith('B')) state.beds = true
    refresh()
    nav.deckView(state.plan, p, smooth)
    if (actions.compact()) expand(false)
  }
  function choose(i: number, smooth = true) {
    nav.choose(i)
    places = study.zones
      .filter((z) => z.floor === i)
      .map((z) => ({
        id: z.id,
        title: z.title,
        x: z.x,
        y: z.y,
        angle: z.angle,
        size: i === 4 ? 10.4 : i === 1 ? 14 : 12,
        walk: () => nav.walkHome(z),
      }))
    for (const d of entrances.filter((d) => d.floor === i)) {
      const [x, y] = d.at(0, -1.3)
      places.push({
        id: d.id,
        title: d.id + ' · ' + d.name,
        x,
        y,
        angle: Math.atan2(y, x),
        size: 10,
        walk: () => nav.walkAtDoor(d),
      })
    }
    const w = study.water.find((w) => w.i === i)!
    function detail(
      id: string,
      title: string,
      x: number,
      y: number,
      size: number,
      note: string,
    ): Focus {
      const angle = Math.atan2(y, x)
      const eye = study.viewpoint(i, angle)
      return {
        id,
        title,
        x,
        y,
        angle,
        size,
        note,
        walk: () => {
          nav.guide({ ...eye, yaw: Math.atan2(x - eye.x, y - eye.y), pitch: -0.16 }, i, 65)
          nav.release()
        },
      }
    }
    const rows = beds
      .filter((b) => b.floor === i)
      .map((b) => {
        const { at, area, seatLength } = bedStats(b)
        const route = w.paths.find((p) => p.source === b.id)!
        const seat = b.seat ? ' · ' + seatLength.toFixed(1) + ' m bench' : ''
        return detail(
          b.id,
          b.id + (b.island ? ' · Island' : ' · Perimeter'),
          ...at,
          i === 4 ? 10 : 12,
          area.toFixed(1) + ' m² bed' + seat + ' · Drains to ' + route.target,
        )
      })
    const outlets = w.drains.map((d) =>
      detail(
        d.id,
        d.id,
        d.point[0],
        d.point[1],
        10,
        'Proposed storm connection · ' +
          w.paths.filter((p) => p.kind === 'Bed drain' && p.target === d.id).length +
          ' beds',
      ),
    )
    ui.content(
      'deckPlaces',
      <>
        <option value="">All areas</option>
        {(
          [
            ['Places', places],
            ['Planting beds', rows],
            ['Drainage outlets', outlets],
          ] as const
        ).map(([label, list]) => (
          <optgroup key={label} label={label}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </optgroup>
        ))}
      </>,
    )
    places.push(...rows, ...outlets)
    inspect(undefined, smooth)
  }
  function update(active: boolean) {
    ui.show('deckPanel', active)
    ui.show('deckPins', active)
    if (!active) return
    state.plan = false
    expand(!actions.compact())
    choose(decks.includes(nav.level) ? nav.level : 4, false)
  }
  ui.change('deckPlaces', (value) => {
    inspect(places.find((p) => p.id === value))
    directory.blur()
  })
  ui.click('deckPlan', () => {
    state.plan = true
    inspect(focus)
  })
  ui.click('deckOrbit', () => {
    state.plan = false
    inspect(focus)
  })
  ui.click('deckWalk', () => {
    const p = focus ?? (nav.level === 4 ? undefined : places[0])
    actions.walk()
    if (p) p.walk()
  })
  ui.click('deckReset', () => inspect())
  function position(canvas: HTMLCanvasElement) {
    const occupied: { x: number; y: number }[] = []
    const left = actions.compact() ? 0 : el('deckPanel').getBoundingClientRect().right
    for (const b of pins.querySelectorAll('button')) {
      const a = world(Number(b.dataset.x), Number(b.dataset.y), plates[nav.level].z + 0.96).project(
        nav.camera,
      )
      const x = ((a.x + 1) * canvas.clientWidth) / 2,
        y = ((1 - a.y) * canvas.clientHeight) / 2 - 17
      const margin = state.drainage ? 45 : 73
      b.hidden =
        x < left + margin ||
        x > canvas.clientWidth - margin ||
        y < 48 ||
        y > canvas.clientHeight - 64 ||
        occupied.some((p) => Math.abs(p.x - x) < 2 * margin && Math.abs(p.y - y) < 47)
      if (b.hidden) continue
      occupied.push({ x, y })
      b.style.left = x + 'px'
      b.style.top = y + 'px'
    }
  }
  function pick(id: string | null) {
    const place = places.find((p) => p.id === id)
    if (place) inspect(place)
  }
  return {
    update,
    expand,
    position,
    pick,
    accepts: (id: string | null) => places.some((p) => p.id === id),
    reset: () => inspect(),
    get focused() {
      return !!focus
    },
  }
}
