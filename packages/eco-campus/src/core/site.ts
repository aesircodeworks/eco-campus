import data from '../../assets/geometry/EC-P01-Geometry.json' with { type: 'json' }
import { clearance } from './clearance.js'

export const site = data
export type Allocation = Omit<typeof site.allocations.B01, 'entries'>
export const buildings = Object.values(data.allocations)
export const plates = data.tree_building_plates
export const pathList = Object.values(data.paths)
export type Point = [number, number]
export type XYZ = [number, number, number]
export const [west, south, east, north] = site.extent_xy
export const [domeX, domeY] = site.dome.center_xyz
export const width = east - west,
  depth = north - south
export const TAU = 2 * Math.PI
export const polar = (x: number, y: number, r: number, a: number): Point => [
  x + r * Math.cos(a),
  y + r * Math.sin(a),
]
export const gap = (x: number, y: number, u: number, v: number) => Math.hypot(x - u, y - v)
export const levelGap = 8
export const floorZ = (index: number, explosion: number) =>
  plates[index].z + index * levelGap * explosion
export const eyeHeight = 1.66
export const forum = site.allocations.B06
export const bowl = site.forum_floor
export const stepCount = 6
export const stepSize = (forum.radius - bowl.radius) / stepCount
export const stepRise = (bowl.rim_z - bowl.z) / stepCount
export function grade(x: number, y: number) {
  const r = gap(x, y, forum.x, forum.y)
  if (r >= forum.radius) return 0
  return bowl.z + Math.max(0, Math.floor((r - bowl.radius) / stepSize) + 1) * stepRise
}
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function pathDistance(x: number, y: number) {
  let d = Infinity
  for (const path of pathList) {
    for (let j = 1; j < path.points.length; j++) {
      const [a, b] = path.points[j - 1],
        [c, e] = path.points[j],
        dx = c - a,
        dy = e - b
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)))
      d = Math.min(d, Math.sqrt((x - a - t * dx) ** 2 + (y - b - t * dy) ** 2) - path.width / 2)
    }
  }
  return d
}
// Trees are illustrative. Keep trunks and crowns clear of modelled footprints and approaches.
export function planting() {
  const random = seeded(7191)
  const list: { x: number; y: number; h: number; poplar: boolean }[] = []
  for (let i = 0; i < 2300 && list.length < 240; i++) {
    const x = west + 4 + random() * (width - 8),
      y = south + 4 + random() * (depth - 8)
    const r = gap(x, y, domeX, domeY)
    const poplar = random() < 0.19
    const h = poplar ? 6 + random() * 5 : 3.4 + random() * 4.6
    const spread = poplar ? h * 0.15 : h * 0.39
    const inside = r < site.dome.radius
    if (Math.abs(r - site.dome.radius) < spread + 1 || Math.abs(x) < 5) continue
    if (inside && r + spread > site.dome.radius * Math.sqrt(1 - (h / site.dome.height) ** 2))
      continue
    if (inside && list.filter((t) => gap(t.x, t.y, domeX, domeY) < site.dome.radius).length >= 49)
      continue
    if (buildings.some((b) => gap(x, y, b.x, b.y) < b.radius + spread + 3.5)) continue
    if (list.some((t) => gap(x, y, t.x, t.y) < spread + t.h * 0.32 + (inside ? 1.5 : 0.7))) continue
    if (pathDistance(x, y) < spread + 1.4) continue
    list.push({ x, y, h, poplar })
  }
  return list
}
export const treePositions = planting()

// Ground-level exterior walk. Slide along solid footprints, site edges and basin rims.
export function canStand(x: number, y: number, trees: boolean, extra = 0) {
  if (
    x < west + 0.35 + extra ||
    x > east - 0.35 - extra ||
    y < south + 0.35 + extra ||
    y > north - 0.35 - extra
  )
    return false
  if (
    buildings.some(
      (b) =>
        !['B01', 'B06', 'B05'].includes(b.id) &&
        gap(x, y, b.x, b.y) < b.radius + clearance.footprint + extra,
    )
  )
    return false
  return !trees || !treePositions.some((t) => gap(x, y, t.x, t.y) < clearance.trunk + extra)
}
export const startWalk = (): Point => [0, site.thresholds.E06.xyz[1] - 9]
export const viewIds = ['orbit', 'plan', 'walk', 'exploded', 'campus'] as const
export type Mode =
  | (typeof viewIds)[number]
  | 'assembly'
  | 'envelope'
  | 'tree'
  | 'landscape'
  | 'water'
  | 'energy'
  | 'climate'
export const layers = ['dome', 'trees', 'people', 'labels', 'furniture', 'facade'] as const
export type Layer = (typeof layers)[number]
export type LayerState = Record<Layer, boolean>
