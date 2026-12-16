import {
  createTerrainSite,
  type JourneyKey,
  terrainJourneys,
  deckLevel,
} from '@aesircodeworks/eco-campus/terrain'
import {
  createElement,
  type IconNode,
  Mountain,
  Waves,
  GitFork,
  Trees,
  Shrub,
  X,
  SlidersHorizontal,
  Crosshair,
} from 'lucide'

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
  return `<div class="tx-profile">Deck level <span>Max grade ${(max * 100).toFixed(1)}%</span>
    <svg viewBox="0 0 200 45" role="img" aria-label="Elevation profile in EC-LOCAL metres">
    <polygon points="0,40 ${pts} 200,40" fill="rgb(from var(--green) r g b / 14%)"/>
    <polyline points="${pts}" fill="none" stroke="var(--green)" stroke-width="1.6"/>
    <line id="tx-chain" x1="0" x2="0" y1="2" y2="42" stroke="var(--green)" stroke-width="1.1"/></svg>
    <output id="tx-level"></output></div>`
}

export function studyControls(
  viewer: HTMLElement,
  model: ReturnType<typeof createTerrainSite>,
  relight: () => void,
  focus: (key: Area) => void,
) {
  const { forest, terrain, circulation } = model
  const icon = (n: IconNode) => createElement(n).outerHTML
  const features = [
    ['contours', Mountain, 'Contours · 2 m', terrain.contours],
    ['canopy', Trees, 'Upper canopy', forest.tall],
    ['understory', Shrub, 'Palms & understory', forest.levels],
    ['water', Waves, 'Seasonal water', terrain.water],
    ['circulation', GitFork, 'Circulation', circulation],
  ] as const
  viewer.insertAdjacentHTML(
    'beforeend',
    `
    <button id="tx-open" aria-expanded="false" aria-controls="tx-panel">${icon(SlidersHorizontal)}Site layers</button>
    <section id="tx-panel" aria-label="Site layers" hidden>
      <div class="mp-index-head"><strong>Site layers</strong><button id="tx-close" aria-label="Close site layers">${icon(X)}</button></div>
      <p>Illustrative terrain · EC-LOCAL<br>Ground ${terrain.min.toFixed(1)} to +${terrain.max.toFixed(1)} m</p>
      ${features.map(([id, n, title]) => '<button class="tx-layer" id="tx-' + id + '">' + icon(n) + title + '<i></i></button>').join('')}
      <div id="tx-key" hidden><span>Visitor</span><span>Resident</span><span>Cart</span><span>Hosted</span></div>
      <div id="tx-season"><div class="mp-toggle"><button id="tx-low">Low</button><button id="tx-high">High</button></div>
      <output id="tx-waterline"></output></div>
      <div class="tx-section">Field views</div>
      ${Object.entries(areas)
        .map(
          ([key, [name]]) =>
            '<button class="tx-focus" id="tx-' + key + '">' + icon(Crosshair) + name + '</button>',
        )
        .join('')}
    </section>`,
  )
  const panel = viewer.querySelector<HTMLElement>('#tx-panel')!
  const get = (s: string) => viewer.querySelector<HTMLButtonElement>('#tx-' + s)!
  function open(on: boolean) {
    const restore = !on && panel.contains(document.activeElement)
    panel.hidden = !on
    get('open').setAttribute('aria-expanded', String(on))
    viewer.classList.toggle('tx-show', on)
    if (on || restore) get(on ? 'close' : 'open').focus({ preventScroll: true })
  }
  get('open').onclick = () => open(true)
  get('close').onclick = () => open(false)
  function sync() {
    for (const [id, , , node] of features)
      get(id).setAttribute('aria-pressed', String(node.visible))
    get('season').hidden = !terrain.water.visible
    get('key').hidden = !circulation.visible
    get('waterline').textContent = 'Water level   ' + terrain.water.position.z.toFixed(2) + ' m'
    get('low').setAttribute('aria-pressed', String(terrain.water.position.z < -1))
    get('high').setAttribute('aria-pressed', String(terrain.water.position.z >= -1))
  }
  for (const [id, , , node] of features)
    get(id).onclick = () => {
      node.visible = !node.visible
      if (node === forest.tall || node === forest.levels)
        model.trees.visible = forest.tall.visible || forest.levels.visible
      relight()
      sync()
    }
  for (const id of ['low', 'high'])
    get(id).onclick = () => {
      terrain.season(id === 'high')
      sync()
      relight()
    }
  for (const key of Object.keys(areas) as Area[])
    get(key).onclick = () => {
      open(false)
      if (key === 'wetland') terrain.water.visible = true
      if (key === 'approach') circulation.visible = true
      focus(key)
      sync()
      relight()
    }
  sync()
  return {
    open,
    sync,
    get visible() {
      return !panel.hidden
    },
  }
}
