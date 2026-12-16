import * as T from 'three'
import {
  createElement,
  type IconNode,
  Orbit,
  Map,
  ArrowUpRight,
  Camera,
  Plus,
  Minus,
  Scan,
  Trees,
  Globe,
  Tags,
  House,
  ChevronRight,
  ChevronLeft,
  Route,
  Layers,
  Play,
  Pause,
  X,
  PanelLeft,
  Footprints,
  Truck,
  FlaskConical,
  Users,
  Focus,
  RotateCcw,
  MapPin,
  Warehouse,
  Plane,
  Sprout,
  Zap,
  Droplets,
  Landmark,
  Boxes,
  Maximize,
  Minimize,
} from 'lucide'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import {
  createExpansion,
  expansionPlan as plan,
  journeys as originalJourneys,
  dimensions,
  type ZoneId,
  type FootprintId,
  type JourneyId,
} from '@aesircodeworks/eco-campus/expansion'
import { studio } from '../rendering/studio'
import { siteViews } from './views'
import './explorer.css'
import './terrain.css'
import {
  createTerrainSite,
  terrainJourneys,
  deckLevel,
  levels,
} from '@aesircodeworks/eco-campus/terrain'
import { fieldWalk } from './fieldWalk'
import { studyControls, areas, profile, studyAreas, type Area } from './terrainPanel'

const shortNames: Record<ZoneId, string> = {
  C: 'Campus',
  V: 'Village',
  A: 'VTOL',
  B: 'Station',
  F: 'Food',
  S: 'Repair',
  E: 'Energy',
  W: 'Water',
}
const zones: Record<ZoneId, [string, IconNode, string]> = {
  C: [
    'Central campus',
    Landmark,
    'The P01 core stays fixed around the tree at J10. Open the original viewer to explore B01, its interiors and building systems.',
  ],
  V: [
    'Forest village',
    House,
    'Seventeen two-bedroom homes serve 34 residents. Private lanes connect the lodge, care facilities and covered walk to G04.',
  ],
  A: [
    'VTOL terminal',
    Plane,
    'A sheltered pavilion welcomes up to 12 visitors. The south platform reserves space for the separate aircraft project.',
  ],
  B: [
    'Rain field station',
    FlaskConical,
    'A hosted visit branches off the public walk at the rain gauge. Follow the instruments from the deck.',
  ],
  F: [
    'Food production',
    Sprout,
    'Two growing houses share a harvest and wash station. Food yield and supply needs remain open.',
  ],
  S: [
    'Receiving & repair',
    Warehouse,
    'Freight from the east reaches the stores and workshop before joining the resident approach at the north junction.',
  ],
  E: [
    'Energy',
    Zap,
    'The solar array and storage hall reserve space for an off-grid study. Output and autonomy remain unverified.',
  ],
  W: [
    'Water & recovery',
    Droplets,
    'Separate studies for treatment, storm storage and outbound waste. The storm basin has no approved discharge route.',
  ],
}
const trips: Record<JourneyId, [string, IconNode, string, string, string]> = {
  visitor: [
    'Visitor arrival',
    Footprints,
    'Pavilion to tree building',
    'The covered walk enters G01, circles the forum and reaches E01 without crossing the sunken bowl.',
    'A1 · T1 · G01 · G02 · E01',
  ],
  resident: [
    'Resident commute',
    Users,
    'Lodge to north entrance',
    'The private walk joins deliveries at (0, 82). The final 60 m to E08 is shared.',
    'V1 · R1 · J1 · G04 · E08',
  ],
  freight: [
    'Freight delivery',
    Truck,
    'Terminal to north entrance',
    'Follow the east service lane past receiving. The final approach needs coordination with resident shifts.',
    'A1 · S3 · S4 · J1 · G04 · E08',
  ],
  field: [
    'Hosted field visit',
    FlaskConical,
    'Rain gauge to deck',
    'Leave the canopy walk at the gauge and reach the instrument deck. Returning the same way adds another 73 m.',
    'T1 · T2 · B1',
  ],
}
const ids = Object.keys(zones) as ZoneId[]
const lots = Object.keys(plan.footprints) as FootprintId[]
const tripIds = Object.keys(trips) as JourneyId[]
function glyph(node: IconNode) {
  return createElement(node, { 'aria-hidden': 'true' }).outerHTML
}
function control(id: string, title: string, node: IconNode, label = '') {
  return (
    '<button id="mp-' +
    id +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    '">' +
    glyph(node) +
    (label ? '<span>' + label + '</span>' : '') +
    '</button>'
  )
}
const byId = (id: string) => document.getElementById('mp-' + id)!
const bind = (id: string, fn: () => void) => {
  byId(id).onclick = fn
}
const press = (id: string, value: boolean) => byId(id).setAttribute('aria-pressed', String(value))
const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
const measurement = ([x, y, a, b]: number[]) => fmt(a - x) + ' × ' + fmt(b - y) + ' m'
const shape = (r: number[]) => [
  [r[0], r[1]],
  [r[2], r[1]],
  [r[2], r[3]],
  [r[0], r[3]],
]
const bounds = plan.frame.extent_xy
const extent = (pts: number[][]) => {
  const x = pts.map((p) => p[0]),
    y = pts.map((p) => p[1])
  return [Math.min(...x) - 14, Math.min(...y) - 14, Math.max(...x) + 14, Math.max(...y) + 14]
}

