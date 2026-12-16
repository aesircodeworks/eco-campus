import { Armchair, createElement, Droplets, Layers, Sprout, Waves } from 'lucide'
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
  const pins = document.createElement('div')
  el('labels').append(pins)
  const views = decks.map((i) => {
    const b = el('deck-' + plates[i].id)
    b.onclick = () => choose(i)
    return { i, b }
  })
  function expand(open: boolean) {
    el('deckToggle').setAttribute('aria-expanded', String(open))
    el('deckBody').hidden = !open
  }
  el('deckToggle').onclick = () => expand(!!el('deckBody').hidden)
  const options = (
    [
      ['planting', 'Vegetation', Sprout],
      ['beds', 'Planting beds', Layers],
      ['furniture', 'Furniture', Armchair],
      ['drainage', 'Drainage', Waves],
      ['irrigation', 'Drip irrigation', Droplets],
    ] as const
  ).map(([key, name, icon]) => {
    const b = document.createElement('button')
    b.id = 'deck-' + key
    b.setAttribute('role', 'switch')
    const sw = document.createElement('span')
    sw.className = 'switch'
    b.append(createElement(icon), name, sw)
    b.onclick = () => {
      state[key] = !state[key]
      if (key === 'beds' && !state.beds) state.planting = false
      if (key === 'planting' && state.planting) state.beds = true
      refresh()
    }
    el('deckParts').append(b)
    return { b, key }
  })
  function refresh() {
    for (const { i, b } of views) b.setAttribute('aria-pressed', String(nav.level === i))
    for (const { b, key } of options) b.setAttribute('aria-checked', String(state[key]))
    el('deckPlan').setAttribute('aria-pressed', String(state.plan))
    el('deckOrbit').setAttribute('aria-pressed', String(!state.plan))
    const w = study.water.find((w) => w.i === nav.level)!
    const count = beds.filter((b) => b.floor === nav.level).length
    el('deckTitle').textContent =
      nav.level === 4 ? 'Roof garden' : nav.level === 1 ? 'Coworking terrace' : 'Review terraces'
    el('deckSummary').textContent =
      count +
      ' beds  ·  +' +
      plates[nav.level].z +
      ' m  ·  ' +
      (nav.level === 4 ? 'Stairs only' : '3 doors')
    el('drainKey').hidden = !state.drainage
    el('drainKey').textContent = w.drains.length + ' storm outlets · 0.5% channel fall'
    el('dripKey').hidden = !state.irrigation
    el('dripKey').textContent = 'Separate supply · ' + count + ' drip lines'
    el('waterNote').hidden = !state.drainage && !state.irrigation
    directory.value = focus?.id ?? ''
    el('bedNote').hidden = !focus?.note
    el('bedNote').textContent = focus?.note ?? ''
    pins.replaceChildren()
    if (!focus) {
      const tags = state.drainage
        ? places.filter((p) => p.id.includes('-RW'))
        : places.filter(
            (p) =>
              p.title.startsWith('Lookout') ||
              (nav.level === 1 && p.id.startsWith('D')) ||
              (nav.level === 2 && p.id.startsWith('zone-')),
          )
      for (const p of tags) {
        const pin = document.createElement('button')
        pin.className = 'tag deckTag' + (state.drainage ? ' waterTag' : '')
        pin.textContent = p.title
        pin.dataset.x = String(p.x)
        pin.dataset.y = String(p.y)
        pin.onclick = () => inspect(p)
        pins.append(pin)
      }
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
    directory.replaceChildren(new Option('All areas', ''))
    for (const [label, list] of [
      ['Places', places],
      ['Planting beds', rows],
      ['Drainage outlets', outlets],
    ] as const) {
      const g = document.createElement('optgroup')
      g.label = label
      for (const p of list) g.append(new Option(p.title, p.id))
      directory.append(g)
    }
    places.push(...rows, ...outlets)
    inspect(undefined, smooth)
  }
  function update(active: boolean) {
    el('landscape').setAttribute('aria-pressed', String(active))
    el('deckPanel').hidden = pins.hidden = !active
    if (!active) return
    state.plan = false
    expand(!actions.compact())
    choose(decks.includes(nav.level) ? nav.level : 4, false)
  }
  directory.onchange = () => {
    inspect(places.find((p) => p.id === directory.value))
    directory.blur()
  }
  el('deckPlan').onclick = () => {
    state.plan = true
    inspect(focus)
  }
  el('deckOrbit').onclick = () => {
    state.plan = false
    inspect(focus)
  }
  el('deckWalk').onclick = () => {
    const p = focus ?? (nav.level === 4 ? undefined : places[0])
    actions.walk()
    if (p) p.walk()
  }
  el('deckReset').onclick = () => inspect()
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
