import { beds, bedStats, decks } from '../../landscape/gardens/beds.js'
import { networks } from '../../landscape/water/decks.js'
import { edge, facadeRadius, rad } from '../../spatial/collision/layout.js'
import { site, plates, polar, gap, pathDistance, type XYZ } from '../../core/site.js'

// EC-LOCAL. Storage is usable volume above the pump cut-out. The section
// hides the cover, soil and two near walls so that the waterline is visible.
export const tank = { x: -10, y: 27, base: -3.25, width: 8, depth: 4, height: 1.5 }
export const capacity = tank.width * tank.depth * tank.height
export const gallery = { x: -22, y: 29.1, width: 6, depth: 4, base: -3.15, height: 1, voids: 0.35 }
export const detention = gallery.width * gallery.depth * gallery.height * gallery.voids
// Separate, lined surge storage, downstream of the planted gallery.
export const vault = { x: -16.8, y: 34.5, width: 10, depth: 6, height: 1.6, base: -4.25 }
export const bufferCapacity = vault.width * vault.depth * vault.height
export const screenAt: XYZ = [-4.5, 27, -1.18]
export const pump: XYZ = [-13, 27, -3.25]
export const spill: XYZ = [-14, 26, tank.base + tank.height]
export const sector = { center: 98 * rad, span: 12 * rad }
export const domeArea = (site.dome.radius ** 2 * sector.span) / 2
export function shellPoint(a: number, t: number): XYZ {
  const {
    radius,
    height,
    center_xyz: [x, y],
  } = site.dome
  return [...polar(x, y, radius * Math.cos(t), a), height * Math.sin(t)]
}

