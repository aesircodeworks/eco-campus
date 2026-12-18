import { tagSite } from '../three/facility.js'
import { resolveFacilityIdentity } from '../core/facilities.js'
import * as T from 'three'
import { seeded } from '../core/site.js'
import { group } from '../three/primitives.js'
import { retainResources } from '../three/resources.js'
import { building, ground, kit, walks } from './architecture.js'
import { expansionPlan as plan, type FootprintId, type ZoneId } from './plan.js'
export * from './plan.js'

function distance(x: number, y: number, [a, b, e, n]: readonly number[]) {
  return Math.hypot(Math.max(a - x, 0, x - e), Math.max(b - y, 0, y - n))
}

function forest(batch: ReturnType<ReturnType<typeof kit>>) {
  const rand = seeded(3177)
  const [west, south, east, north] = plan.frame.extent_xy
  const strips = Object.values(plan.paths).flatMap(({ xy, width_m }) =>
    xy.slice(1).map(([x, y], i) => {
      const [a, b] = xy[i],
        u = x - a,
        v = y - b
      return (px: number, py: number, r: number) => {
        const t = Math.min(1, Math.max(0, ((px - a) * u + (py - b) * v) / (u * u + v * v)))
        return Math.hypot(px - a - u * t, py - b - v * t) < r + width_m / 2
      }
    }),
  )
  const zones = Object.values(plan.zones),
    pads = Object.values(plan.footprints)
  let count = 0
  function plant(x: number, y: number, r: number) {
    const h = r * (2.15 + rand() * 1.7)
    batch.add('trunk', 0xb1b5a9, x, y, h * 0.46, 0.14 * r, 0.14 * r, h * 0.94)
    const color = [0xe8ebe2, 0xf7f7ef, 0xdce2d9, 0xf1f2eb][Math.floor(rand() * 4)]
    const angle = rand() * 6.28
    batch.add(
      'crown',
      color,
      x,
      y,
      h,
      r * 0.77,
      r * 0.79,
      r * (0.61 + rand() * 0.49),
      angle,
      rand() * 0.45,
    )
    for (let j = 0; j < 3; j++) {
      const a = angle + (j * Math.PI * 2) / 3
      batch.add(
        'crown',
        color,
        x + Math.cos(a) * r * 0.48,
        y + Math.sin(a) * r * 0.48,
        h - r * 0.4,
        r * 0.58,
        r * 0.48,
        r * (0.46 + rand() * 0.2),
        a,
        0,
        rand() * 0.48,
      )
    }
    count++
  }
  // Jittered canopy in the forest hold. Keep the P01 opening, paths and study zones unobstructed.
  for (let a = west; a < east; a += 11)
    for (let b = south; b < north; b += 11) {
      const x = a + rand() * 11,
        y = b + rand() * 11
      const r = 3.2 + rand() * 4.8
      if (
        x - r < west ||
        x + r > east ||
        y - r < south ||
        y + r > north ||
        zones.some((z) => distance(x, y, z.rect) < r + 1) ||
        strips.some((test) => test(x, y, r))
      )
        continue
      plant(x, y, r)
    }
  // Smaller trees in the village and perimeter courtyards.
  for (const id of ['V', 'A', 'B', 'W', 'S', 'F', 'E'] as const) {
    const [a, b, c, d] = plan.zones[id].rect
    for (let u = a + 4; u < c - 4; u += 8)
      for (let v = b + 4; v < d - 4; v += 8) {
        const x = u + rand() * 2,
          y = v + rand() * 2,
          r = 2 + rand() * 1.7
        if (
          (id === 'A' && Math.abs(x) < 41) ||
          pads.some((p) => distance(x, y, p.rect) < r + 1.4) ||
          strips.some((test) => test(x, y, r))
        )
          continue
        plant(x, y, r)
      }
  }
  batch.finish()
  return count
}

/** Add this sibling of createCampus().root directly to a Three.js scene. */
export function createExpansion() {
  const root = new T.Group()
  root.name = 'MP-X01'
  tagSite(root)
  root.rotation.x = -Math.PI / 2
  const batch = kit()
  ground(root)
  const buildings = group(root, 'Expansion buildings')
  const paths = group(root, 'Expansion paths')
  const canopies = group(root, 'Covered walks')
  const trees = group(root, 'Forest')
  const footprints = new Map<FootprintId, T.Group>()
  for (const id of Object.keys(plan.footprints) as FootprintId[]) {
    const node = group(buildings, id)
    node.userData.zone = plan.footprints[id].zone as ZoneId
    node.userData.footprint = id
    building(node, id, batch(node))
    footprints.set(id, node)
  }
  walks(paths, canopies, batch)
  const treeCount = forest(batch(trees))
  return {
    root,
    buildings,
    paths,
    canopies,
    trees,
    treeCount,
    footprints,
    resolveFootprint(key: string) {
      const facility = resolveFacilityIdentity(key)
      return facility && footprints.get(facility.legacyKey as FootprintId)
    },
    dispose: retainResources(root),
  }
}
