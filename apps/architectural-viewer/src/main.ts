import { mountHeader } from './components/ViewerHeader'
import { mountRoomFinder } from './components/RoomFinder'
import { home } from './home'
import { explorer } from './expansion/explorer'
import { outdoorUI } from './layers/landscape/controls'
import { treeViews, type TreeView } from './camera/treeViews'
import { envelopeUI } from './layers/envelope/controls'
import { vertical } from './controls/vertical'
import { frameUI } from './layers/structure/controls'
import './styles/ui.css'
import { safetyViewer } from './safety/viewer'
import { coordinationViewer, studies as reviewStudies, reviewPage } from './coordination/viewer'
import { stormViewer } from './stormwater/viewer'
import { electricalViewer } from './electrical/viewer'
import { initialLight } from '@aesircodeworks/eco-campus/systems/lighting'
import { daylight } from './rendering/daylight'
import { waterModel } from './layers/water/model'
import { climateUI } from './layers/climate/controls'
import { energyUI } from './layers/energy/controls'
import { energyModel } from './layers/energy/model'
import { waterUI } from './layers/water/controls'
import { lightingUI } from './layers/lighting/controls'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import * as T from 'three'
import {
  createElement,
  Leaf,
  Sprout,
  Shrub,
  GitFork,
  DoorOpen,
  Building2,
  Cuboid,
  ArrowUpDown,
  Armchair,
  PanelTop,
  PanelsTopLeft,
  ArrowRight,
  Layers,
  ChevronUp,
  Plus,
  Minus,
  Scan,
  X,
  Map,
  Footprints,
  Globe,
  Trees,
  UsersRound,
  Tags,
  Mouse,
  Move,
  MousePointer2,
  Focus,
  Hand,
  ArrowUpRight,
  Move3d,
  Box,
  type IconNode,
} from 'lucide'
import { entries, levelEntries, type Entry } from '@aesircodeworks/eco-campus'
import { world } from '@aesircodeworks/eco-campus/three'
import {
  site,
  plates,
  viewIds,
  layers,
  type Layer,
  type LayerState,
  type Mode,
} from '@aesircodeworks/eco-campus/core'
import { campusScene } from './rendering/studio'
import {
  floors,
  netArea,
  normalLayers,
  liftStops,
  lastLift,
} from '@aesircodeworks/eco-campus/spatial'
import { systems, keys, type Filter } from '@aesircodeworks/eco-campus/systems'
import { navigation } from './navigation/navigation'
import { floorTransition } from './camera/floorTransition'

import './styles/navigation.css'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const icons: Record<string, IconNode> = {
  ArrowRight,
  Box,
  Sprout,
  Trees,
  PanelsTopLeft,
  Footprints,
  DoorOpen,
  Building2,
  Cuboid,
  ArrowUpDown,
  Map,
  Layers,
  ChevronUp,
  Plus,
  Minus,
  Scan,
  X,
}
const icon = (name: IconNode) => createElement(name)
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((el) => el.replaceWith(icon(icons[el.dataset.icon!])))
// Each view owns its controls. Keep a pristine copy for history navigation,
// leaving the standalone file's body attributes and license notices intact.
const template = get('viewer').cloneNode(true)
function restoreShell() {
  clearTimeout(timer)
  document.body.classList.remove('home', 'mp', 'sp-body', 'el-body', 'sw-body', 'co-body')
  get('viewer').replaceWith(template.cloneNode(true))
}
let timer = 0
function toast(text: string) {
  const el = get('toast')
  el.hidden = false
  el.textContent = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (el.hidden = true), 2300)
}
function button(el: HTMLElement, id: string, name: string, glyph: IconNode, action: () => void) {
  const b = document.createElement('button')
  b.id = id
  b.append(icon(glyph), name)
  b.onclick = action
  el.appendChild(b)
  return b
}
function errorScreen(text: string) {
  const overlay = get('loading')
  overlay.hidden = false
  overlay.textContent = text
}
const views: Record<string, Mode> = {
  campus: 'campus',
  interior: 'orbit',
  walk: 'walk',
  plan: 'plan',
  exploded: 'exploded',
  services: 'orbit',
  elevator: 'orbit',
  stairs: 'orbit',
  structure: 'orbit',
  climate: 'climate',
  energy: 'energy',
  water: 'water',
  lighting: 'envelope',
  envelope: 'envelope',
  tree: 'tree',
  landscape: 'landscape',
}

