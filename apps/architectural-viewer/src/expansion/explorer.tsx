import {
  requireFacilityIdentity,
  requireZoneIdentity,
  siteIdentity,
  zoneIdentities,
  type ZoneIdentity,
} from '@aesircodeworks/eco-campus'
import { ViewLink } from '@/components/ViewLink'
import { Children, type ReactNode, Fragment } from 'react'
import { Control, type Controls, Input, Panel, Readout } from '@/components/Controls'
import * as T from 'three'
import {
  type LucideIcon,
  ArrowUpRight,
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
} from 'lucide-react'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import {
  createExpansion,
  expansionPlan as plan,
  journeys as originalJourneys,
  dimensions,
  zoneAt,
  type ZoneId,
  type FootprintId,
  type JourneyId,
} from '@aesircodeworks/eco-campus/expansion'
import { studio } from '../rendering/studio'
import { siteViews } from './views'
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
const zoneDetails: Record<ZoneId, [LucideIcon, string]> = {
  C: [
    Landmark,
    'The P01 core stays fixed around the tree at J10. Open the original viewer to explore the Tree Building, its interiors and building systems.',
  ],
  V: [
    House,
    'Seventeen two-bedroom homes serve 34 residents. Private lanes connect the lodge, care facilities and covered walk to G04.',
  ],
  A: [
    Plane,
    'A sheltered pavilion welcomes up to 12 visitors. The south platform reserves space for the separate aircraft project.',
  ],
  B: [
    FlaskConical,
    'A hosted visit branches off the public walk at the rain gauge. Follow the instruments from the deck.',
  ],
  F: [
    Sprout,
    'Two growing houses share a harvest and wash station. Food yield and supply needs remain open.',
  ],
  S: [
    Warehouse,
    'Freight from the east reaches the stores and workshop before joining the resident approach at the north junction.',
  ],
  E: [
    Zap,
    'The solar array and storage hall reserve space for an off-grid study. Output and autonomy remain unverified.',
  ],
  W: [
    Droplets,
    'Separate studies for treatment, storm storage and outbound waste. The storm basin has no approved discharge route.',
  ],
}
const trips: Record<JourneyId, [string, LucideIcon, string, string, string]> = {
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
const zones = Object.values(zoneIdentities)
function facilityLabel(key: FootprintId) {
  const facility = requireFacilityIdentity(key)
  return facility.referenceCode + ' · ' + facility.name
}
const lots = Object.keys(plan.footprints) as FootprintId[]
const tripIds = Object.keys(trips) as JourneyId[]
function glyph(Icon: LucideIcon) {
  return <Icon />
}
function control(id: string, title: string, node: LucideIcon, label = '') {
  return (
    <Control id={`mp-${id}`} title={title} aria-label={title}>
      {glyph(node)}
      {label ? <span>{label}</span> : ''}
    </Control>
  )
}
const byId = (id: string) => document.getElementById('mp-' + id)!
const fmt = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
const measurement = ([x, y, a, b]: readonly number[]) => fmt(a - x) + ' × ' + fmt(b - y) + ' m'
const shape = (r: readonly number[]) => [
  [r[0], r[1]],
  [r[2], r[1]],
  [r[2], r[3]],
  [r[0], r[3]],
]
const bounds = plan.frame.extent_xy
const extent = (pts: readonly (readonly number[])[]) => {
  const x = pts.map((p) => p[0]),
    y = pts.map((p) => p[1])
  return [Math.min(...x) - 14, Math.min(...y) - 14, Math.max(...x) + 14, Math.max(...y) + 14]
}

import { TerrainPanel } from './terrainPanel'
import { WalkPad } from './fieldWalk'
export function Site({ view, children }: { view: string; children: ReactNode }) {
  const relief = view === 'terrain'
  return (
    <>
      {children}
      <svg id="mp-map" aria-hidden="true">
        <polygon id="mp-outline" />
        <polyline id="mp-halo" />
        <polyline id="mp-track" />
        <polyline id="mp-progress" />
        <circle id="mp-marker" r="6" />
      </svg>
      <Panel id="mp-pins">
        <Readout name="mp-pins" />
      </Panel>
      <aside id="mp-index" aria-label="Site index">
        <div className="mp-index-head">
          <strong>{relief ? 'Terrain' : 'Master plan'}</strong>
          {control('close', 'Collapse site index', X)}
        </div>
        <div id="mp-tabs" className="mp-toggle">
          {control('places', 'Places', Layers, 'Places')}
          {control('routes', 'Journeys', Route, 'Journeys')}
        </div>
        <div id="mp-content" className="min-w-0 overscroll-contain">
          <Readout name="mp-content" />
        </div>
      </aside>
      {control('open', 'Places & journeys', PanelLeft, 'Places & journeys')}
      <div id="mp-tools" role="group" aria-label="Map layers">
        {control('forest', 'Forest', Trees, 'Forest')}
        {control('dome', 'Dome', Globe, 'Dome')}
        {control('roofs', 'Covered walks', House, 'Walk roofs')}
        {control('labels', 'Labels', Tags, 'Labels')}
      </div>
      <div id="mp-navigation" role="group" aria-label="Map navigation">
        <Control id="mp-north" aria-label="Face north" title="Face north">
          <svg viewBox="0 0 50 50">
            <circle cx="25" cy="25" r="23" />
            <text x="25" y="13">
              N
            </text>
            <path d="M25 16L31 37L25 32L19 37Z" />
          </svg>
        </Control>
        {control('fit', 'Fit view', Scan)}
        <div>
          {control('in', 'Zoom in', Plus)}
          {control('out', 'Zoom out', Minus)}
        </div>
      </div>
      <div id="mp-scale">
        <Readout name="mp-scale" />
      </div>
      <div id="mp-note">
        EC-LOCAL &nbsp; / &nbsp; {relief ? 'Illustrative terrain' : 'Concept study'}
      </div>
      {relief && (
        <>
          <TerrainPanel />
          <WalkPad />
        </>
      )}
    </>
  )
}
export function explorer(
  ui: Controls,
  canvas: HTMLCanvasElement,
  viewer: HTMLElement,
  relief: boolean,
  signal: AbortSignal,
  enterBuilding: () => void,
) {
  const bind = (id: string, fn: () => void) => ui.click('mp-' + id, fn)
  const press = (id: string, active: boolean) => ui.pressed('mp-' + id, active)
  const revision = relief ? 'MP-X02' : 'MP-X01'
  const journeys = relief ? terrainJourneys : originalJourneys
  let area: Area | undefined

  const scene = new T.Scene()
  const light = studio(scene, canvas)
  // Static scale figures in P01 stand on the proposed cart lane.
  const model = relief
    ? createCampus({}, { openDomeSills: true, omit: ['people'] })
    : createCampus()
  const site = relief ? createTerrainSite() : undefined
  const expansion = site ?? createExpansion()
  if (site) {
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
  let zone: ZoneIdentity | undefined, lot: FootprintId | undefined, trip: JourneyId | undefined
  let playing = false,
    follow = false,
    metres = 0
  const index = byId('index'),
    content = byId('content')
  const draw = () => {
    dirty = true
  }
  const views = siteViews(canvas, draw)
  const walk = site ? fieldWalk(ui, viewer, canvas, draw, () => ground(false), signal) : undefined
  const panel = site
    ? studyControls(ui, viewer, site, sync, (key) => {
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
      ui.show('mp-open', false)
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
    ui.click('tx-free', () => {
      playing = false
      walk.setFree(!walk.free)
      if (!walk.free) updateTravel()
      draw()
    })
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
          ? plan.zones[zone.legacyKey].rect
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
    ui.show('mp-open', !open)
    viewer.classList.toggle('mp-small', compact)
    viewer.classList.toggle('mp-expanded', open)
    // Measure after changing layout. A mobile journey spans the viewport, while the
    // desktop index reserves only the width of its sidebar.
    const side = !compact && open ? index.offsetWidth + 32 : 0
    const bottom = sticky() ? index.offsetHeight + 22 : compact ? 68 : 78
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
    requestAnimationFrame(() => {
      if (!signal.aborted && open === on) byId(on ? 'close' : 'open').focus({ preventScroll: true })
    })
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
  function choose(key?: string, f?: FootprintId) {
    ground(false)
    area = undefined
    panel?.open(false)
    trip = undefined
    playing = follow = showTrips = false
    zone = key ? requireZoneIdentity(key) : undefined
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
  function row(
    icon: LucideIcon,
    title: string,
    text: string,
    attrs: {
      id?: string
      'data-lot'?: FootprintId
      'data-trip'?: JourneyId
      'data-zone'?: string
      'data-site'?: string
    },
  ) {
    return (
      <Control
        className="mp-row"
        {...attrs}
        onClick={
          attrs.id
            ? undefined
            : () =>
                attrs['data-trip']
                  ? selectTrip(attrs['data-trip'])
                  : attrs['data-lot']
                    ? choose(zone?.identifier, attrs['data-lot'])
                    : choose(attrs['data-zone'])
        }
      >
        {glyph(icon)}
        <span>
          {title}
          {text ? <small>{text}</small> : ''}
        </span>
        <ChevronRight />
      </Control>
    )
  }
  function stats(a: string, b: string) {
    return (
      <div className="mp-stats">
        <span>{a}</span>
        <span>{b}</span>
      </div>
    )
  }
  function renderIndex() {
    index.hidden = !open
    press('places', !showTrips)
    press('routes', showTrips)
    content.scrollTop = 0
    const sections: ReactNode[] = []
    if (area) {
      const [name, text] = areas[area]
      sections.push(
        <>
          {control('back', 'All places', ChevronLeft, 'All places')}
          <h2>{name}</h2>
          <p>{text}</p>
          {area === 'approach' ? (
            <>
              {row(Users, 'Resident route', 'West lane', { 'data-trip': 'resident' })}
              {row(Truck, 'Cart route', 'East lane', { 'data-trip': 'freight' })}
            </>
          ) : area === 'walk' ? (
            row(Footprints, 'Visitor arrival', 'T1 to E01', { 'data-trip': 'visitor' })
          ) : (
            ''
          )}
          {control('layers', 'Study layers', Layers, 'Site layers')}
        </>,
      )
    } else if (trip) {
      const [name, , ends, brief, stops] = trips[trip]
      const desc =
        relief && trip === 'resident'
          ? 'R1 drops from the village to a dedicated western pedestrian lane on the final 60 m.'
          : relief && trip === 'freight'
            ? 'Transfer supplies to a small cart. Stay in the 2.8 m east lane from the north junction to E08.'
            : brief
      const len = journeys[trip].length
      sections.push(
        <>
          {control('back', 'All journeys', ChevronLeft, 'All journeys')}
          <h2>{name}</h2>
          <p>{ends}</p>
          <div className="mp-stripe">{stops}</div>
          <div id="mp-player">
            <div>
              {control('play', 'Play journey', Play)}
              <Input
                id="mp-seek"
                type="range"
                aria-label="Distance along journey"
                min="0"
                max={len}
                step="any"
                value="0"
              />
              {control('follow', 'Follow marker', Focus)}
            </div>
            <output id="mp-distance">
              <Readout name="mp-distance" />
            </output>
          </div>
          {relief ? profile(trip) : ''}
          <p className="mp-desc">{desc}</p>
        </>,
      )
    } else if (zone) {
      const z = plan.zones[zone.legacyKey]
      const item = lot ? plan.footprints[lot] : z
      const [a, b, c, d] = item.rect
      const name = lot ? requireFacilityIdentity(lot).name : zone.name
      sections.push(
        <>
          {control('back', 'Go back', ChevronLeft, lot ? zone.name : 'All places')}
          <h2>{name}</h2>
          {stats(
            measurement(item.rect),
            lot ? fmt((c - a) * (d - b)) + ' m²' : fmt(z.area_m2) + ' m²',
          )}
        </>,
      )
      if (lot) {
        const { x, y } = dimensions(item.rect)
        sections.push(
          <>
            <p className="mp-stripe">
              {requireFacilityIdentity(lot).referenceCode} &nbsp; / &nbsp; X {x} &nbsp; Y {y}
            </p>
            <p>
              {lot.startsWith('H')
                ? 'Two private bedrooms with a sheltered porch and a 2 m link to the village lane.'
                : zoneDetails[zone.legacyKey][1]}
            </p>
          </>,
        )
      } else {
        sections.push(
          <p className="mp-stripe">{zone.referenceCode}</p>,
          <p>{zoneDetails[zone.legacyKey][1]}</p>,
        )
        if (zone?.legacyKey === 'C')
          sections.push(
            <>
              <ViewLink view="interior">
                Explore the tree building <ArrowUpRight />
              </ViewLink>
              <ViewLink view="safety">
                Review safety <ArrowUpRight />
              </ViewLink>
            </>,
          )
        else
          sections.push(
            lots
              .filter((k) => requireFacilityIdentity(k).zoneIdentifier === zone?.identifier)
              .map((k) => (
                <Fragment key={k}>
                  {row(k.startsWith('H') ? House : Boxes, facilityLabel(k), '', { 'data-lot': k })}
                </Fragment>
              )),
          )
      }
    } else if (showTrips) {
      sections.push(
        <>
          <p>Trace a route or follow its progress across the site.</p>
          {tripIds.map((k) => (
            <Fragment key={k}>
              {row(trips[k][1], trips[k][0], fmt(journeys[k].length) + ' m', { 'data-trip': k })}
            </Fragment>
          ))}
        </>,
      )
    } else {
      sections.push(
        <>
          {row(MapPin, siteIdentity.name, siteIdentity.referenceCode + ' · 30 ha · 600 × 500 m', {
            id: 'mp-all',
            'data-site': siteIdentity.identifier,
          })}
          {zones.map((z) => (
            <Fragment key={z.identifier}>
              {row(zoneDetails[z.legacyKey][0], z.name, z.referenceCode, {
                'data-zone': z.identifier,
              })}
            </Fragment>
          ))}
          <div className="mp-foot">
            <Trees />
            20.69 ha forest reserve
          </div>
        </>,
      )
    }
    ui.content('mp-content', Children.toArray(sections))
    if (area) bind('layers', () => panel?.open(true))
    if (zone || trip || area) bind('back', () => (lot ? choose(zone?.identifier) : list(showTrips)))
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
      ui.input('mp-seek', (value) => {
        playing = false
        metres = Number(value)
        updateTravel()
      })
      updateTravel()
    }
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
    if (ui.get('mp-play').title !== action)
      ui.set('mp-play', {
        title: action,
        label: action,
        content: glyph(playing ? Pause : metres >= current.length ? RotateCcw : Play),
      })
    press('follow', follow)
    ui.set('mp-seek', { value: metres })
    ui.content('mp-distance', fmt(metres) + ' / ' + fmt(current.length) + ' m')
    if (trip && walk) {
      ui.set('mp-follow', { disabled: walk.active })
      walk.sample(trip, metres)
      const [x, y] = current.at(metres)
      ui.content('tx-level', 'Z ' + deckLevel(trip, y, x).toFixed(2) + ' m')
      ui.content(
        'tx-chain',
        <line
          id="tx-chain"
          x1="0"
          x2="0"
          y1="2"
          y2="42"
          stroke="var(--green)"
          strokeWidth="1.1"
          transform={'translate(' + (200 * metres) / current.length + ' 0)'}
        />,
      )
    }
    if (follow) views.follow(current.at(metres))
    overlayDirty = true
  }
  function updatePins() {
    const labels: ReactNode[] = []
    if (area) return ui.content('mp-pins', null)
    const pin = (
      label: string,
      x: number,
      y: number,
      z: number,
      click?: () => void,
      short?: string,
    ) => {
      const xyz = [
        x,
        y,
        z + (site ? (trip ? deckLevel(trip, y, x) : zone ? levels[zone.legacyKey] : 0) : 0),
      ].join(',')
      labels.push(
        <Control
          key={labels.length}
          data-xyz={xyz}
          data-short={short}
          aria-label={short ? label : undefined}
          title={short ? label : undefined}
          disabled={!click}
          onClick={click}
        >
          {short ? (
            <>
              <span className="mp-long">{label}</span>
              <span className="mp-short">{short}</span>
            </>
          ) : (
            label
          )}
        </Control>,
      )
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
      pin(requireFacilityIdentity(lot).referenceCode, x, y, 11, () => toggleIndex(true))
    } else if (zone && zone.legacyKey !== 'C') {
      for (const k of lots) {
        const p = plan.footprints[k]
        if (requireFacilityIdentity(k).zoneIdentifier !== zone.identifier) continue
        const { x, y } = dimensions(p.rect)
        pin(requireFacilityIdentity(k).referenceCode, x, y, k.startsWith('H') ? 5 : 9, () =>
          choose(zone?.identifier, k),
        )
      }
    } else if (zone?.legacyKey === 'C') {
      pin(requireFacilityIdentity('B01').name, 0, 0, 40, enterBuilding)
      pin('G01', 0, -90, 0)
      pin('G04', 0, 70, 0)
    } else
      for (const z of zones) {
        const k = z.legacyKey
        const { x, y } = dimensions(plan.zones[k].rect)
        pin(z.name, x, y, k === 'C' ? 45 : 10, () => choose(z.identifier), shortNames[k])
      }
    ui.content('mp-pins', labels)
  }
  function annotate(moved: boolean) {
    if (walk?.active) return
    const project = ([x, y]: readonly number[]) => {
      const p = views.project(
        x,
        y,
        trip && site ? deckLevel(trip, y, x) : site && zone ? levels[zone.legacyKey] : 0,
      )
      return p.x.toFixed(1) + ',' + p.y.toFixed(1)
    }
    map.style.display = trip || zone ? 'block' : 'none'
    if (trip || zone) {
      const line = (id: string, coords: readonly (readonly number[])[]) =>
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
    ui.show('mp-pins', layers.labels)
    const occupied: number[][] = []
    const compact = canvas.clientWidth <= 520 || window.innerHeight <= 540
    for (const node of pins.querySelectorAll('button')) {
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
    ui.content('mp-scale', scale + ' m')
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
      const target = requireFacilityIdentity(id).zoneIdentifier
      choose(target, zone?.identifier === target ? id : undefined)
      return
    }
    const p = ray.ray.intersectPlane(floor, new T.Vector3())
    if (!p) return
    const picked = zoneAt(p.x, -p.z)
    if (picked) choose(picked.identifier)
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
    link.download =
      'Eco-Campus-' +
      revision +
      '-' +
      (lot
        ? requireFacilityIdentity(lot).referenceCode
        : (zone?.referenceCode ?? trip ?? siteIdentity.referenceCode)) +
      '.png'
    link.href = canvas.toDataURL()
    link.click()
  })
  function onKey(e: KeyboardEvent) {
    if (e.defaultPrevented) return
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
      if (lot) choose(zone?.identifier)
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
      ui.content('loading', 'Restoring the site model…')
      ui.show('loading', true)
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
      ui.show('loading', false)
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
