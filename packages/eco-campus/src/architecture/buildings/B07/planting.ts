import { polar, type XYZ } from '../../../core/site.js'
import { requireSubspaceIdentity } from '../../../core/spaces.js'
import { gardenBeds } from '../../footprints.js'
import { displayArc, garden, matureFactors } from './garden.js'

const bark = 'Bark, coir and porous aggregate'
const humus = 'Leaf mould, coir and mineral loam'
const sand = 'Coarse sand, bark and mineral loam'
const planting = [
  ['Forest threshold', 'Low fern fans and mosses', humus, '06–10 · 16–20'],
  ['Rain catchers', 'Tank-forming bromeliads', bark, '05–10 · 16–21'],
  ['Shaded understory', 'Broad-leaf prayer plants', humus, '06–10 · 16–20'],
  ['Exit clearing', 'Low tufted sedges', sand, '05–10 · 16–21'],
  ['Riparian edge', 'Dwarf rushes and groundcovers', sand, '05–10 · 16–21'],
  ['Narrow verge', 'Compact fern rosettes', humus, '06–10 · 16–20'],
  ['Climbing forest', 'Climbing aroids on short stems', bark, '06–10 · 16–20'],
  ['Forest return', 'Small flowering bromeliads', bark, '05–10 · 16–21'],
] as const

// All dimensions in the entrance-down drawing frame. The quantities here
// describe one containment trial, independent of the campus operating balance.
export const bedDetail = {
  base: 0.04,
  drainage: 0.08,
  soil: 0.32,
  mulch: 0.02,
  rim: 0.505,
  lip: 0.48,
  edge: 0.12,
  toolStart: 6.99,
  toolEnd: 9.24,
  poleHeight: 1.45,
  doseMM: 3,
  recoveryL: 180,
  reserveL: 180,
} as const
export const gardenSchedule = gardenBeds.map((key, i) => {
  const identity = requireSubspaceIdentity(key, 'ECO-SPC-000091')
  const { mid, span } = displayArc(i)
  const [intent, plants, medium, hours] = planting[i]
  const edge = bedDetail.edge
  const inner = garden.inner + edge,
    outer = garden.outer - edge
  // Net planting sector. Exclude both side cheeks as well as the curved walls.
  const area = ((outer ** 2 - inner ** 2) * (span - (2 * edge) / inner)) / 2
  return {
    identity,
    index: i,
    mid,
    span,
    intent,
    plants,
    medium,
    hours,
    review: 'Horticultural review pending',
    zone: 'I' + (i + 1),
    side: i < 4 ? 'East' : 'West',
    area,
    rootVolume: area * bedDetail.soil,
    reach: bedDetail.toolEnd - bedDetail.toolStart,
    crownSpread: 2 * 1.06 * matureFactors.spread,
    lowSpread: 2 * 0.75 * matureFactors.spread,
    valve: 'V-' + (i + 1),
    cleanout: 'CO-' + (i + 1),
  }
})
export type GardenBed = (typeof gardenSchedule)[number]
export const waterCases = {
  normal: 'Normal dose',
  isolated: 'Isolate selected bed',
  blocked: 'Selected drain blocked',
  dry: 'Supply lost',
  offline: 'Recovery offline',
  full: 'Both receivers full',
}
export type WaterCase = keyof typeof waterCases
export const gardenCircuits = { feed: 'Supply', drain: 'Drain', spill: 'Overflow' } as const
export type GardenCircuit = keyof typeof gardenCircuits
export const gardenMains = { feed: 7.44, drain: 8.23, spill: 8.88 }
const half = Math.PI / 2
export const gardenPoint = (r: number, a: number, z: number): XYZ => [...polar(0, 0, r, a), z]
export const gardenPorts = {
  feed: { name: 'Supply stub', radius: 10.55, angle: 0.42, z: -0.38 },
  drain: { name: 'Recovery sump', radius: 10.98, angle: 0.32, z: -1.08 },
  spill: { name: 'Reserve cell', radius: 10.6, angle: 0.235, z: -1.43 },
}
const sign = (bed: GardenBed) => (bed.index < 4 ? 1 : -1)
export function gardenPort(bed: GardenBed, c: GardenCircuit) {
  const { name, radius, angle, z } = gardenPorts[c]
  return {
    name: 'E07 ' + bed.side + ' · ' + name,
    at: gardenPoint(radius, -half + sign(bed) * angle, z),
  }
}
// The two half-rings terminate on opposite sides of E07. No main needs to
// cross either threshold. Use the same nodes for the 3D sleeves and export.
export function gardenRoute(bed: GardenBed, c: GardenCircuit): XYZ[] {
  const side = sign(bed)
  const branch = side === 1 ? bed.index : 7 - bed.index
  const at = (angle: number, z: number) => gardenPoint(gardenMains[c], angle, z)
  const height = c === 'feed' ? 0.456 : c === 'drain' ? bedDetail.base : bedDetail.lip
  const points = [at(bed.mid, height)]
  const angles = [0.3]
  for (let i = 0; i <= branch; i++) {
    const a = gardenSchedule[side === 1 ? i : 7 - i].mid
    // West bearings approach E07 at 3π/2, on the other side of the seam.
    const end = side === 1 ? a + half : 3 * half - a,
      start = angles.at(-1)!
    for (let j = 1; j <= 12; j++) angles.push(start + ((end - start) * j) / 12)
  }
  for (const u of angles.reverse()) {
    const z = c === 'feed' ? -0.38 : (c === 'drain' ? -0.92 : -1.27) + 0.1 * (u - 0.3)
    points.push(at(-half + side * u, z))
  }
  points.push(gardenPort(bed, c).at)
  return c === 'feed' ? points.reverse() : points
}
export function gardenDrip(bed: GardenBed) {
  return Array.from({ length: 33 }, (_, i) =>
    gardenPoint(gardenMains.feed, bed.mid + ((i - 16) * (bed.span - 0.06)) / 32, 0.456),
  )
}