function run(
  view: string,
  { scene, light, model }: ReturnType<typeof campusScene>,
  signal: AbortSignal,
  changed: (view: string, level: number, mode: Mode) => void,
) {
  const viewer = get('viewer')
  const overlay = get('loading')
  const canvas = light.renderer.domElement
  const illumination = initialLight()
  const sky = daylight(scene, light, model, illumination)
  let invalid = true
  function draw() {
    invalid = true
  }
  const nav = navigation(canvas, draw, model.layout, signal)
  const state: LayerState = { ...normalLayers }
  const layerNames: Record<Layer, [string, IconNode]> = {
    furniture: ['Furniture', Armchair],
    facade: ['Glazing', PanelTop],
    dome: ['Dome', Globe],
    trees: ['Vegetation', Trees],
    people: ['People', UsersRound],
    labels: ['Labels', Tags],
  }
  const inspector = get('inspector')
  const labels = get('labels')
  const transition = floorTransition(canvas, labels)
  nav.controls.addEventListener('start', transition.clear)
  const isSmall = () => innerWidth <= 760 || innerHeight <= 540
  const framing = model.frame.state
  const belowButton = get<HTMLButtonElement>('seeBelow')
  let seeBelow = false
  belowButton.onclick = () => {
    seeBelow = !seeBelow
    updateBelow()
    transition.clear()
    draw()
  }
  function updateBelow() {
    const available = nav.level > 0
    const lower = available ? plates[nav.level - 1].id : ''
    belowButton.disabled = !available
    belowButton.title = available
      ? 'Look down through the tree atrium and stairwell toward ' + lower
      : 'L00 is the lowest floor'
    belowButton.setAttribute('aria-checked', String(available && seeBelow))
  }
  let selected: Entry | undefined
  let displayed = -1
  function activePage() {
    if (framing.active) return 'structure'
    if (lighting.open) return 'lighting'
    if (model.services.filter !== 'off') return 'services'
    return route.active ?? (nav.mode === 'orbit' ? 'interior' : nav.mode)
  }
  // Several controllers can change in a single command. Commit the final view only.
  let pendingSync = false
  function syncPage() {
    if (pendingSync) return
    pendingSync = true
    queueMicrotask(() => {
      pendingSync = false
      if (signal.aborted) return
      changed(activePage(), nav.level, nav.mode)
    })
  }
  const route = vertical(nav, model.shaft.elevator, {
    changed: syncPage,
    mode,
    clear: () => {
      select(null)
      if (model.services.filter !== 'off') setFilter('off')
      if (isSmall() || nav.mode === 'walk') showFloors(false)
      if (nav.mode === 'walk') expand(false)
      get('toast').hidden = true
      transition.clear()
    },
    draw,
    relight: light.relight,
  })
  function choose(index: number) {
    if (index < 0 || index >= floors.length) return
    if (route.locked) return
    if (nav.mode === 'walk' && (!liftStops[index] || !liftStops[nav.level])) {
      showFloors(false)
      if (index === nav.level) return
      if (Math.min(index, nav.level) === lastLift) route.takeStair(index - nav.level)
      else
        toast(
          liftStops[index]
            ? 'Take the stairs down to L03 first'
            : 'Go to L03, then take the east stair to RF',
        )
      return
    }
    if (
      index !== nav.level &&
      (nav.mode === 'orbit' || nav.mode === 'plan' || nav.mode === 'walk')
    ) {
      transition.prepare(nav.mode === 'orbit' ? Math.sign(index - nav.level) : 0)
    }
    select(null)
    nav.choose(index)
    if (
      nav.mode === 'campus' ||
      nav.mode === 'exploded' ||
      nav.mode === 'tree' ||
      nav.mode === 'assembly' ||
      nav.mode === 'climate' ||
      nav.mode === 'energy' ||
      nav.mode === 'water' ||
      nav.mode === 'landscape' ||
      nav.mode === 'envelope'
    )
      mode('orbit')
    if (framing.active) frameView.update()
    if (isSmall() || nav.mode === 'walk') showFloors(false)
    light.relight()
    draw()
  }
  const floorButtons = plates.map((p, i) => {
    const b = document.createElement('button')
    b.id = 'floor-' + p.id
    b.innerHTML =
      '<span>' +
      p.id +
      '</span><strong>' +
      floors[i].name +
      '</strong><small>' +
      (p.z ? '+' : '') +
      p.z +
      ' m</small>'
    b.onclick = () => {
      choose(i)
      if (get('storeyBody').hidden) get('storeyToggle').focus({ preventScroll: true })
    }
    get('floors').prepend(b)
    return b
  })
  function showFloors(open: boolean) {
    get('storeyToggle').setAttribute('aria-expanded', String(open))
    get('storeyBody').hidden = !open
    if (isSmall() && open) {
      expand(false)
      if (framing.active) frameView.expand(false)
    }
    draw()
  }
  get('storeyToggle').onclick = () => showFloors(!!get('storeyBody').hidden)
  const directory = get<HTMLSelectElement>('spaces')
  let supportOnly = false
  function filterSpaces(active: boolean) {
    route.close()
    supportOnly = active
    if (active) state.labels = true
    displayed = -1
    select(null)
    updateLayers()
    if (nav.mode === 'plan' || nav.mode === 'orbit') nav.home()
  }
  get('allSpaces').onclick = () => filterSpaces(false)
  get('supportOnly').onclick = () => filterSpaces(true)
  const roomFinder = mountRoomFinder(findRoom)
  directory.onchange = () => findRoom(directory.value)
  function findRoom(id: string) {
    const zone = model.layout.zones.find((z) => z.id === id)
    if (!zone) return
    route.close()
    directory.value = ''
    directory.blur()
    if (nav.mode === 'walk') {
      nav.walkHome(zone)
      showFloors(false)
    } else {
      select(zone.id)
      nav.lookAtZone(zone)
    }
  }
  function updateFloors() {
    if (displayed === nav.level) return
    displayed = nav.level
    syncPage()
    updateBelow()
    route.update()
    const p = plates[displayed]
    if (displayed === 4) supportOnly = false
    get('scope').hidden = displayed === 4
    get('allSpaces').setAttribute('aria-pressed', String(!supportOnly))
    get('supportOnly').setAttribute('aria-pressed', String(supportOnly))
    const zones = model.layout.zones.filter(
      (z) => z.floor === displayed && (!supportOnly || z.support),
    )
    roomFinder.update(
      p.id,
      model.layout.zones.filter((zone) => zone.floor === displayed),
    )
    const prompt = new Option('Find a space (' + zones.length + ')', '')
    prompt.disabled = true
    directory.replaceChildren(prompt, ...zones.map((z) => new Option(z.title, z.id)))
    directory.value = ''
    get('floors').style.setProperty('--row', String(plates.length - 1 - displayed))
    floorButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(displayed === i)))
    get('storeyToggle').querySelector('small')!.textContent = p.id
    get('spec').innerHTML =
      '<span>Plate Ø <b>' +
      p.radius * 2 +
      ' m</b></span><span>Net <b>' +
      Math.round(netArea(displayed)).toLocaleString('en-US') +
      ' m²</b></span>'
    if (framing.active) frameView.update()
  }
  const spaces: Entry[] = model.layout.zones.map((z) => ({
    ...z,
    top: z.z + 1,
    r: z.radius,
    area: 0,
    kind: 'Interior',
  }))
  const allTags = [
    ...spaces,
    ...entries,
    ...plates.map((p) => ({
      id: p.id,
      title: p.id + '  ·  ' + (p.z ? '+' : '') + p.z + ' m',
      x: p.center[0] + p.radius,
      y: p.center[1],
      top: p.z,
    })),
  ]
  const tags = allTags.map((item) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'tag'
    b.textContent = item.title
    b.hidden = true
    b.onclick = () => select(item.id)
    labels.append(b)
    return b
  })
  function positionTags() {
    labels.hidden =
      nav.mode === 'climate' ||
      nav.mode === 'energy' ||
      nav.mode === 'water' ||
      nav.mode === 'tree' ||
      model.services.filter !== 'off' ||
      route.active === 'stairs'
    if (labels.hidden) return
    if (nav.mode === 'landscape') {
      for (const tag of tags) tag.hidden = true
      deck.position(canvas)
      return
    }
    if (nav.mode === 'envelope') {
      for (const tag of tags) tag.hidden = true
      skin.position(canvas)
      return
    }
    if (framing.active) {
      for (const tag of tags) tag.hidden = true
      frameView.position(canvas)
      return
    }
    const taken: T.Vector2[] = []
    const blocked = [
      inspector,
      get('layers'),
      get('storeys'),
      get('compass'),
      get('hint'),
      get('zoom'),
    ]
      .filter((panel) => !panel.hidden)
      .map((panel) => panel.getBoundingClientRect())
    const top = canvas.getBoundingClientRect().top
    allTags.forEach((item, i) => {
      const b = tags[i]
      const split = nav.mode === 'exploded'
      const level = plates.findIndex((p) => p.id === item.id)
      const levelLabel = level >= 0 && split
      b.classList.toggle('active', item.id === selected?.id || levelLabel)
      const hidden =
        (item.id === 'T01' && !model.tree.visible) || (item.id === 'D01' && !model.dome.visible)
      const zone = model.layout.zones[i]
      b.classList.toggle('service', !!zone?.support)
      const show =
        levelLabel ||
        ((state.labels || selected?.id === item.id) &&
          (zone
            ? (nav.mode === 'orbit' || nav.mode === 'plan') &&
              zone.floor === nav.level &&
              !(selected?.id === item.id && nav.pixelsPerMeter > 56) &&
              (!supportOnly || zone.support || selected?.id === item.id)
            : !hidden && level < 0 && nav.mode === 'campus'))
      if (!show) {
        b.hidden = true
        return
      }
      const height = levelLabel ? model.levels[level].position.z : item.top
      const v = world(item.x, item.y, height).project(nav.camera)
      const x = (v.x + 1) * canvas.clientWidth * 0.5,
        y = (1 - v.y) * canvas.clientHeight * 0.5 - 20
      const tooNear = taken.some(
        (pt) => Math.abs(pt.x - x) < (isSmall() ? 96 : 126) && Math.abs(pt.y - y) < 35,
      )
      b.hidden =
        (tooNear && selected?.id !== item.id && !levelLabel) ||
        v.z > 1 ||
        v.z < -1 ||
        x < (levelLabel ? 34 : 54) ||
        y < 28 ||
        x > canvas.clientWidth - (levelLabel ? 34 : 54) ||
        y > canvas.clientHeight
      if (b.hidden) return
      if (
        !levelLabel &&
        blocked.some(
          (r) =>
            r.width &&
            x + 51 > r.left &&
            x - 51 < r.right &&
            y + top > r.top &&
            y + top - 29 < r.bottom,
        )
      ) {
        b.hidden = true
        return
      }
      taken.push(new T.Vector2(x, y))
      b.style.left = x + 'px'
      b.style.top = y + 'px'
    })
  }
  function select(id: string | null) {
    if (framing.active) {
      frameView.inspect(id)
      return
    }
    if (id) route.close()
    if (id && model.services.filter !== 'off') return
    selected = [...spaces, ...entries, ...levelEntries].find((it) => it.id === id)
    inspector.hidden = !selected
    model.highlight(selected)
    draw()
    if (!selected) return
    if (isSmall()) {
      expand(false)
      showFloors(false)
    }
    const item = selected
    const plate = plates.find((p) => p.id === item.id)
    const code = document.createElement('div')
    code.className = 'code'
    code.textContent = (plate ? 'B01 · ' : '') + item.id + '  /  EC-LOCAL'
    const h = document.createElement('h2')
    h.textContent = item.title
    inspector.replaceChildren(code, h)
    const closer = button(inspector, 'dismiss', '', X, () => select(null))
    closer.className = 'icon close'
    closer.setAttribute('aria-label', 'Close details')
    const zone = model.layout.zones.find((z) => z.id === item.id)
    if (zone) {
      code.textContent =
        'B01 / ' + plates[zone.floor].id + ' · ' + (zone.z ? '+' : '') + zone.z + ' m'
      const desc = document.createElement('p')
      desc.textContent = zone.detail
      inspector.append(desc)
      if (zone.size) {
        const dim = document.createElement('div')
        dim.className = 'roomSize'
        dim.textContent = zone.size.map((n) => n.toFixed(2)).join(' × ') + ' m · wall centers'
        inspector.append(dim)
      }
      button(inspector, 'focus', 'Focus area', Focus, () => {
        nav.lookAtZone(zone)
        if (isSmall()) select(null)
      })
      const door = model.roomDoors.find((d) => d.zone === zone)
      if (door) {
        const label = () => (door.slide.requested ? 'Close room door' : 'Open room door')
        const toggle = button(inspector, 'roomSwitch', label(), DoorOpen, () => {
          door.slide.requested = !door.slide.requested
          toggle.replaceChildren(icon(DoorOpen), label())
          draw()
        })
      }
      button(inspector, 'enter', 'Walk here', Footprints, () => {
        mode('walk')
        nav.walkHome(zone)
      })
      return
    }
    const dl = document.createElement('dl')
    const row = (label: string, value: string) => {
      const div = document.createElement('div')
      const dt = document.createElement('dt'),
        dd = document.createElement('dd')
      dt.textContent = label
      dd.textContent = value
      div.append(dt, dd)
      dl.append(div)
    }
    const level = (z: number) => (z > 0 ? '+' : '') + z.toFixed(2) + ' m'
    row('Center X, Y', item.x + ', ' + item.y + ' m')
    row(item.id === 'T01' ? 'Crown diameter' : 'Diameter', 2 * item.r + ' m')
    if (plate) {
      row('Design level', level(plate.z))
      row('Opening Ø', plate.opening_radius * 2 + ' m')
      row('Opening X, Y', plate.opening_center.join(', ') + ' m')
    } else {
      row(
        item.id === 'B06'
          ? 'Forum floor'
          : item.id === 'T01'
            ? 'Crown base'
            : item.id.startsWith('W')
              ? 'Water level'
              : 'Base Z',
        level(item.z),
      )
      row(
        item.id === 'B06' || item.id.startsWith('W')
          ? 'Rim'
          : item.id === 'B01'
            ? 'Roof datum'
            : 'Top Z',
        level(item.top),
      )
    }
    row(
      plate ? 'P01 annulus' : item.id === 'T01' || item.id === 'D01' ? 'Projection' : 'Plan area',
      item.area.toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' m²',
    )
    if (item.id === 'B01') row('Tree opening', site.tree.open_radius * 2 + ' m')
    if (item.id === 'B06') row('Floor diameter', site.forum_floor.radius * 2 + ' m')
    if (plate) row('P03.11 net plate', netArea(plates.indexOf(plate)).toFixed(1) + ' m²')
    inspector.append(dl)
    if (nav.mode !== 'walk')
      button(inspector, 'focus', 'Focus view', Focus, () => {
        nav.focus(item)
        if (isSmall()) select(null)
      })
    if (item.id === 'T01') button(inspector, 'enter', 'Tree & atrium', Trees, () => mode('tree'))
    if (item.id === 'B01' || (plate && nav.mode === 'exploded'))
      button(inspector, 'enter', 'Open interior', ArrowRight, () =>
        choose(plate ? plates.indexOf(plate) : 0),
      )
  }
  function updateLayers() {
    for (const id of layers) {
      const b = get<HTMLButtonElement>('layer-' + id)
      b.hidden =
        (id === 'dome' && !['campus', 'walk'].includes(nav.mode)) ||
        (id === 'labels' && ['walk', 'exploded'].includes(nav.mode)) ||
        (id === 'facade' && ['plan', 'walk'].includes(nav.mode))
      b.setAttribute('aria-checked', String(state[id]))
    }
    Object.assign(nav.flags, state)
    if ((selected?.id === 'D01' && !state.dome) || (selected?.id === 'T01' && !state.trees))
      select(null)
    light.relight()
    draw()
  }
  function toggle(id: Layer) {
    if (id === 'dome' && nav.mode === 'exploded') return
    if (id === 'labels' && route.active === 'stairs') {
      route.close()
      state.labels = true
    } else state[id] = !state[id]
    updateLayers()
  }
  function hint() {
    const message = get('hint')
    message.replaceChildren()
    const parts: [IconNode, string][] =
      nav.mode === 'walk'
        ? [
            [Move, 'WASD to move'],
            [Hand, 'Drag to look'],
            [ArrowUpRight, 'Esc to exit'],
          ]
        : nav.mode === 'plan'
          ? [
              [Hand, 'Drag to pan'],
              [Mouse, 'Scroll to zoom'],
              [MousePointer2, 'Click to inspect'],
            ]
          : [
              [Move3d, 'Drag to orbit'],
              [Hand, 'Shift + drag to pan'],
              [Mouse, 'Scroll to zoom'],
              [MousePointer2, 'Click to inspect'],
            ]
    if (nav.mode === 'landscape') {
      parts[parts.length - 1] = [Sprout, 'Explore a garden']
      if (model.outdoor.state.plan) parts.splice(0, 2, [Hand, 'Drag to pan'])
    }
    if (
      nav.mode === 'tree' ||
      nav.mode === 'climate' ||
      nav.mode === 'energy' ||
      nav.mode === 'water'
    )
      parts.pop()
    if (nav.mode === 'envelope') {
      parts[parts.length - 1] = [MousePointer2, 'Select a door']
    }
    if (framing.active) {
      parts[parts.length - 1] = [MousePointer2, 'Pick a member']
      parts.splice(1, nav.mode === 'plan' ? 0 : 1, [Cuboid, 'Concept study'])
    }
    for (const [glyph, text] of parts) {
      const part = document.createElement('span')
      part.append(icon(glyph), text)
      message.append(part)
    }
  }
  const panel = get('servicePanel')
  const notes: Record<Filter, string> = {
    off: '',
    all: 'Two 1.36 × 0.42 m shafts behind the restrooms. Select a line to trace it.',
    plumbing:
      'Water rises from below grade. Waste falls to separate base connections. Vent lines continue to roof interfaces.',
    air: 'Supply and return follow the gallery. Restrooms and service rooms have a separate extract path.',
    water:
      'Cold water to WCs, basins and the L01 mop sink. Local water heating is reserved at sinks. Café feed from the east.',
    waste:
      'Two soil stacks and a falling L01 mop sink connection. The café has its own east drain allowance.',
    vent: 'Dry vents rise independently of air ducts. The roof connections need a route outside the dome.',
    supply: 'Supply air descends from proposed plant connections to the occupied bays.',
    return: 'Separate return branches collect air from the occupied bays.',
    extract:
      'Restrooms and service rooms connect to extract risers. Outdoor discharge beyond the dome remains to be coordinated.',
  }
  const filters = [
    ['all', 'All'],
    ['plumbing', 'Plumbing'],
    ['air', 'Air'],
    ...keys.map((k) => [k, systems[k].name]),
  ] as [Filter, string][]
  for (const [k, title] of filters) {
    const b = document.createElement('button')
    b.id = 'sys-' + k
    b.textContent = title
    b.onclick = () => setFilter(k === model.services.filter ? 'all' : k)
    if (k in systems) {
      get('traces').append(b)
    } else get('networks').append(b)
  }
  function serviceUI() {
    const f = model.services.filter
    const active = f !== 'off'
    panel.hidden = !active
    syncPage()
    viewer.classList.toggle('services', active)
    get('layers').hidden =
      active ||
      framing.active ||
      nav.mode === 'climate' ||
      nav.mode === 'energy' ||
      nav.mode === 'water' ||
      nav.mode === 'landscape' ||
      nav.mode === 'tree' ||
      nav.mode === 'envelope'
    get('riser').setAttribute('aria-pressed', String(nav.mode === 'exploded'))
    get('floormap').setAttribute('aria-pressed', String(nav.mode === 'plan'))
    for (const [k] of filters) get('sys-' + k).setAttribute('aria-pressed', String(k === f))
    get('systemNote').textContent =
      notes[f] + (nav.mode === 'exploded' ? ' Dashes span the 8 m display gaps.' : '')
  }
  function setFilter(f: Filter) {
    if (f !== 'off') route.close()
    select(null)
    model.services.set(f)
    serviceUI()
    light.relight()
    draw()
  }
  function openServices() {
    if (framing.active) closeStructure()
    if (
      nav.mode === 'walk' ||
      nav.mode === 'campus' ||
      nav.mode === 'envelope' ||
      nav.mode === 'tree' ||
      nav.mode === 'climate' ||
      nav.mode === 'energy' ||
      nav.mode === 'water' ||
      nav.mode === 'landscape'
    )
      mode('plan')
    if (isSmall()) showFloors(false)
    setFilter('all')
  }
  get('closeServices').onclick = () => setFilter('off')
  get('floormap').onclick = () => mode('plan')
  get('riser').onclick = () => mode('exploded')
  for (const [index, id] of ['northShaft', 'southShaft'].entries()) {
    get(id).onclick = () => {
      const i = Math.min(nav.level, 3)
      if (nav.mode !== 'orbit') mode('orbit')
      nav.choose(i)
      const z = model.layout.zones.find(
        (z) => z.floor === i && z.title === (index ? 'South' : 'North') + ' restroom',
      )!
      nav.lookAtZone({
        ...z,
        x: z.x * 1.053,
        y: z.y * 1.053,
        z: z.z + 1.17,
        angle: z.angle + (index ? -0.52 : 0.52),
      })
      if (isSmall()) showFloors(false)
    }
  }
  let walkOrigin: { mode: Mode; level: number; pose: ReturnType<typeof nav.state> } | undefined
  let choosingLightView = false
  function mode(next: Mode) {
    if (next === 'walk' && nav.mode !== 'walk') {
      walkOrigin = { mode: nav.mode, level: nav.level, pose: nav.state() }
    }
    if (!choosingLightView && lighting.open) lighting.show(false)
    route.close()
    transition.clear()
    if (
      next === 'walk' ||
      next === 'campus' ||
      next === 'envelope' ||
      next === 'tree' ||
      next === 'climate' ||
      next === 'energy' ||
      next === 'water' ||
      next === 'landscape'
    )
      setFilter('off')
    select(null)
    nav.set(next)
    model.root.visible = next !== 'climate' && next !== 'water' && next !== 'energy'
    light.renderer.localClippingEnabled = next === 'energy' || next === 'climate'
    climate.show(false)
    energy.show(next === 'energy')
    water.show(next === 'water')
    if (next === 'climate') climate.show(true)
    deck.update(next === 'landscape')
    skin.update(next === 'envelope')
    get('treePanel').hidden = next !== 'tree'
    if (next === 'tree') {
      expandTree(!isSmall())
      setTreeView('whole', false)
    }
    serviceUI()
    viewer.dataset.mode = next
    syncPage()
    get('sidebar').scrollTop = 0
    get('storeys').hidden =
      next === 'climate' ||
      next === 'energy' ||
      next === 'water' ||
      next === 'landscape' ||
      next === 'tree' ||
      next === 'envelope' ||
      next === 'campus' ||
      (next === 'exploded' && !framing.active)
    frameView.update()
    frameViewer()
    showFloors(!isSmall() && next !== 'walk')
    expand(!isSmall() && next !== 'walk' && innerHeight >= 810)
    get('stick').hidden = next !== 'walk'
    get('position').hidden = next !== 'walk'
    updateLayers()
    hint()
    if (isSmall()) expand(false)
    canvas.style.cursor = ''
    get('walkHint').hidden = next !== 'walk'
  }
  let previousView: ReturnType<typeof nav.state> | undefined
  let previousLevel = 0
  let previousMode: Mode = 'orbit'
  function closeStructure() {
    if (!framing.active) return
    frameView.inspect(null)
    framing.active = false
    get('frameKey').hidden = true
    displayed = -1
    get('floors').classList.remove('all')
    const level = nav.level
    if (previousView) nav.choose(previousLevel)
    mode(previousMode)
    if (previousView) {
      nav.restore(previousView)
      nav.choose(level)
    } else nav.home(false)
    light.relight()
  }
  function toggleStructure() {
    if (framing.active) return closeStructure()
    setFilter('off')
    nav.interrupt()
    previousMode = nav.mode === 'plan' ? 'plan' : 'orbit'
    previousView = nav.mode === 'orbit' || nav.mode === 'plan' ? nav.state() : undefined
    previousLevel = nav.level
    framing.active = true
    frameView.expand(!isSmall())
    mode('assembly')
    nav.home(false)
    light.relight()
  }
  const frameView = frameUI(model.frame, nav, {
    choose,
    mode,
    compact: isSmall,
    hideFloors: () => showFloors(false),
    close: closeStructure,
    redraw: () => {
      light.relight()
      draw()
    },
  })
  const skin = envelopeUI(model.envelope, nav, {
    compact: isSmall,
    refresh: () => {
      light.relight()
      draw()
    },
    walk: () => mode('walk'),
    close: () => mode('orbit'),
  })
  let interiorPose: ReturnType<typeof nav.state> | undefined
  function toggleEnvelope() {
    if (framing.active) closeStructure()
    if (nav.mode === 'envelope') {
      mode('orbit')
      if (interiorPose) nav.restore(interiorPose)
    } else {
      interiorPose = nav.mode === 'orbit' ? nav.state() : undefined
      mode('envelope')
    }
  }
  const deck = outdoorUI(model.outdoor, nav, {
    compact: isSmall,
    refresh: () => {
      hint()
      light.relight()
      draw()
    },
    walk: () => {
      state.trees = state.furniture = true
      mode('walk')
    },
  })
  function toggleLandscape() {
    if (framing.active) closeStructure()
    mode(nav.mode === 'landscape' ? 'orbit' : 'landscape')
  }
  const energyScene = energyModel(scene, model)
  const waterScene = waterModel(scene, model)
  const climate = climateUI(scene, energyScene, waterScene, nav, {
    compact: isSmall,
    close: () => mode('orbit'),
    draw,
    relight: () => light.relight(),
  })
  const energy = energyUI(energyScene, nav, {
    compact: isSmall,
    close: () => mode('orbit'),
    draw,
    relight: () => light.relight(),
  })
  const water = waterUI(waterScene, nav, {
    compact: isSmall,
    close: () => mode('orbit'),
    draw,
    relight: () => light.relight(),
  })
  const { botany } = model
  const treeIcons = { whole: Trees, crown: Leaf, garden: Shrub, roots: GitFork }
  const treeButtons = (Object.keys(treeViews) as TreeView[]).map((key) => ({
    key,
    b: button(get('treeViews'), 'tree-' + key, treeViews[key].title, treeIcons[key], () =>
      setTreeView(key),
    ),
  }))
  const treeSwitches = (
    [
      ['foliage', 'Foliage', Leaf],
      ['roots', 'Buttress roots', GitFork],
      ['planting', 'Understory', Sprout],
    ] as const
  ).map(([key, title, icon]) => {
    const b = button(get('treeParts'), 'show-' + key, title, icon, () => {
      botany[key] = !botany[key]
      refreshTree()
    })
    b.setAttribute('role', 'switch')
    const sw = document.createElement('span')
    sw.className = 'switch'
    b.append(sw)
    return { b, key }
  })
  function refreshTree() {
    for (const { b, key } of treeSwitches) {
      b.hidden = botany.section && key === 'foliage'
      b.setAttribute('aria-checked', String(botany[key]))
    }
    light.relight()
    draw()
  }
  function setTreeView(key: TreeView, move = true) {
    botany.section = key === 'garden' || key === 'roots'
    if (botany.section) {
      botany.roots = true
      botany.planting = key === 'garden'
    }
    if (key === 'whole') botany.roots = botany.planting = botany.foliage = true
    for (const t of treeButtons) t.b.setAttribute('aria-pressed', String(t.key === key))
    refreshTree()
    if (move) nav.treeView(key)
    if (isSmall()) expandTree(false)
  }
  function expandTree(open: boolean) {
    get('treeToggle').setAttribute('aria-expanded', String(open))
    get('treeBody').hidden = !open
  }
  get('treeToggle').onclick = () => expandTree(!!get('treeBody').hidden)
  get('studyTree').onclick = () => mode('tree')
  get('treeExterior').onclick = () => {
    model.envelope.state.tree = true
    mode('envelope')
  }
  get('walkGarden').onclick = () => {
    state.trees = true
    mode('walk')
    nav.walkGarden()
  }
  document.addEventListener(
    'focusin',
    (event) => {
      if (event.target instanceof Element && event.target.closest('[data-slot="sheet-content"]'))
        nav.clear()
    },
    { signal },
  )
  for (const id of layers) {
    const b = button(get('layerOptions'), 'layer-' + id, ...layerNames[id], () => toggle(id))
    const sw = document.createElement('span')
    sw.className = 'switch'
    b.setAttribute('role', 'switch')
    b.append(sw)
  }
  function expand(open: boolean) {
    get('layersToggle').setAttribute('aria-expanded', String(open))
    get('layersContent').hidden = !open
    if (open && isSmall()) showFloors(false)
    draw()
  }
  expand(!isSmall())
  get('layersToggle').onclick = () => expand(!!get('layersContent').hidden)
  get('iso').onclick = () => {
    route.close()
    if (nav.mode !== 'orbit') mode('orbit')
    nav.iso()
    select(null)
  }
  get('reset').onclick = () => {
    if (nav.mode === 'climate') return climate.focus()
    if (nav.mode === 'energy') return energy.focus()
    if (nav.mode === 'water') return water.focus()
    if (nav.mode === 'landscape') return deck.reset()
    if (nav.mode === 'tree') return setTreeView('whole')
    if (nav.mode === 'envelope') return skin.inspect()
    route.close()
    nav.home()
    select(null)
  }
  get('compass').onclick = nav.faceNorth
  get('plus').onclick = () => nav.zoom(1.28)
  get('minus').onclick = () => nav.zoom(1 / 1.28)
  const stick = get('stick')
  const thumb = stick.firstElementChild as HTMLElement
  function moveStick(e: PointerEvent) {
    const rect = stick.getBoundingClientRect()
    nav.stick
      .set(
        (e.clientX - rect.left - rect.width / 2) / 31,
        -(e.clientY - rect.top - rect.height / 2) / 31,
      )
      .clampLength(0, 1)
    if (nav.stick.lengthSq() > 0.01) dismissHint()
    thumb.style.transform = `translate(${31 * nav.stick.x}px,${-31 * nav.stick.y}px)`
    draw()
  }
  const dismissHint = () => {
    get('walkHint').hidden = true
  }
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.buttons && nav.mode === 'walk') dismissHint()
    },
    { signal },
  )
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    moveStick(e)
  }
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) moveStick(e)
  }
  stick.onlostpointercapture = () => {
    nav.stick.set(0, 0)
    thumb.style.transform = ''
  }
  let hoverTimer = 0
  let press: { x: number; y: number } | undefined
  function pointer(x: number, y: number) {
    const r = canvas.getBoundingClientRect()
    return new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - (2 * (y - r.top)) / r.height)
  }
  function pick(x: number, y: number) {
    if (
      lighting.open ||
      nav.mode === 'climate' ||
      nav.mode === 'energy' ||
      nav.mode === 'water' ||
      nav.mode === 'tree'
    )
      return null
    if (nav.mode === 'envelope')
      return model.envelope.pick(nav.camera, pointer(x, y))?.door.spec.id || null
    const id = model.pick(nav.camera, pointer(x, y))
    if (nav.mode === 'landscape' && !deck.accepts(id)) return null
    return id
  }
  canvas.addEventListener('pointerdown', (e) => {
    transition.clear()
    press = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : undefined
  })
  canvas.addEventListener('pointermove', (e) => {
    clearTimeout(hoverTimer)
    if (route.active === 'elevator')
      canvas.style.cursor =
        model.shaft.pick(nav.camera, pointer(e.clientX, e.clientY)) >= 0 ? 'pointer' : ''
    else if (!e.buttons && nav.mode !== 'walk' && e.pointerType === 'mouse') {
      hoverTimer = window.setTimeout(() => {
        canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : ''
      }, 80)
    } else canvas.style.cursor = ''
    if (press && Math.hypot(press.x - e.clientX, press.y - e.clientY) > 5) press = undefined
  })
  canvas.addEventListener('pointerup', (e) => {
    if (press && e.isPrimary && route.active === 'elevator') {
      const i = model.shaft.pick(nav.camera, pointer(e.clientX, e.clientY))
      if (i >= 0) get('stop-' + plates[i].id).click()
      canvas.style.cursor = ''
    }
    if (lighting.open || nav.mode === 'climate' || nav.mode === 'energy' || nav.mode === 'water')
      return
    if (press && e.isPrimary && nav.mode === 'landscape') deck.pick(pick(e.clientX, e.clientY))
    else if (press && e.isPrimary && nav.mode === 'envelope') {
      skin.pick(model.envelope.pick(nav.camera, pointer(e.clientX, e.clientY)))
    } else if (press && e.isPrimary && nav.mode !== 'walk') select(pick(e.clientX, e.clientY))
    press = undefined
  })
  const lighting = lightingUI(illumination, {
    changed: syncPage,
    compact: isSmall,
    draw,
    frame: frameViewer,
    prepare: () => {
      if (nav.mode === 'climate' || nav.mode === 'energy' || nav.mode === 'water') mode('envelope')
      if (framing.active) closeStructure()
      if (model.services.filter !== 'off') setFilter('off')
      if (route.active) route.close()
      select(null)
      transition.clear()
    },
    visit: (view) => {
      choosingLightView = true
      try {
        state.trees = state.furniture = state.facade = true
        if (view === 'exterior') {
          model.envelope.state.tree = true
          mode('envelope')
        } else if (['east', 'review', 'garden'].includes(view)) {
          nav.choose(view === 'east' ? 1 : view === 'review' ? 2 : 4)
          mode('landscape')
        } else if (view === 'interior' || view === 'stairs') {
          nav.choose(0)
          mode(view === 'stairs' ? 'orbit' : 'plan')
          if (view === 'stairs') nav.stairDetail()
        } else {
          mode('walk')
          if (view === 'entry') nav.walkAtDoor(entrances[0])
          if (view === 'atrium') {
            nav.guide({ x: 0, y: -9.35, z: 0, yaw: 0, pitch: 0.28 }, 0, 65)
            nav.release()
          }
          if (view === 'gallery') {
            nav.guide({ x: 0, y: -9.35, z: 5, yaw: -1.04, pitch: 0.072 }, 1, 65)
            nav.release()
          }
        }
      } finally {
        choosingLightView = false
      }
    },
  })
  const roomAction = get<HTMLButtonElement>('roomAction')
  const nearbyRoom = () => model.roomDoors.find((d) => d.nearby(nav.feet))
  roomAction.onclick = () => {
    const room = nearbyRoom()
    if (!room || room.nearby(nav.feet, 0.32)) return
    room.slide.requested = !room.slide.requested
    draw()
  }
  function onKey(e: KeyboardEvent) {
    if (document.querySelector('[data-slot="sheet-content"]')) return
    if (nav.mode === 'walk' && /^(Key[WASD]|Arrow(Up|Right|Down|Left))$/.test(e.code)) dismissHint()
    if (e.defaultPrevented) return
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
      if (
        e.key.toLowerCase() === 'c' &&
        !route.locked &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        visit(nav.mode === 'climate' ? 'interior' : 'climate')
        return
      }
      if (e.key.toLowerCase() === 'n' && !route.locked) {
        visit(nav.mode === 'energy' ? 'interior' : 'energy')
        return
      }
      if (e.key.toLowerCase() === 'h' && !route.locked) {
        visit(nav.mode === 'water' ? 'interior' : 'water')
        return
      }
      if (
        e.key === 'Escape' &&
        (nav.mode === 'climate' || nav.mode === 'energy' || nav.mode === 'water')
      ) {
        mode('orbit')
        return
      }
    }
    if (e.key === 'Escape' && lighting.open) {
      if (e.target instanceof HTMLSelectElement) {
        e.target.blur()
        return
      }
      lighting.show(false)
      return
    }
    if (
      e.key.toLowerCase() === 'l' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.repeat &&
      !(e.target instanceof HTMLSelectElement)
    ) {
      lighting.show(!lighting.open)
      return
    }
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    const k = e.key.toLowerCase()
    if (k === 'escape' && route.active) {
      get('closeRoute').click()
      return
    }
    if (k === 'e' && !roomAction.hidden) roomAction.click()
    if (k === 'e' && !get('liftCall').hidden) get('liftCall').click()
    if (k === 'g' && !route.locked) {
      toggleLandscape()
      return
    }
    if (k === 'escape' && nav.mode === 'landscape') {
      if (deck.focused) deck.reset()
      else toggleLandscape()
      return
    }
    if ((k === 't' && !route.locked) || (k === 'escape' && nav.mode === 'tree')) {
      if (framing.active) closeStructure()
      mode(nav.mode === 'tree' ? 'envelope' : 'tree')
      return
    }
    if (k === 's' && nav.mode !== 'walk') toggleStructure()
    if (k === 'f' && nav.mode !== 'walk') toggleEnvelope()
    if (k === 'escape' && nav.mode === 'envelope') {
      if (skin.detail) skin.inspect()
      else toggleEnvelope()
      return
    }
    if (k === 'escape' && framing.active) {
      if (framing.selected) frameView.inspect(null)
      else if (framing.isolate) frameView.reset()
      else closeStructure()
      return
    }
    if (k === 'escape') {
      if (selected) select(null)
      else if (nav.mode === 'walk') exit()
      else if (nav.mode !== 'orbit') mode('orbit')
      else expand(false)
    }
    if (k === 'i') get('iso').click()
    if (k === 'r') {
      get('reset').click()
    }
    if (k === '?') get('help').click()
    if (k === '+' || k === '=') nav.zoom(1.2)
    if (k === '-') nav.zoom(1 / 1.2)
    if (k === '[') choose(nav.level - 1)
    if (k === ']') choose(nav.level + 1)
    if ('12345'.includes(k)) {
      if (framing.active) closeStructure()
      mode(viewIds[Number(k) - 1])
    }
  }
  window.addEventListener('keydown', onKey, { signal })
  let compact = isSmall()
  function frameViewer() {
    const w = viewer.clientWidth
    const h = viewer.clientHeight
    // On phones the panels float over the model and collapse on selection.
    if (compact) return nav.resize(w, h, { left: 0, right: 0 })
    const left = Math.max(
      get('storeys').getBoundingClientRect().right,
      get('layers').getBoundingClientRect().right,
      get('framePanel').getBoundingClientRect().right,
      get('envelopePanel').getBoundingClientRect().right,
      get('treePanel').getBoundingClientRect().right,
      get('deckPanel').getBoundingClientRect().right,
      get('lightPanel').getBoundingClientRect().right,
      get('waterPanel').getBoundingClientRect().right,
      get('energyPanel').getBoundingClientRect().right,
      get('climatePanel').getBoundingClientRect().right,
    )
    const rightPanel = panel.hidden ? get('zoom') : panel
    nav.resize(w, h, {
      left,
      right: w - rightPanel.getBoundingClientRect().left,
      structural: framing.active,
    })
  }
  function resize() {
    transition.clear()
    if (compact !== isSmall()) {
      compact = isSmall()
      frameView.expand(!compact)
      skin.expand(!compact)
      expandTree(!compact)
      deck.expand(!compact)
      if (lighting.open) lighting.fold(!compact)
      if (nav.mode === 'climate') climate.fold(!compact)
      if (nav.mode === 'energy') energy.fold(!compact)
      if (nav.mode === 'water') water.fold(!compact)
      showFloors(!compact && nav.mode !== 'walk')
      expand(!compact && nav.mode !== 'walk' && innerHeight >= 810)
    }
    light.resize(viewer.clientWidth, viewer.clientHeight)
    frameViewer()
  }
  const viewport = new ResizeObserver(resize)
  viewport.observe(viewer)
  const panels = new ResizeObserver(frameViewer)
  panels.observe(get('sidebar'))
  panels.observe(panel)
  resize()
  function visit(next: string, initial = false) {
    if (framing.active) closeStructure()
    if (lighting.open) lighting.show(false)
    if (model.services.filter !== 'off') setFilter('off')
    route.close()
    const saved = history.state
    if (saved?.view === next && Number.isInteger(saved.level) && plates[saved.level])
      nav.choose(saved.level)
    if (initial && saved?.view !== next && next === 'interior') nav.choose(lastBuildingLevel)
    if (initial) {
      mode(views[next])
      nav.home(false)
      walkOrigin = undefined
    }
    if (next === 'structure') toggleStructure()
    else if (next === 'services') openServices()
    else {
      if (!initial) mode(views[next])
      if (next === 'lighting') {
        illumination.studio = false
        lighting.show(true)
      } else if (next === 'elevator') get('elevator').click()
      else if (next === 'stairs') route.detail(false)
    }
    syncPage()
  }
  function exit() {
    if (nav.mode === 'walk' && !lighting.open && walkOrigin) {
      const origin = walkOrigin
      nav.choose(origin.level)
      mode(origin.mode)
      nav.restore(origin.pose)
    } else if (framing.active) closeStructure()
    else visit('interior')
    canvas.focus({ preventScroll: true })
  }
  visit(view, true)
  if (view === 'stairs') nav.stairDetail(false)
  let last = performance.now(),
    paused = false,
    previousExplosion = -1
  function paint() {
    if (
      nav.mode !== 'climate' &&
      nav.mode !== 'energy' &&
      nav.mode !== 'water' &&
      model.sync(nav.mode, state, nav.explosion, nav.level, nav.northAngle(), {
        stairStudy: route.active === 'stairs',
        seeBelow: seeBelow && route.active !== 'elevator',
      })
    )
      light.relight()
    updateFloors()
    get('layer-labels').setAttribute(
      'aria-checked',
      String(state.labels && route.active !== 'stairs'),
    )
    get('liftCall').hidden =
      nav.mode !== 'walk' ||
      !liftStops[nav.level] ||
      route.locked ||
      !get('storeyBody').hidden ||
      Math.hypot(nav.feet.x + 10.82, nav.feet.y) > 1.95
    const room =
      nav.mode === 'walk' && !route.locked && get('liftCall').hidden && get('storeyBody').hidden
        ? nearbyRoom()
        : undefined
    roomAction.hidden = !room || room.nearby(nav.feet, 0.32)
    if (room && !roomAction.hidden) {
      const label = roomAction.querySelector('span')!
      const value = (room.slide.requested ? 'Close' : 'Open') + ' door · E'
      if (label.textContent !== value) label.textContent = value
    }
    if (nav.explosion !== previousExplosion) {
      previousExplosion = nav.explosion
      light.relight()
    }
    light.sun.shadow.intensity = framing.active
      ? nav.mode === 'plan'
        ? 0
        : nav.mode === 'exploded'
          ? 0.22
          : 0.4
      : 1
    sky.update(
      nav.mode,
      nav.mode === 'energy' ||
        nav.mode === 'water' ||
        framing.active ||
        model.services.filter !== 'off' ||
        nav.mode === 'exploded',
      nav.mode === 'climate' ? climate.sky : undefined,
    )
    light.draw(
      nav.camera,
      nav.mode === 'campus' || (nav.mode === 'walk' && Math.hypot(nav.feet.x, nav.feet.y) > 31),
    )
    positionTags()
    if (nav.mode === 'climate') climate.position(canvas)
    if (nav.mode === 'energy') energy.position(canvas)
    if (nav.mode === 'water') water.position(canvas)
    transition.play()
    if (nav.mode === 'walk') {
      const p = nav.first.position
      get('position').textContent =
        `X ${p.x.toFixed(1)}   Y ${(-p.z).toFixed(1)}   Z ${p.y.toFixed(1)} m`
    }
    const angle = (nav.northAngle() * 180) / Math.PI
    get('needle').setAttribute('transform', `rotate(${nav.mode === 'walk' ? -angle : angle} 44 44)`)
    const unit = nav.pixelsPerMeter
    const size =
      [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((v) => v * unit >= (isSmall() ? 51 : 88)) || 200
    get('scale').style.width = size * unit + 'px'
    get('distance').textContent = size + ' m'
    overlay.hidden = true
    invalid = false
  }
  let pending = 0
  function frame(time: number) {
    const elapsed = Math.max(0, (time - last) / 1000)
    const dt = Math.min(0.07, elapsed)
    last = time
    if (!paused && !document.getElementById('guide') && !document.hidden) {
      route.tick(Math.min(0.35, elapsed))
      lighting.tick(Math.min(0.35, elapsed))
      if (nav.mode === 'climate') climate.tick(Math.min(0.4, elapsed))
      else energy.tick(Math.min(0.2, elapsed))
      if (nav.mode === 'water') water.tick(Math.min(0.35, elapsed))
      const delta = Math.min(0.12, elapsed)
      const moving = model.updateDoors(delta, nav.mode, nav.feet)
      if (moving) {
        light.relight()
        draw()
      }
    }
    if (!paused && (nav.tick(dt) || invalid)) paint()
    pending = requestAnimationFrame(frame)
  }
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      paused = true
      errorScreen('Restoring the 3D view…')
    },
    { signal },
  )
  canvas.addEventListener('webglcontextrestored', () => {
    paused = false
    light.relight()
    resize()
  })
  get('capture').onclick = () => {
    paint()
    // Captures have no sidebar. Keep the same pivot and scale in the full image.
    if (nav.camera === nav.ortho && nav.ortho.view?.enabled) {
      const camera = nav.ortho.clone()
      camera.clearViewOffset()
      light.draw(camera, false)
      draw()
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        toast('Image could not be saved')
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      const view =
        nav.mode === 'climate'
          ? climate.exportView + '-'
          : nav.mode === 'energy'
            ? energy.exportView + '-'
            : nav.mode === 'water'
              ? water.exportView + '-'
              : framing.active
                ? 'Structure-'
                : illumination.studio
                  ? ''
                  : 'Lighting-' + Math.round(illumination.hour * 60) + 'min-'
      const which =
        nav.mode === 'climate' ||
        nav.mode === 'energy' ||
        nav.mode === 'water' ||
        nav.mode === 'tree' ||
        nav.mode === 'envelope' ||
        nav.mode === 'assembly' ||
        nav.mode === 'exploded'
          ? ''
          : plates[nav.level].id + '-'
      link.download = 'Eco-Campus-P03.11-' + view + which + nav.mode + '.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 15000)
      toast('View captured as PNG')
    })
  }
  // View transitions pause animation frames while capturing the destination.
  frame(last)
  canvas.dataset.ready = 'true'
  return {
    visit,
    exit,
    mode,
    dispose() {
      roomFinder.dispose()
      cancelAnimationFrame(pending)
      clearTimeout(hoverTimer)
      viewport.disconnect()
      panels.disconnect()
      transition.dispose()
      nav.controls.dispose()
      model.dispose()
      light.dispose()
    },
  }
}
// A fragment takes precedence over the default page of a standalone HTML file.
function entry() {
  const view = location.hash.slice(1)
  if (view) {
    if (Object.hasOwn(reviewStudies, view)) return view
    if (
      Object.hasOwn(views, view) ||
      ['terrain', 'expansion', 'safety', 'electrical', 'stormwater'].includes(view)
    )
      return view
    return 'home'
  }
  const file = document.body.dataset
  if (file.study && Object.hasOwn(reviewStudies, file.study)) return file.study
  if ('stormwater' in file) return 'stormwater'
  if ('electrical' in file) return 'electrical'
  if ('safety' in file) return 'safety'
  if ('terrain' in file) return 'terrain'
  if ('masterPlan' in file) return 'expansion'
  return 'home'
}
// Keep the selected floor even when a standalone study replaces the building scene.
let lastBuildingLevel = 0
type Campus = ReturnType<typeof campusScene>
function mount(view: string, preview?: Campus) {
  const events = new AbortController()
  const { signal } = events
  const viewer = get('viewer')
  const overlay = get('loading')
  const canvas = get<HTMLCanvasElement>('scene')
  let building: ReturnType<typeof run> | undefined
  let dispose: ((reuseCampus: boolean) => Campus | void) | undefined
  const review = Object.hasOwn(reviewStudies, view)
  const header = mountHeader(review ? reviewPage(view) : view, {
    onExit() {
      if (building) building.exit()
      else location.hash = 'interior'
    },
    onMode(mode) {
      building?.mode(mode)
    },
  })
  function changed(next: string, level: number, mode: Mode) {
    // Never overwrite a pending native link or Back/Forward transition.
    if (entry() !== current) return
    lastBuildingLevel = level
    if (next !== current) {
      history.pushState({ view: next, level }, '', '#' + next)
      current = next
    } else if (history.state?.level !== level || history.state?.view !== next) {
      history.replaceState({ view: next, level }, '')
    }
    header.update(next, mode)
  }
  try {
    if (view === 'home') {
      dispose = home(canvas, viewer, overlay)
    } else if (review) dispose = coordinationViewer(canvas, viewer, overlay, view)
    else if (view === 'stormwater') dispose = stormViewer(canvas, viewer, overlay)
    else if (view === 'electrical') dispose = electricalViewer(canvas, viewer, overlay)
    else if (view === 'safety') dispose = safetyViewer(canvas, viewer, overlay)
    else if (view === 'expansion' || view === 'terrain')
      dispose = explorer(canvas, viewer, overlay, view === 'terrain', signal)
    else {
      if (preview) canvas.replaceWith(preview.light.renderer.domElement)
      building = run(view, preview ?? campusScene(canvas), signal, changed)
      dispose = building.dispose
    }
  } catch (e) {
    console.error(e)
    errorScreen(
      'The model needs WebGL 2. Enable hardware acceleration and reopen this page in a current browser.',
    )
  }
  return {
    building,
    unmount(next: string) {
      events.abort()
      header.dispose()
      return dispose?.(Object.hasOwn(views, next)) ?? undefined
    },
  }
}

let current = entry()
let mounted = mount(current)
function switchView() {
  // Re-read the fragment because Back can arrive while the old frame is being captured.
  const next = entry()
  if (next === current) return
  const preview = mounted.unmount(next)
  restoreShell()
  current = next
  mounted = mount(next, preview)
}

// Native links, Back and Forward all change the fragment, including the empty Home URL.
window.addEventListener('hashchange', () => {
  const next = entry()
  if (next === current) return
  if (mounted.building && Object.hasOwn(views, next)) {
    current = next
    mounted.building.visit(next)
    return
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return switchView()
  if (document.startViewTransition) document.startViewTransition(switchView)
  else {
    switchView()
    get('viewer').animate({ opacity: [0, 1] }, 400)
  }
})
