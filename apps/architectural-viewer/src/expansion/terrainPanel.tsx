import { Panel, Control, type Controls, Readout } from '@/components/Controls'
import {
  createTerrainSite,
  type JourneyKey,
  terrainJourneys,
  deckLevel,
} from '@aesircodeworks/eco-campus/terrain'
import {
  Mountain,
  Waves,
  GitFork,
  Trees,
  Shrub,
  X,
  SlidersHorizontal,
  Crosshair,
} from 'lucide-react'

export const studyAreas = {
  ridge: [-294, 65, -129, 218],
  wetland: [-287, -198, -134, 54],
  approach: [-39, 19, 39, 111],
  walk: [-76, -168, 35, -84],
}
export type Area = keyof typeof studyAreas
export const areas: Record<Area, [string, string]> = {
  ridge: [
    'Western ridge',
    'Canopy, palms and ground cover on the raised western edge. Toggle each layer to inspect the terrain.',
  ],
  wetland: [
    'Forest wetland',
    'Compare two water surfaces against the same banks. These ponds have no connection to the B01 overflow system.',
  ],
  approach: [
    'North approach',
    'The final 60 m keeps the P13 alignment. A 1.8 m resident lane runs west of a divider. A 2.8 m lane serves small delivery carts on the east.',
  ],
  walk: [
    'Rain walk',
    'The covered T1 deck descends 1.52 m to G01. At the gauge, T2 crosses the swale toward the field station.',
  ],
}

export function profile(trip: JourneyKey) {
  const route = terrainJourneys[trip]
  let max = 0
  const samples = route.points.map(([x, y], i) => {
    const z = deckLevel(trip, y, x)
    if (i) {
      const [a, b] = route.points[i - 1]
      max = Math.max(
        max,
        Math.abs(z - deckLevel(trip, b, a)) / (route.distances[i] - route.distances[i - 1]),
      )
    }
    return [(200 * route.distances[i]) / route.length, 39 - z * 14]
  })
  const pts = samples.map((p) => p.join(',')).join(' ')
  return (
    <div className="tx-profile">
      Deck level <span>Max grade {(max * 100).toFixed(1)}%</span>
      <svg viewBox="0 0 200 45" role="img" aria-label="Elevation profile in EC-LOCAL metres">
        <polygon points={`0,40 ${pts} 200,40`} fill="rgb(from var(--green) r g b / 14%)" />
        <polyline points={pts} fill="none" stroke="var(--green)" strokeWidth="1.6" />
        <Readout name="tx-chain" />
      </svg>
      <output id="tx-level">
        <Readout name="tx-level" />
      </output>
    </div>
  )
}

const features = [
  ['contours', Mountain, 'Contours · 2 m'],
  ['canopy', Trees, 'Upper canopy'],
  ['understory', Shrub, 'Palms & understory'],
  ['water', Waves, 'Seasonal water'],
  ['circulation', GitFork, 'Circulation'],
] as const
export function TerrainPanel() {
  return (
    <>
      <Control id="tx-open" aria-expanded="false" aria-controls="tx-panel">
        <SlidersHorizontal />
        Site layers
      </Control>
      <Panel as="section" id="tx-panel" aria-label="Site layers" hidden>
        <div className="mp-index-head">
          <strong>Site layers</strong>
          <Control id="tx-close" aria-label="Close site layers">
            <X />
          </Control>
        </div>
        <p>
          Illustrative terrain · EC-LOCAL
          <br />
          <Readout name="tx-ground" />
        </p>
        {features.map(([id, Icon, title]) => (
          <Control key={id} className="tx-layer" id={`tx-${id}`}>
            <Icon />
            {title}
            <i></i>
          </Control>
        ))}
        <Panel id="tx-key" hidden>
          <span>Visitor</span>
          <span>Resident</span>
          <span>Cart</span>
          <span>Hosted</span>
        </Panel>
        <Panel id="tx-season">
          <div className="mp-toggle">
            <Control id="tx-low">Low</Control>
            <Control id="tx-high">High</Control>
          </div>
          <output id="tx-waterline">
            <Readout name="tx-waterline" />
          </output>
        </Panel>
        <div className="tx-section">Field views</div>
        {Object.entries(areas).map(([key, [name]]) => (
          <Control key={key} className="tx-focus" id={`tx-${key}`}>
            <Crosshair />
            {name}
          </Control>
        ))}
      </Panel>
    </>
  )
}
export function studyControls(
  ui: Controls,
  viewer: HTMLElement,
  model: ReturnType<typeof createTerrainSite>,
  relight: () => void,
  focus: (key: Area) => void,
) {
  const { forest, terrain, circulation } = model
  ui.content(
    'tx-ground',
    'Ground ' + terrain.min.toFixed(1) + ' to +' + terrain.max.toFixed(1) + ' m',
  )
  const layers = {
    contours: terrain.contours,
    canopy: forest.tall,
    understory: forest.levels,
    water: terrain.water,
    circulation,
  }
  const panel = viewer.querySelector<HTMLElement>('#tx-panel')!
  const get = (s: string) => viewer.querySelector<HTMLButtonElement>('#tx-' + s)!
  function open(on: boolean) {
    const restore = !on && panel.contains(document.activeElement)
    ui.show('tx-panel', on)
    ui.set('tx-open', { expanded: on })
    viewer.classList.toggle('tx-show', on)
    if (on || restore)
      requestAnimationFrame(() => get(on ? 'close' : 'open')?.focus({ preventScroll: true }))
  }
  ui.click('tx-open', () => open(true))
  ui.click('tx-close', () => open(false))
  function sync() {
    for (const [id, node] of Object.entries(layers)) ui.set('tx-' + id, { pressed: node.visible })
    ui.show('tx-season', terrain.water.visible)
    ui.show('tx-key', circulation.visible)
    ui.content('tx-waterline', 'Water level   ' + terrain.water.position.z.toFixed(2) + ' m')
    ui.set('tx-low', { pressed: terrain.water.position.z < -1 })
    ui.set('tx-high', { pressed: terrain.water.position.z >= -1 })
  }
  for (const [id, node] of Object.entries(layers))
    ui.click('tx-' + id, () => {
      node.visible = !node.visible
      if (node === forest.tall || node === forest.levels)
        model.trees.visible = forest.tall.visible || forest.levels.visible
      relight()
      sync()
    })
  for (const id of ['low', 'high'])
    ui.click('tx-' + id, () => {
      terrain.season(id === 'high')
      sync()
      relight()
    })
  for (const key of Object.keys(areas) as Area[])
    ui.click('tx-' + key, () => {
      open(false)
      if (key === 'wetland') terrain.water.visible = true
      if (key === 'approach') circulation.visible = true
      focus(key)
      sync()
      relight()
    })
  sync()
  return {
    open,
    sync,
    get visible() {
      return ui.get('tx-panel').hidden === false
    },
  }
}