export function gardenTrial(condition: WaterCase, index: number) {
  if (!gardenSchedule[index] || !Object.hasOwn(waterCases, condition))
    throw RangeError('Unknown garden trial')
  const beds = gardenSchedule.map((bed) => {
    const selected = bed.index === index
    const stop =
      condition === 'dry' || condition === 'full' || (condition === 'isolated' && selected)
    const bypass = condition === 'offline' || (condition === 'blocked' && selected)
    const circuit: GardenCircuit | null = stop ? null : bypass ? 'spill' : 'drain'
    const demand = bed.area * bedDetail.doseMM
    const delivered = stop ? 0 : demand
    return {
      bed,
      circuit,
      demand,
      delivered,
      unmet: demand - delivered,
      receiver: circuit ? gardenPort(bed, circuit).name : 'Isolated',
      action: stop
        ? condition === 'dry'
          ? 'Supply lost · close valves'
          : condition === 'full'
            ? 'High level · lock out both feeds'
            : 'Valve closed'
        : bypass
          ? 'High-level bypass · isolate after trial'
          : 'Gravity drain',
    }
  })
  // Zero uptake, all applied water returned. Preflight each independent side
  // before authorising a dose. Never credit storage on the opposite side.
  const sides = (['East', 'West'] as const).map((side) => {
    const sum = (c: GardenCircuit) =>
      beds.reduce((n, b) => n + (b.bed.side === side && b.circuit === c ? b.delivered : 0), 0)
    const recovery = sum('drain'),
      reserve = sum('spill')
    if (recovery > bedDetail.recoveryL || reserve > bedDetail.reserveL)
      throw RangeError('Insufficient empty storage')
    return { side, recovery, reserve }
  })
  return { beds, sides }
}

export const gardenMaintenance = [
  'Suspend admission and close the service frontage. Keep both portals clear. Isolate the grow lights and confirm free receiver volume.',
  'Close the bed valve, depressurise the lateral and inspect the liner, standpipe and cleanout.',
  'Extend the tool at 1.45 m above the floor from the inner rim. Trim to the recorded envelope and remove debris.',
  'Flush into the recovery sump. Test the separate overflow and high-level cutout. Hold off if either route fails.',
  'Restore the covers and valve. Remove tools and check the walk before reopening.',
]
