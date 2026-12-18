import { views } from './routes'
import { type Controls, Control, Readout, LayerSwitch } from './components/Controls'
import { RoomFinder } from './components/RoomFinder'
import { outdoorUI } from './layers/landscape/controls'
import { treeViews, type TreeView } from './camera/treeViews'
import { envelopeUI } from './layers/envelope/controls'
import { vertical } from './controls/vertical'
import { frameUI } from './layers/structure/controls'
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
  Leaf,
  Sprout,
  Shrub,
  GitFork,
  DoorOpen,
  Cuboid,
  Armchair,
  PanelTop,
  ArrowRight,
  X,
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
  type LucideIcon,
} from 'lucide-react'
import {
  entries,
  levelEntries,
  resolveFacilityIdentity,
  resolveSpaceIdentity,
  resolveLevelIdentity,
  type Entry,
} from '@aesircodeworks/eco-campus'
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

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export function startBuilding(
  ui: Controls,
  canvas: HTMLCanvasElement,
  initialLevel: number | undefined,
  view: string,
  signal: AbortSignal,
  changed: (view: string, level: number, mode: Mode) => void,
) {
  const campus = campusScene(canvas)
  try {
    return mountBuilding(ui, initialLevel, view, campus, signal, changed)
  } catch (cause) {
    campus.model.dispose()
    campus.light.dispose()
    throw cause
  }
}