// Integrate the exposed parts of the existing collector bands. At each
// bearing exclude the entire silhouette of every higher plate, once.
export function deckArea(i: number, n = 3600) {
  const sweep = (i === 1 ? 192 : 360) * rad
  let area = 0
  for (let j = 0; j < n; j++) {
    const a = (i === 1 ? -94 : 0) * rad + (sweep * (j + 0.5)) / n
    let start = i === 4 ? 10.85 : facadeRadius(i, a) + 0.17
    for (let k = i + 1; k < plates.length; k++) start = Math.max(start, edge(k, a))
    area += (Math.max(0, edge(i, a) ** 2 - start ** 2) * sweep) / (2 * n)
  }
  return area
}
export const zones = decks.map((i) => {
  const group = beds.filter((b) => b.floor === i)
  const area = group.reduce((v, b) => v + bedStats(b).area, 0)
  return {
    i,
    id: plates[i].id,
    count: group.length,
    area,
    catchment: deckArea(i),
    paths: networks(i).paths.map((p) => ({
      ...p,
      points: p.points.map(([x, y, z]): XYZ => [x, y, z + plates[i].z]),
    })),
  }
})
export const exposedArea = zones.reduce((v, z) => v + z.catchment, 0)
export const presets = { Dry: 0, Shower: 12, Storm: 60 }
export function initialRain() {
  return {
    mm: presets.Shower,
    fill: 40,
    reserve: 0,
    covered: false,
    hold: true,
    enabled: zones.map(() => true),
  }
}
export type Scenario = ReturnType<typeof initialRain>
export const assumptions = { firstFlush: 1, deckYield: 0.7, domeYield: 0.85, dose: 3, holdMM: 5 }
// One event, then one irrigation cycle. m² × mm / 1000 yields m³.
// No mains make-up, infiltration credit or carry-over between slider changes.
export function collect(covered: boolean, mm: number, firstRemaining: number) {
  const area = covered ? domeArea : exposedArea
  const gross = (area * mm) / 1000
  const runoff = gross * (covered ? assumptions.domeYield : assumptions.deckYield)
  const diverted = Math.min(runoff, (area * firstRemaining) / 1000)
  return { area, gross, runoff, diverted, harvest: runoff - diverted }
}
export function balance(s: Scenario) {
  const { dose, holdMM } = assumptions
  const { area, gross, runoff, diverted, harvest } = collect(
    s.covered,
    s.mm,
    assumptions.firstFlush,
  )
  const start = (capacity * s.fill) / 100
  const captured = Math.min(harvest, capacity - start)
  const overflow = harvest - captured
  const retained = Math.min(overflow, detention)
  const incoming = overflow - retained
  const previous = (bufferCapacity * s.reserve) / 100
  const buffered = Math.min(incoming, bufferCapacity - previous)
  const stored = previous + buffered
  const excess = incoming - buffered
  const held = !s.covered && s.hold && s.mm >= holdMM
  const cycle = zones.map((z, j) => (s.enabled[j] ? (z.area * dose) / 1000 : 0))
  const dryDemand = cycle.reduce((a, v) => a + v, 0)
  const demand = cycle.map((v) => (held ? 0 : v))
  const total = demand.reduce((a, b) => a + b, 0)
  const reused = Math.min(start + captured, total)
  const final = start + captured - reused
  const delivered = demand.map((v) => (total ? (v * reused) / total : 0))
  const cycles = dryDemand ? Math.floor((final + stored + retained) / dryDemand) : null
  return {
    dryDemand,
    cycles,
    area,
    gross,
    runoff,
    diverted,
    harvest,
    start,
    captured,
    overflow,
    retained,
    incoming,
    previous,
    buffered,
    stored,
    excess,
    held,
    demand,
    total,
    reused,
    final,
    delivered,
    unmet: total - reused,
    loss: gross - runoff,
  }
}
export type Budget = ReturnType<typeof balance>
// Recovery follows the event. No pump credit in storm capacity. Empty the
// surge store first, then drain the low gallery sump into the vault.
export function recover(b: Budget, count: number) {
  const requested = b.dryDemand * count
  const used = Math.min(requested, b.final + b.stored + b.retained)
  const returned = count ? Math.min(b.stored + b.retained, capacity - b.final + used) : 0
  const drained = count && returned >= b.stored ? b.retained : 0
  return {
    returned,
    drained,
    used,
    unmet: requested - used,
    final: b.final + returned - used,
    stored: b.stored + drained - returned,
    retained: b.retained - drained,
  }
}
export type Circuit = 'rain' | 'supply' | 'spill' | 'flush' | 'bypass' | 'return' | 'drain'
export type Pipe = {
  from: string
  to: string
  kind: Circuit
  points: XYZ[]
  zone?: number
  dome?: boolean
}
const pipes: Pipe[] = []
const connect = (
  from: string,
  to: string,
  kind: Circuit,
  points: XYZ[],
  zone?: number,
  dome?: boolean,
) => pipes.push({ from, to, kind, points, zone, dome })
const manifold: XYZ = [-12, 23, -1.42]
const sump: XYZ = [-4.5, 28.6, -2.06]
connect('Screen', 'First flush', 'flush', [screenAt, [-4.5, 28.6, -1.32], sump])
connect('First flush', 'Disposal reserve', 'flush', [sump, [-4.5, 30.15, -2.29]])
connect('Screen', 'Cistern', 'rain', [screenAt, [-6.65, 27, -1.43], [-6.65, 27, -2.99]])
connect('Pump', 'Manifold', 'supply', [
  pump,
  [-13, 27, -1.06],
  [-12, 27, -1.06],
  [-12, 23, -1.06],
  manifold,
])
connect('Cistern', 'Detention', 'spill', [spill, [-20, 28.4, -2.04], [-20, 28.4, -2.87]])
connect('Detention', 'Surge vault', 'bypass', [
  [-25, 29.1, -2.15],
  [-25.65, 29.1, -2.21],
  [-25.65, 32.1, -2.32],
  [-21, 32.1, -2.48],
  [-21, 32.1, -4.01],
])
connect('Gallery sump', 'Surge vault', 'drain', [
  [-24.6, 30.4, -3.11],
  [-25.31, 30.4, -3.18],
  [-25.31, 33, -3.32],
  [-21.36, 33, -3.47],
])
// Transfer is isolated from the storm and only permitted into free tank volume.
connect('Vault pump', 'Cistern', 'return', [
  [-12.9, 33, -4.17],
  [-12.9, 33, -1.59],
  [-12.9, 28.5, -1.59],
  [-11.2, 28.5, -1.59],
])
const lip = shellPoint(sector.center, 0)
connect(
  'D01 gutter',
  'Screen',
  'rain',
  [lip, [lip[0], lip[1], -0.55], [-4.5, 35, -0.96], screenAt],
  undefined,
  true,
)