export function explorer(
  canvas: HTMLCanvasElement,
  viewer: HTMLElement,
  loading: HTMLElement,
  relief: boolean,
  signal: AbortSignal,
) {
  const revision = relief ? 'MP-X02' : 'MP-X01'
  const journeys = relief ? terrainJourneys : originalJourneys
  let area: Area | undefined
  document.body.classList.add('mp')
  document.title = 'Eco Campus · ' + revision + ' Master plan'
  const head = document.querySelector('header')!
  const mark = head.querySelector('.mark')!.outerHTML
  head.innerHTML = `<a class="mp-identity" href="#home" title="Home" aria-label="Eco Campus home">${mark}<h1>Eco Campus</h1><b>${revision}</b></a>
    <div class="mp-toggle" id="mp-views">${control('orbit', 'Orbit view', Orbit, 'Orbit')}${control('plan', 'North-up plan', Map, 'Plan')}${relief ? control('walk', 'Ground view', Footprints, 'Walk') : ''}</div>
    <div class="mp-actions">${control('capture', 'Capture white model', Camera)}${control('fullscreen', 'Full screen', Maximize)}
    <a href="#interior" title="Open the original P03.11 viewer">Tree building ${glyph(ArrowUpRight)}</a></div>`
  viewer.dataset.mode = relief ? 'terrain' : 'expansion'
  viewer.setAttribute('aria-label', revision + ' master plan')
  canvas.setAttribute(
    'aria-label',
    'Expanded site. Drag to orbit, right drag to pan, scroll to zoom. Select a place or use the site index.',
  )
  viewer.replaceChildren(canvas)
  viewer.insertAdjacentHTML(
    'beforeend',
    `
    <svg id="mp-map" aria-hidden="true">
      <polygon id="mp-outline"/><polyline id="mp-halo"/><polyline id="mp-track"/>
      <polyline id="mp-progress"/><circle id="mp-marker" r="6"/>
    </svg>
    <div id="mp-pins"></div>
    <aside id="mp-index" aria-label="Site index">
      <div class="mp-index-head"><strong>Master plan</strong>${control('close', 'Collapse site index', X)}</div>
      <div id="mp-tabs" class="mp-toggle">${control('places', 'Places', Layers, 'Places')}${control('routes', 'Journeys', Route, 'Journeys')}</div>
      <div id="mp-content"></div>
    </aside>
    ${control('open', 'Open site index', PanelLeft, 'Master plan')}
    <div id="mp-tools">
      ${control('forest', 'Forest', Trees, 'Forest')}${control('dome', 'Dome', Globe, 'Dome')}
      ${control('roofs', 'Covered walks', House, 'Walk roofs')}${control('labels', 'Labels', Tags, 'Labels')}
    </div>
    <div id="mp-navigation">
      <button id="mp-north" aria-label="Face north" title="Face north"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="23"/><text x="25" y="13">N</text><path d="M25 16L31 37L25 32L19 37Z"/></svg></button>
      ${control('fit', 'Fit view', Scan)}<div>${control('in', 'Zoom in', Plus)}${control('out', 'Zoom out', Minus)}</div>
    </div>
    <div id="mp-scale"></div>
    <div id="mp-note">EC-LOCAL &nbsp; / &nbsp; Concept study</div>`,
  )
  viewer.append(loading)
  const scene = new T.Scene()
  const light = studio(scene, canvas)
  // Static scale figures in P01 stand on the proposed cart lane.
  const model = relief
    ? createCampus({}, { openDomeSills: true, omit: ['people'] })
    : createCampus()
  const site = relief ? createTerrainSite() : undefined
  const expansion = site ?? createExpansion()
  if (site) {
    byId('note').textContent = 'EC-LOCAL  /  Illustrative terrain'
    viewer.classList.add('tx')
  }
  scene.add(model.root, expansion.root)
  // Fit a single fixed directional shadow volume to the whole 600 × 500 m tabletop.
  light.sun.position.set(-420, 670, 350)
  Object.assign(light.sun.shadow.camera, { near: 5, far: 1500 })
  light.sun.shadow.camera.updateProjectionMatrix()
  scene.background = new T.Color(0xe9eeeb)
  const layers = {
    ...normalLayers,
    trees: true,
    dome: true,
    people: true,
    facade: true,
    labels: true,
  }
  let dirty = true,
    overlayDirty = true,
    compact = false,
    open = true,
    showTrips = false
  let zone: ZoneId | undefined, lot: FootprintId | undefined, trip: JourneyId | undefined
  let playing = false,
    follow = false,
    metres = 0
  const index = byId('index'),
    content = byId('content')
  const draw = () => {
    dirty = true
  }
  const views = siteViews(canvas, draw)
  const walk = site ? fieldWalk(viewer, canvas, draw, () => ground(false), signal) : undefined
  const panel = site
    ? studyControls(viewer, site, sync, (key) => {
        ground(false)
        showTrips = playing = follow = false
        zone = lot = trip = undefined
        area = key
        open = !compact
        renderIndex()
        size(false)
      })
    : undefined
  function ground(on: boolean) {
    if (!walk || walk.active === on) return
    views.cancel()
    views.orbit.enabled = !on
    walk.enable(on)
    press('walk', on)
    press('orbit', !on && !views.plan)
    press('plan', !on && views.plan)
    if (on) {
      panel?.open(false)
      if (!trip) throw new Error('Choose a journey first')
      if (site) site.circulation.visible = false
      panel?.sync()
      follow = playing = false
      open = true
      index.hidden = false
      byId('open').hidden = true
      updateTravel()
    } else {
      playing = false
      updateTravel()
      size(true)
    }
    draw()
  }
  if (walk) {
    press('walk', false)
    bind('walk', () => {
      if (!trip) selectTrip('visitor')
      ground(!walk.active)
    })
    walk.action.onclick = () => {
      playing = false
      walk.setFree(!walk.free)
      if (!walk.free) updateTravel()
      draw()
    }
  }
  const pins = byId('pins')
  const map = byId('map')
  const travel = () => (trip ? journeys[trip] : undefined)
  const rect = () =>
    area
      ? studyAreas[area]
      : lot
        ? plan.footprints[lot].rect
        : zone
          ? plan.zones[zone].rect
          : trip
            ? extent(journeys[trip].points)
            : bounds
  const sticky = () => compact && !!trip && open
  function fit(now = false, reset = false) {
    if (follow && trip) views.follow(journeys[trip].at(metres))
    else views.focus(rect(), now, reset)
  }
  function size(instant = true) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const small = w <= 800 || h <= 490
    if (small !== compact) {
      compact = small
      open = walk?.active || !compact
    }
    index.hidden = !open
    const side = !compact && open ? index.offsetWidth + 32 : 0
    byId('open').hidden = open
    viewer.classList.toggle('mp-small', compact)
    viewer.classList.toggle('mp-expanded', open)
    const bottom = sticky() ? index.offsetHeight + 22 : compact ? 68 : 78
    byId('open').querySelector('span')!.textContent =
      compact && zone ? (lot ? lot + ' · ' + measurement(rect()) : zones[zone][0]) : 'Master plan'
    views.resize(w, h, side, compact ? 64 : 22, bottom)
    if (walk?.active) {
      if (!walk.free) updateTravel()
      draw()
    } else fit(instant)
  }
  function toggleIndex(on: boolean) {
    open = on
    index.hidden = !on
    size(false)
    byId(on ? 'close' : 'open').focus({ preventScroll: true })
  }
  function sync() {
    model.sync('campus', layers, 0)
    panel?.sync()
    light.relight()
    press('forest', expansion.trees.visible)
    press('roofs', expansion.canopies.visible)
    press('dome', layers.dome)
    press('labels', layers.labels)
    draw()
  }
  function camera(planView: boolean) {
    ground(false)
    views.setPlan(planView)
    press('plan', planView)
    press('orbit', !planView)
    if (follow) {
      follow = false
      press('follow', false)
    }
    fit(false, true)
  }
  function choose(z?: ZoneId, f?: FootprintId) {
    ground(false)
    area = undefined
    panel?.open(false)
    trip = undefined
    playing = follow = showTrips = false
    zone = z
    lot = f
    open = !compact
    renderIndex()
    size(false)
  }
  function selectTrip(key: JourneyId) {
    ground(false)
    area = undefined
    panel?.open(false)
    zone = lot = undefined
    playing = follow = false
    metres = 0
    trip = key
    showTrips = true
    open = true
    renderIndex()
    size(false)
  }
  function list(routes: boolean) {
    ground(false)
    area = undefined
    panel?.open(false)
    playing = follow = false
    zone = lot = trip = undefined
    showTrips = routes
    open = true
    renderIndex()
    size(false)
  }
  function row(icon: IconNode, title: string, text: string, attrs: string) {
    return (
      '<button class="mp-row" ' +
      attrs +
      '>' +
      glyph(icon) +
      '<span>' +
      title +
      (text ? '<small>' + text + '</small>' : '') +
      '</span>' +
      glyph(ChevronRight) +
      '</button>'
    )
  }
  function stats(a: string, b: string) {
    return '<div class="mp-stats"><span>' + a + '</span><span>' + b + '</span></div>'
  }
  function renderIndex() {
    index.hidden = !open
    press('places', !showTrips)
    press('routes', showTrips)
    content.scrollTop = 0
    let html = ''
    if (area) {
      const [name, text] = areas[area]
      html =
        control('back', 'All places', ChevronLeft, 'All places') +
        '<h2>' +
        name +
        '</h2><p>' +
        text +
        '</p>' +
        (area === 'approach'
          ? row(Users, 'Resident route', 'West lane', 'data-trip="resident"') +
            row(Truck, 'Cart route', 'East lane', 'data-trip="freight"')
          : area === 'walk'
            ? row(Footprints, 'Visitor arrival', 'T1 to E01', 'data-trip="visitor"')
            : '') +
        control('layers', 'Study layers', Layers, 'Site layers')
    } else if (trip) {
      const [name, , ends, brief, stops] = trips[trip]
      const desc =
        relief && trip === 'resident'
          ? 'R1 drops from the village to a dedicated western pedestrian lane on the final 60 m.'
          : relief && trip === 'freight'
            ? 'Transfer supplies to a small cart. Stay in the 2.8 m east lane from the north junction to E08.'
            : brief
      const len = journeys[trip].length
      html =
        control('back', 'All journeys', ChevronLeft, 'All journeys') +
        '<h2>' +
        name +
        '</h2><p>' +
        ends +
        '</p><div class="mp-stripe">' +
        stops +
        '</div>' +
        '<div id="mp-player"><div>' +
        control('play', 'Play journey', Play) +
        '<input id="mp-seek" type="range" aria-label="Distance along journey" min="0" max="' +
        len +
        '" step="any" value="0">' +
        control('follow', 'Follow marker', Focus) +
        '</div><output id="mp-distance"></output></div>' +
        (relief ? profile(trip) : '') +
        '<p class="mp-desc">' +
        desc +
        '</p>'
    } else if (zone) {
      const z = plan.zones[zone]
      const item = lot ? plan.footprints[lot] : z
      const [a, b, c, d] = item.rect
      const name = lot ? (lot.startsWith('H') ? 'Home ' + lot.slice(1) : item.name) : zones[zone][0]
      html =
        control('back', 'Go back', ChevronLeft, lot ? zones[zone][0] : 'All places') +
        '<h2>' +
        name +
        '</h2>' +
        stats(measurement(item.rect), lot ? fmt((c - a) * (d - b)) + ' m²' : fmt(z.area_m2) + ' m²')
      if (lot) {
        const { x, y } = dimensions(item.rect)
        html +=
          '<p class="mp-stripe">' +
          lot +
          ' &nbsp; / &nbsp; X ' +
          x +
          ' &nbsp; Y ' +
          y +
          '</p><p>' +
          (lot.startsWith('H')
            ? 'Two private bedrooms with a sheltered porch and a 2 m link to the village lane.'
            : zones[zone][2]) +
          '</p>'
      } else {
        html += '<p>' + zones[zone][2] + '</p>'
        if (zone === 'C')
          html +=
            '<a href="#interior">Explore the tree building ' +
            glyph(ArrowUpRight) +
            '</a><a href="#safety">Review safety ' +
            glyph(ArrowUpRight) +
            '</a>'
        else
          html += lots
            .filter((k) => plan.footprints[k].zone === zone)
            .map((k) =>
              row(
                k.startsWith('H') ? House : Boxes,
                k + ' · ' + (k.startsWith('H') ? 'Two bedrooms' : plan.footprints[k].name),
                '',
                'data-lot="' + k + '"',
              ),
            )
            .join('')
      }
    } else if (showTrips) {
      html =
        '<p>Trace a route or follow its progress across the site.</p>' +
        tripIds
          .map((k) =>
            row(trips[k][1], trips[k][0], fmt(journeys[k].length) + ' m', 'data-trip="' + k + '"'),
          )
          .join('')
    } else {
      html =
        row(MapPin, 'Entire site', '30 ha · 600 × 500 m', 'id="mp-all"') +
        ids.map((k) => row(zones[k][1], zones[k][0], '', 'data-zone="' + k + '"')).join('') +
        '<div class="mp-foot">' +
        glyph(Trees) +
        '20.69 ha forest reserve</div>'
    }
    content.innerHTML = html
    if (area) bind('layers', () => panel?.open(true))
    if (zone || trip || area) bind('back', () => (lot ? choose(zone) : list(showTrips)))
    if (!showTrips && !zone && !area)
      bind('all', () => {
        choose()
        fit(false, true)
      })
    if (trip) {
      bind('play', () => {
        if (metres >= travel()!.length) metres = 0
        playing = !playing
        updateTravel()
      })
      bind('follow', () => {
        follow = !follow
        updateTravel()
        fit()
      })
      if (walk) byId('follow').toggleAttribute('disabled', walk.active)
      const seek = byId('seek') as HTMLInputElement
      seek.oninput = () => {
        playing = false
        metres = seek.valueAsNumber
        updateTravel()
      }
      updateTravel()
    }
    content
      .querySelectorAll<HTMLButtonElement>('[data-zone],[data-trip],[data-lot]')
      .forEach((b) => {
        const d = b.dataset
        b.onclick = () =>
          d.trip
            ? selectTrip(d.trip as JourneyId)
            : d.lot
              ? choose(zone, d.lot as FootprintId)
              : choose(d.zone as ZoneId)
      })
    updatePins()
    draw()
  }
  function updateTravel() {
    const current = travel()
    if (!current) return
    metres = Math.min(metres, current.length)
    if (metres >= current.length) playing = false
    const action = playing
      ? 'Pause journey'
      : metres >= current.length
        ? 'Replay journey'
        : 'Play journey'
    const button = byId('play')
    if (button.dataset.action !== action) {
      button.setAttribute('aria-label', action)
      button.dataset.action = button.title = action
      button.innerHTML = glyph(playing ? Pause : metres >= current.length ? RotateCcw : Play)
    }
    press('follow', follow)
    ;(byId('seek') as HTMLInputElement).value = String(metres)
    byId('distance').textContent = fmt(metres) + ' / ' + fmt(current.length) + ' m'
    if (trip && walk) {
      byId('follow').toggleAttribute('disabled', walk.active)
      walk.sample(trip, metres)
      const [x, y] = current.at(metres)
      document.getElementById('tx-level')!.textContent =
        'Z ' + deckLevel(trip, y, x).toFixed(2) + ' m'
      document
        .getElementById('tx-chain')!
        .setAttribute('transform', 'translate(' + (200 * metres) / current.length + ' 0)')
    }
    if (follow) views.follow(current.at(metres))
    overlayDirty = true
  }
  function updatePins() {
    pins.replaceChildren()
    if (area) return
    const pin = (label: string, x: number, y: number, z: number, click?: () => void) => {
      const el = document.createElement('button')
      el.textContent = label
      el.dataset.xyz = [
        x,
        y,
        z + (site ? (trip ? deckLevel(trip, y, x) : zone ? levels[zone] : 0) : 0),
      ].join(',')
      if (click) el.onclick = click
      else el.disabled = true
      pins.append(el)
    }
    if (trip) {
      const current = journeys[trip]
      const [x, y] = current.points[0],
        [a, b] = current.points.at(-1)!
      const [start, end] = trips[trip][2].split(' to ')
      pin(start, x, y, 5)
      pin(end[0].toUpperCase() + end.slice(1), a, b, 5)
    } else if (lot) {
      const { x, y } = dimensions(plan.footprints[lot].rect)
      pin(lot, x, y, 11, () => toggleIndex(true))
    } else if (zone && zone !== 'C') {
      for (const k of lots) {
        const p = plan.footprints[k]
        if (p.zone !== zone) continue
        const { x, y } = dimensions(p.rect)
        pin(k, x, y, k.startsWith('H') ? 5 : 9, () => choose(zone, k))
      }
    } else if (zone === 'C') {
      pin('Tree building', 0, 0, 40, () => {
        location.hash = 'interior'
      })
      pin('G01', 0, -90, 0)
      pin('G04', 0, 70, 0)
    } else
      for (const k of ids) {
        const { x, y } = dimensions(plan.zones[k].rect)
        pin(zones[k][0], x, y, k === 'C' ? 45 : 10, () => choose(k))
        const button = pins.lastElementChild!
        button.setAttribute('aria-label', zones[k][0])
        button.setAttribute('title', zones[k][0])
        button.setAttribute('data-short', shortNames[k])
      }
  }
  function annotate(moved: boolean) {
    if (walk?.active) return
    const project = ([x, y]: number[]) => {
      const p = views.project(
        x,
        y,
        trip && site ? deckLevel(trip, y, x) : site && zone ? levels[zone] : 0,
      )
      return p.x.toFixed(1) + ',' + p.y.toFixed(1)
    }
    map.style.display = trip || zone ? 'block' : 'none'
    if (trip || zone) {
      const line = (id: string, coords: number[][]) =>
        byId(id).setAttribute('points', coords.map(project).join(' '))
      if (moved) line('outline', zone ? shape(rect()) : [])
      const current = travel()
      if (moved) {
        line('halo', current?.points ?? [])
        line('track', current?.points ?? [])
      }
      const at = current?.at(metres) ?? [0, 0]
      line(
        'progress',
        current ? [...current.points.filter((_, i) => current.distances[i] < metres), at] : [],
      )
      const { x, y } = views.project(at[0], at[1], trip && site ? deckLevel(trip, at[1], at[0]) : 0)
      byId('marker').style.display = trip ? '' : 'none'
      byId('marker').setAttribute('cx', String(x))
      byId('marker').setAttribute('cy', String(y))
    }
    if (!moved) return
    pins.hidden = !layers.labels
    const occupied: number[][] = []
    const compact = canvas.clientWidth <= 520 || window.innerHeight <= 540
    for (const node of pins.querySelectorAll('button')) {
      if (node.dataset.short) {
        const label = compact ? node.dataset.short : node.title
        if (node.textContent !== label) node.textContent = label
      }
      const [x, y, z] = node.dataset.xyz!.split(',').map(Number)
      const point = views.project(x, y, z)
      const left = Math.round(point.x),
        top = Math.round(point.y)
      const w = node.offsetWidth / 2
      // Try a longer leader before hiding two nearby place names on a small map.
      const overlaps = (y: number) =>
        occupied.some(([u, v, r]) => Math.abs(left - u) < w + r + 3 && Math.abs(y - v) < 26)
      const raised = Boolean(compact && node.dataset.short && overlaps(top))
      node.toggleAttribute('data-raised', raised)
      const labelTop = raised ? top - 48 : top
      const hide =
        left - w < 3 ||
        left + w > canvas.clientWidth - 3 ||
        labelTop < 44 ||
        top > canvas.clientHeight ||
        overlaps(labelTop)
      node.style.visibility = hide ? 'hidden' : 'visible'
      if (!hide) occupied.push([left, labelTop, w])
      node.style.left = left + 'px'
      node.style.top = top + 'px'
    }
    const angle = views.orbit.getAzimuthalAngle()
    byId('north').firstElementChild!.setAttribute('style', 'transform:rotate(' + angle + 'rad)')
    const scale =
      [1, 2, 5, 10, 20, 25, 50, 100, 200, 500]
        .filter((n) => n * views.camera.zoom < (compact ? 84 : 110))
        .at(-1) ?? 1
    byId('scale').textContent = scale + ' m'
    byId('scale').style.width = scale * views.camera.zoom + 'px'
  }
  const ray = new T.Raycaster()
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  let down: [number, number] | undefined
  canvas.addEventListener('pointerdown', (e) => {
    down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : undefined
  })
  canvas.addEventListener('pointercancel', () => {
    down = undefined
  })
  canvas.addEventListener('pointerup', (e) => {
    const start = down
    down = undefined
    if (!start || Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 5 || trip) return
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        1 - ((e.clientY - b.top) / b.height) * 2,
      ),
      views.camera,
    )
    const hit = ray.intersectObject(expansion.buildings)[0]
    if (hit) {
      const id = hit.object.parent!.name as FootprintId
      const target = plan.footprints[id].zone as ZoneId
      choose(target, zone === target ? id : undefined)
      return
    }
    const p = ray.ray.intersectPlane(floor, new T.Vector3())
    if (!p) return
    const picked = ids.find((k) => {
      const [a, b, c, d] = plan.zones[k].rect
      return p.x >= a && p.x <= c && -p.z >= b && -p.z <= d
    })
    if (picked) choose(picked)
    else if (zone) choose()
  })
  views.orbit.addEventListener('start', () => {
    if (follow) {
      follow = false
      updateTravel()
    }
  })
  bind('forest', () => {
    expansion.trees.visible = !expansion.trees.visible
    if (site) site.forest.tall.visible = site.forest.levels.visible = expansion.trees.visible
    sync()
  })
  bind('roofs', () => {
    expansion.canopies.visible = !expansion.canopies.visible
    sync()
  })
  bind('dome', () => {
    layers.dome = !layers.dome
    sync()
  })
  bind('labels', () => {
    layers.labels = !layers.labels
    press('labels', layers.labels)
    draw()
  })
  bind('places', () => list(false))
  bind('routes', () => list(true))
  bind('open', () => toggleIndex(true))
  bind('close', () => {
    ground(false)
    playing = false
    follow = false
    updateTravel()
    toggleIndex(false)
  })
  bind('fit', () => {
    if (follow) {
      follow = false
      updateTravel()
    }
    fit(false, true)
  })
  bind('north', () => camera(true))
  bind('in', () => views.zoom(1.35))
  bind('out', () => views.zoom(1 / 1.35))
  bind('plan', () => camera(true))
  bind('orbit', () => camera(false))
  bind('capture', () => {
    const link = document.createElement('a')
    link.download = 'Eco-Campus-' + revision + '-' + (lot ?? zone ?? trip ?? 'site') + '.png'
    link.href = canvas.toDataURL()
    link.click()
  })
  bind('fullscreen', () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  })
  function syncFullscreen() {
    byId('fullscreen').innerHTML = glyph(document.fullscreenElement ? Minimize : Maximize)
  }
  syncFullscreen()
  document.addEventListener('fullscreenchange', syncFullscreen, { signal })
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && walk?.active) {
      ground(false)
      return
    }
    if (e.key === 'Escape' && panel?.visible) {
      panel.open(false)
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || walk?.active)
      return
    if (e.key === 'Escape') {
      if (lot) choose(zone)
      else if (zone || trip || area) list(showTrips)
      else toggleIndex(!open)
    }
    if (e.key.toLowerCase() === 'r') byId('fit').click()
    if (e.key === '+' || e.key === '=') views.zoom(1.25)
    if (e.key === '-') views.zoom(0.8)
  }
  window.addEventListener('keydown', onKey, { signal })
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      playing = false
      loading.textContent = 'Restoring the site model…'
      loading.hidden = false
    },
    { signal },
  )
  canvas.addEventListener('webglcontextrestored', () => {
    sync()
    resize()
  })
  function resize() {
    light.resize(canvas.clientWidth, canvas.clientHeight)
    size()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(viewer)
  renderIndex()
  press('orbit', true)
  press('plan', false)
  sync()
  resize()
  fit(true, true)
  let pending = 0
  let last = performance.now()
  function frame(time: number) {
    const dt = Math.min(Math.max(time - last, 0) / 1000, 1)
    last = time
    if (walk?.active) walk.step(dt)
    else views.tick(time)
    if (playing && trip) {
      metres += walk?.active
        ? dt * (trip === 'freight' ? 6 : 2.4)
        : (dt * journeys[trip].length) / 18
      updateTravel()
    }
    const moved = dirty
    if (dirty && !light.renderer.getContext().isContextLost()) {
      dirty = false
      light.draw(walk?.active ? walk.camera : views.camera, true, 415)
      overlayDirty = true
      loading.hidden = true
      canvas.dataset.ready = 'true'
    }
    if (overlayDirty) {
      annotate(moved)
      overlayDirty = false
    }
    pending = requestAnimationFrame(frame)
  }
  // Draw before the browser captures the incoming view transition.
  frame(last)
  return () => {
    cancelAnimationFrame(pending)
    observer.disconnect()
    views.orbit.dispose()
    expansion.dispose()
    model.dispose()
    light.dispose()
  }
}