function mountBuilding(
  ui: Controls,
  initialLevel: number | undefined,
  view: string,
  { scene, light, model }: ReturnType<typeof campusScene>,
  signal: AbortSignal,
  changed: (view: string, level: number, mode: Mode) => void,
) {
  let timer = 0
  function toast(text: string) {
    ui.content('toast', text)
    ui.show('toast', true)
    clearTimeout(timer)
    timer = window.setTimeout(() => ui.show('toast', false), 2300)
  }
  const viewer = get('viewer')
  const canvas = light.renderer.domElement
  const illumination = initialLight()
  const sky = daylight(scene, light, model, illumination)
  let invalid = true
  function draw() {
    invalid = true
  }
  const nav = navigation(canvas, draw, model.layout, signal)
  const state: LayerState = { ...normalLayers }
  const layerNames: Record<Layer, [string, LucideIcon]> = {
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
  ui.click(belowButton.id, () => {
    seeBelow = !seeBelow
    updateBelow()
    transition.clear()
    draw()
  })
  function updateBelow() {
    const available = nav.level > 0
    const lower = available ? plates[nav.level - 1].id : ''
    ui.set(belowButton.id, { disabled: !available })
    ui.set(belowButton.id, {
      title: available
        ? 'Look down through the tree atrium and stairwell toward ' + lower
        : 'L00 is the lowest floor',
    })
    ui.set(belowButton.id, { checked: available && seeBelow })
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
  const route = vertical(ui, nav, model.shaft.elevator, {
    changed: syncPage,
    mode,
    clear: () => {
      select(null)
      if (model.services.filter !== 'off') setFilter('off')
      if (isSmall() || nav.mode === 'walk') showFloors(false)
      if (nav.mode === 'walk') expand(false)
      ui.show('toast', false)
      transition.clear()
    },
    draw,
    relight: light.relight,
  })
  function choose(key: number | string) {
    const index =
      typeof key === 'number' ? key : levelEntries.findIndex((e) => e.level.identifier === key)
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
  ui.content(
    'floors',
    plates
      .map((p, i) => (
        <Control
          key={levelEntries[i].level.identifier}
          id={'floor-' + p.id}
          data-level-identifier={levelEntries[i].level.identifier}
          title={levelEntries[i].level.name + ' · ' + levelEntries[i].level.referenceCode}
          onClick={() => {
            choose(levelEntries[i].level.identifier)
            if (ui.get('storeyBody').hidden) get('storeyToggle').focus({ preventScroll: true })
          }}
        >
          <span>{p.id}</span>
          <strong>
            {floors[i].name}
            <small>{levelEntries[i].level.referenceCode}</small>
          </strong>
          <small>
            {p.z ? '+' : ''}
            {p.z} m
          </small>
        </Control>
      ))
      .reverse(),
  )
  function showFloors(open: boolean) {
    ui.set('storeyToggle', { expanded: open })
    ui.show('storeyBody', open)
    if (isSmall() && open) {
      expand(false)
      if (framing.active) frameView.expand(false)
    }
    draw()
  }
  ui.click('storeyToggle', () => showFloors(!!ui.get('storeyBody').hidden))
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
  ui.click('allSpaces', () => filterSpaces(false))
  ui.click('supportOnly', () => filterSpaces(true))

  ui.change('spaces', findRoom)
  function findRoom(id: string) {
    const key = resolveSpaceIdentity(id)?.legacyKey ?? id
    const zone = model.layout.zones.find((z) => z.id === key)
    if (!zone) return
    route.close()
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
    ui.set('scope', { hidden: displayed === 4 })
    ui.set('allSpaces', { pressed: !supportOnly })
    ui.set('supportOnly', { pressed: supportOnly })
    const zones = model.layout.zones.filter(
      (z) => z.floor === displayed && (!supportOnly || z.support),
    )
    ui.content(
      'roomFinder',
      <RoomFinder
        level={p.id}
        rooms={model.layout.zones.filter((zone) => zone.floor === displayed)}
        select={findRoom}
      />,
    )
    ui.content(
      'spaces',
      <>
        <option disabled value="">
          Find a space ({zones.length})
        </option>
        {zones.map((z) => (
          <option key={z.spaceIdentifier} value={z.spaceIdentifier} title={z.referenceCode}>
            {z.spaceName}
          </option>
        ))}
      </>,
    )
    get('floors').style.setProperty('--row', String(plates.length - 1 - displayed))
    plates.forEach((plate, i) => ui.pressed('floor-' + plate.id, displayed === i))
    ui.content('floorName', p.id)
    ui.content(
      'spec',
      <>
        <span>
          Plate Ø <b>{p.radius * 2} m</b>
        </span>
        <span>
          Net <b>{Math.round(netArea(displayed)).toLocaleString('en-US')} m²</b>
        </span>
      </>,
    )
    if (framing.active) frameView.update()
  }
  const spaces: Entry[] = model.layout.zones.map((z) => ({
    ...z,
    title: z.spaceName,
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
  const tags: HTMLButtonElement[] = []
  ui.content(
    'tags',
    allTags.map((item, i) => (
      <Control
        key={item.id}
        ref={(node) => {
          if (node) {
            tags[i] = node
            draw()
          }
        }}
        className="tag"
        hidden
        onClick={() => select(item.id)}
      >
        {item.title}
      </Control>
    )),
  )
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
      if (!b) return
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
    if (id)
      id =
        resolveSpaceIdentity(id)?.legacyKey ??
        resolveLevelIdentity(id, 'B01')?.legacyKey ??
        resolveFacilityIdentity(id)?.legacyKey ??
        id
    if (framing.active) {
      frameView.inspect(id)
      return
    }
    if (id) route.close()
    if (id && model.services.filter !== 'off') return
    selected = [...spaces, ...entries, ...levelEntries].find((it) => it.id === id)
    ui.show('inspector', !!selected)
    model.highlight(selected)
    draw()
    if (!selected) return
    if (isSmall()) {
      expand(false)
      showFloors(false)
    }
    const item = selected
    const plate = plates.find((p) => p.id === item.id)
    const zone = model.layout.zones.find((z) => z.id === item.id)
    const selectedLevel = zone
      ? levelEntries[zone.floor].level
      : resolveLevelIdentity(item.id, 'B01')
    const heading = (
      <>
        <div className="code">
          {selectedLevel
            ? selectedLevel.referenceCode +
              ' · ' +
              selectedLevel.legacyKey +
              ' · ' +
              (selectedLevel.elevationM > 0 ? '+' : '') +
              selectedLevel.elevationM +
              ' m'
            : (resolveFacilityIdentity(item.id)?.referenceCode ?? item.id) + '  /  EC-LOCAL'}
        </div>
        {zone && (
          <div className="code" data-space-identifier={zone.spaceIdentifier}>
            {zone.referenceCode}
          </div>
        )}
        <h2>{item.title}</h2>
        <Control
          className="icon close"
          id="dismiss"
          aria-label="Close details"
          onClick={() => select(null)}
        >
          <X />
        </Control>
      </>
    )
    if (zone) {
      const door = model.roomDoors.find((d) => d.zone === zone)
      const doorLabel = () => (door?.slide.requested ? 'Close room door' : 'Open room door')
      ui.content('roomLabel', doorLabel())
      ui.content(
        'inspector',
        <>
          {heading}
          <p>{zone.detail}</p>
          {zone.size && (
            <div className="roomSize">
              {zone.size.map((n) => n.toFixed(2)).join(' × ')} m · wall centers
            </div>
          )}
          <Control
            id="focus"
            onClick={() => {
              nav.lookAtZone(zone)
              if (isSmall()) select(null)
            }}
          >
            <Focus />
            Focus area
          </Control>
          {door && (
            <Control
              id="roomSwitch"
              onClick={() => {
                door.slide.requested = !door.slide.requested
                ui.content('roomLabel', doorLabel())
                draw()
              }}
            >
              <DoorOpen />
              <Readout name="roomLabel" />
            </Control>
          )}
          <Control
            id="enter"
            onClick={() => {
              mode('walk')
              nav.walkHome(zone)
            }}
          >
            <Footprints />
            Walk here
          </Control>
        </>,
      )
      return
    }
    const rows: [string, string][] = []
    const row = (label: string, value: string) => rows.push([label, value])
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
    ui.content(
      'inspector',
      <>
        {heading}
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {nav.mode !== 'walk' && (
          <Control
            id="focus"
            onClick={() => {
              nav.focus(item)
              if (isSmall()) select(null)
            }}
          >
            <Focus />
            Focus view
          </Control>
        )}
        {item.id === 'T01' && (
          <Control id="enter" onClick={() => mode('tree')}>
            <Trees />
            Tree &amp; atrium
          </Control>
        )}
        {(item.id === 'B01' || (plate && nav.mode === 'exploded')) && (
          <Control id="enter" onClick={() => choose(plate ? plates.indexOf(plate) : 0)}>
            <ArrowRight />
            Open interior
          </Control>
        )}
      </>,
    )
  }
  function updateLayers() {
    for (const id of layers) {
      const hidden =
        (id === 'dome' && !['campus', 'walk'].includes(nav.mode)) ||
        (id === 'labels' && ['walk', 'exploded'].includes(nav.mode)) ||
        (id === 'facade' && ['plan', 'walk'].includes(nav.mode))
      ui.set('layer-' + id, { hidden, checked: state[id] })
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
    ui.content('hint', null)
    const parts: [LucideIcon, string][] =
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
    ui.content(
      'hint',
      parts.map(([Icon, text]) => (
        <span key={text}>
          <Icon />
          {text}
        </span>
      )),
    )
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
  for (const group of ['traces', 'networks'])
    ui.content(
      group,
      filters
        .filter(([k]) => k in systems === (group === 'traces'))
        .map(([k, title]) => (
          <Control
            key={k}
            id={'sys-' + k}
            onClick={() => setFilter(k === model.services.filter ? 'all' : k)}
          >
            {title}
          </Control>
        )),
    )
  function serviceUI() {
    const f = model.services.filter
    const active = f !== 'off'
    ui.show('servicePanel', active)
    syncPage()
    viewer.classList.toggle('services', active)
    ui.set('layers', {
      hidden:
        active ||
        framing.active ||
        nav.mode === 'climate' ||
        nav.mode === 'energy' ||
        nav.mode === 'water' ||
        nav.mode === 'landscape' ||
        nav.mode === 'tree' ||
        nav.mode === 'envelope',
    })
    ui.set('riser', { pressed: nav.mode === 'exploded' })
    ui.set('floormap', { pressed: nav.mode === 'plan' })
    for (const [k] of filters) ui.set('sys-' + k, { pressed: k === f })
    ui.content(
      'systemNote',
      notes[f] + (nav.mode === 'exploded' ? ' Dashes span the 8 m display gaps.' : ''),
    )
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
  ui.click('closeServices', () => setFilter('off'))
  ui.click('floormap', () => mode('plan'))
  ui.click('riser', () => mode('exploded'))
  for (const [index, id] of ['northShaft', 'southShaft'].entries()) {
    ui.click(id, () => {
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
    })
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
    ui.set('treePanel', { hidden: next !== 'tree' })
    if (next === 'tree') {
      expandTree(!isSmall())
      setTreeView('whole', false)
    }
    serviceUI()
    viewer.dataset.mode = next
    syncPage()
    get('sidebar').scrollTop = 0
    ui.set('storeys', {
      hidden:
        next === 'climate' ||
        next === 'energy' ||
        next === 'water' ||
        next === 'landscape' ||
        next === 'tree' ||
        next === 'envelope' ||
        next === 'campus' ||
        (next === 'exploded' && !framing.active),
    })
    frameView.update()
    frameViewer()
    showFloors(!isSmall() && next !== 'walk')
    expand(!isSmall() && next !== 'walk' && innerHeight >= 810)
    ui.set('stick', { hidden: next !== 'walk' })
    ui.set('position', { hidden: next !== 'walk' })
    updateLayers()
    hint()
    if (isSmall()) expand(false)
    canvas.style.cursor = ''
    ui.set('walkHint', { hidden: next !== 'walk' })
  }
  let previousView: ReturnType<typeof nav.state> | undefined
  let previousLevel = 0
  let previousMode: Mode = 'orbit'
  function closeStructure() {
    if (!framing.active) return
    frameView.inspect(null)
    framing.active = false
    ui.set('frameKey', { hidden: true })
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
  const frameView = frameUI(ui, model.frame, nav, {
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
  const skin = envelopeUI(ui, model.envelope, nav, {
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
  const deck = outdoorUI(ui, model.outdoor, nav, {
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
  const climate = climateUI(ui, scene, energyScene, waterScene, nav, {
    compact: isSmall,
    close: () => mode('orbit'),
    draw,
    relight: () => light.relight(),
  })
  const energy = energyUI(ui, energyScene, nav, {
    compact: isSmall,
    close: () => mode('orbit'),
    draw,
    relight: () => light.relight(),
  })
  const water = waterUI(ui, waterScene, nav, {
    compact: isSmall,
    close: () => mode('orbit'),
    draw,
    relight: () => light.relight(),
  })
  const { botany } = model
  const treeIcons = { whole: Trees, crown: Leaf, garden: Shrub, roots: GitFork }
  const treeButtons = Object.keys(treeViews) as TreeView[]
  ui.content(
    'treeViews',
    treeButtons.map((key) => {
      const Icon = treeIcons[key]
      return (
        <Control key={key} id={'tree-' + key} onClick={() => setTreeView(key)}>
          <Icon />
          {treeViews[key].title}
        </Control>
      )
    }),
  )
  const treeSwitches = [
    ['foliage', 'Foliage', Leaf],
    ['roots', 'Buttress roots', GitFork],
    ['planting', 'Understory', Sprout],
  ] as const
  ui.content(
    'treeParts',
    treeSwitches.map(([key, title, Icon]) => (
      <LayerSwitch
        key={key}
        id={'show-' + key}
        icon={Icon}
        onClick={() => {
          botany[key] = !botany[key]
          refreshTree()
        }}
      >
        {title}
      </LayerSwitch>
    )),
  )
  function refreshTree() {
    for (const [key] of treeSwitches)
      ui.set('show-' + key, { hidden: botany.section && key === 'foliage', checked: botany[key] })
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
    for (const t of treeButtons) ui.pressed('tree-' + t, t === key)
    refreshTree()
    if (move) nav.treeView(key)
    if (isSmall()) expandTree(false)
  }
  function expandTree(open: boolean) {
    ui.set('treeToggle', { expanded: open })
    ui.show('treeBody', open)
  }
  ui.click('treeToggle', () => expandTree(!!ui.get('treeBody').hidden))
  ui.click('studyTree', () => mode('tree'))
  ui.click('treeExterior', () => {
    model.envelope.state.tree = true
    mode('envelope')
  })
  ui.click('walkGarden', () => {
    state.trees = true
    mode('walk')
    nav.walkGarden()
  })
  document.addEventListener(
    'focusin',
    (event) => {
      if (event.target instanceof Element && event.target.closest('[data-slot="sheet-content"]'))
        nav.clear()
    },
    { signal },
  )
  ui.content(
    'layerOptions',
    layers.map((id) => (
      <LayerSwitch key={id} id={'layer-' + id} icon={layerNames[id][1]} onClick={() => toggle(id)}>
        {layerNames[id][0]}
      </LayerSwitch>
    )),
  )
  function expand(open: boolean) {
    ui.set('layersToggle', { expanded: open })
    ui.show('layersContent', open)
    if (open && isSmall()) showFloors(false)
    draw()
  }
  expand(!isSmall())
  ui.click('layersToggle', () => expand(!!ui.get('layersContent').hidden))
  ui.click('iso', () => {
    route.close()
    if (nav.mode !== 'orbit') mode('orbit')
    nav.iso()
    select(null)
  })
  ui.click('reset', () => {
    if (nav.mode === 'climate') return climate.focus()
    if (nav.mode === 'energy') return energy.focus()
    if (nav.mode === 'water') return water.focus()
    if (nav.mode === 'landscape') return deck.reset()
    if (nav.mode === 'tree') return setTreeView('whole')
    if (nav.mode === 'envelope') return skin.inspect()
    route.close()
    nav.home()
    select(null)
  })
  ui.click('compass', nav.faceNorth)
  ui.click('plus', () => nav.zoom(1.28))
  ui.click('minus', () => nav.zoom(1 / 1.28))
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
    ui.set('walkHint', { hidden: true })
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
  const lighting = lightingUI(ui, illumination, {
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
  ui.click(roomAction.id, () => {
    const room = nearbyRoom()
    if (!room || room.nearby(nav.feet, 0.32)) return
    room.slide.requested = !room.slide.requested
    draw()
  })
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
    if (k === 'e' && !ui.get('roomAction').hidden) roomAction.click()
    if (k === 'e' && !ui.get('liftCall').hidden) get('liftCall').click()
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
  function visit(next: string, savedLevel?: number, initial = false) {
    if (framing.active) closeStructure()
    if (lighting.open) lighting.show(false)
    if (model.services.filter !== 'off') setFilter('off')
    route.close()
    if (savedLevel !== undefined && Number.isInteger(savedLevel) && plates[savedLevel])
      nav.choose(savedLevel)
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
      } else if (next === 'elevator') ui.get('elevator').onClick?.()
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
  visit(view, initialLevel, true)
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
    ui.set('layer-labels', { checked: state.labels && route.active !== 'stairs' })
    ui.set('liftCall', {
      hidden:
        nav.mode !== 'walk' ||
        !liftStops[nav.level] ||
        route.locked ||
        !ui.get('storeyBody').hidden ||
        Math.hypot(nav.feet.x + 10.82, nav.feet.y) > 1.95,
    })
    const room =
      nav.mode === 'walk' &&
      !route.locked &&
      ui.get('liftCall').hidden &&
      ui.get('storeyBody').hidden
        ? nearbyRoom()
        : undefined
    ui.set('roomAction', { hidden: !room || room.nearby(nav.feet, 0.32) })
    if (room && !ui.get('roomAction').hidden) {
      const value = (room.slide.requested ? 'Close' : 'Open') + ' door · E'
      ui.content('roomActionLabel', value)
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
      ui.content('position', `X ${p.x.toFixed(1)}   Y ${(-p.z).toFixed(1)}   Z ${p.y.toFixed(1)} m`)
    }
    const angle = (nav.northAngle() * 180) / Math.PI
    get('needle').setAttribute('transform', `rotate(${nav.mode === 'walk' ? -angle : angle} 44 44)`)
    const unit = nav.pixelsPerMeter
    const size =
      [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((v) => v * unit >= (isSmall() ? 51 : 88)) || 200
    get('scale').style.width = size * unit + 'px'
    ui.content('distance', size + ' m')
    ui.show('loading', false)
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
      ui.content('loading', 'Restoring the 3D view…')
      ui.show('loading', true)
    },
    { signal },
  )
  canvas.addEventListener('webglcontextrestored', () => {
    paused = false
    light.relight()
    resize()
  })
  function capture() {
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
    capture,
    visit,
    exit,
    mode,
    dispose() {
      clearTimeout(timer)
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