// Offset leaders around the stacked plate edges. Keep each above-grade
// drop outside lower plates, the two water features and the arrival paths.
// Pad corners reach radius 21.89 m and basin rims start near 22.58 m.
// Keep the gravity arc between them. Take the pressure run below the
// provisional pads and make the vertical turn outside their footprints.
const drainRadius = 22.23
const feet: XYZ[] = []
function leader(i: number, p: XYZ): XYZ {
  const a = Math.atan2(p[1], p[0])
  for (let j = 0; j < 90; j++) {
    const angle = a + Math.ceil(j / 2) * (j % 2 ? 1 : -1) * rad
    const r = Math.max(...plates.slice(0, i + 1).map((_, k) => edge(k, angle))) + 0.42
    const [x, y] = polar(0, 0, r, angle)
    if (pathDistance(x, y) < 0.58 || feet.some(([u, v]) => gap(x, y, u, v) < 0.8)) continue
    if ([14, -14].some((u) => gap(x, y, u, -22) < 4.15)) continue
    const foot: XYZ = [x, y, -0.42]
    feet.push(foot)
    return foot
  }
  throw Error('No clear drop at ' + p)
}
// Two semicircular runs meet at the north screen. Identical angular
// samples on common lengths keep the tributaries on one collector.
function arc(foot: XYZ, end: XYZ, r: number, z: number): XYZ[] {
  const a = Math.atan2(end[1], end[0])
  const t = Math.atan2(foot[1], foot[0]) - a
  const sweep = Math.atan2(Math.sin(t), Math.cos(t))
  const points: XYZ[] = []
  const step = 2 * rad
  for (let j = 0; j * step < Math.abs(sweep); j++) {
    const angle = j * step * Math.sign(sweep)
    points.push([...polar(0, 0, r, a + angle), z + Math.abs(angle) * r * 0.006])
  }
  return [[...polar(0, 0, r, a + sweep), z + Math.abs(sweep) * r * 0.006], ...points.reverse(), end]
}
for (const { i, paths } of zones) {
  for (const p of paths) {
    if (p.kind !== 'Outlet' && p.kind !== 'Drip feed') continue
    const rain = p.kind === 'Outlet'
    const deck = rain ? p.points.at(-1)! : p.points[0]
    const foot = leader(i, deck)
    const bend: XYZ = [foot[0], foot[1], deck[2] - (rain ? 0.09 : 0.5)]
    if (rain)
      connect(
        p.source,
        'Screen',
        'rain',
        [deck, bend, foot, ...arc(foot, screenAt, drainRadius, -1.06)],
        i,
        false,
      )
    else
      connect(
        'Manifold',
        p.target,
        'supply',
        [
          manifold,
          ...arc(foot, manifold, 20.6, -2.26).slice(0, -1).reverse(),
          [foot[0], foot[1], -1.84],
          foot,
          bend,
          deck,
        ],
        i,
      )
  }
}
export const links = pipes
export function flowing(p: Pipe, s: Scenario, b: Budget) {
  if (p.dome !== undefined && p.dome !== s.covered) return false
  if (p.kind === 'supply')
    return p.zone === undefined ? b.reused > 0 : b.delivered[decks.indexOf(p.zone)] > 0
  if (p.kind === 'spill') return b.overflow > 0
  if (p.kind === 'bypass') return b.buffered > 0
  if (p.kind === 'return' || p.kind === 'drain') return false
  if (p.kind === 'flush') return b.diverted > 0
  return (p.from === 'Screen' ? b.harvest : b.runoff) > 0
}
