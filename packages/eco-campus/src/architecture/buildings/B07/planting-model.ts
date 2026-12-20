import * as T from 'three'
import type { XYZ } from '../../../core/site.js'
import { kit } from '../../../expansion/architecture.js'
import { group } from '../../../three/primitives.js'
import { retainResources } from '../../../three/resources.js'
import { botanicalRing, type GardenGrowth } from './garden.js'
import {
  bedDetail,
  gardenSchedule,
  gardenPoint,
  gardenDrip,
  gardenPort,
  gardenRoute,
  gardenMains,
  type GardenCircuit,
} from './planting.js'

export const gardenComponents = ['Leaf', 'Trunk', 'Edge', 'Fixture', 'Tool'] as const
export type GardenComponent = (typeof gardenComponents)[number]

// Keep the register and the normal Dome draw unchanged. Split the identical
// geometry by display only in the isolated study, for picking and measurement.
export function createDomePlanting(growth: GardenGrowth) {
  const root = new T.Group()
  const ring = botanicalRing(root, true, growth)
  const batch = kit()
  const pipes = group(root, 'B07 / Below slab')
  const main = batch(pipes)
  const drawn = new Set<string>()
  const segment = (from: XYZ, to: XYZ, width: number, color: number, target = main) => {
    const key = from.join() + '/' + to.join()
    if (drawn.has(key)) return
    drawn.add(key)
    const [dx, dy, dz] = to.map((v, i) => v - from[i])
    const mid = to.map((v, i) => (v + from[i]) / 2) as XYZ
    target.box(
      color,
      ...mid,
      Math.hypot(dx, dy, dz),
      width,
      width,
      Math.atan2(dy, dx),
      0,
      -Math.atan2(dz, Math.hypot(dx, dy)),
    )
  }
  const displays = gardenSchedule.map((bed) => {
    const groupNode = ring.children[bed.index] as T.Group
    const { mid } = bed
    const fixture = group(groupNode, 'Bed services')
    const tool = group(groupNode, 'Service reach')
    const fit = batch(fixture)
    const pole = batch(tool)
    const at = (r: number, z: number) => gardenPoint(r, mid, z)
    // Sealed access caps inside the rim. The grow bar and its dry bracket
    // are above the planting, independent of the three wet sleeves below.
    fit.box(0xf4f5e8, ...at(9.07, 2.46), 0.14, 0.62, 0.064, mid)
    fit.box(0x9eada6, ...at(9.27, 1.47), 0.045, 0.045, 1.98, mid)
    fit.box(0x9eada6, ...at(9.19, 2.46), 0.18, 0.045, 0.044, mid)
    fit.add('round', 0x517a69, ...at(gardenMains.feed, 0.49), 0.14, 0.14, 0.08)
    fit.add('round', 0x849a9a, ...at(gardenMains.drain, 0.28), 0.1, 0.1, 0.48)
    fit.add('round', 0xe6eeef, ...at(gardenMains.drain, 0.53), 0.16, 0.16, 0.04)
    fit.add(
      'round',
      0xb59a6b,
      ...at(gardenMains.spill, bedDetail.lip / 2),
      0.09,
      0.09,
      bedDetail.lip,
    )
    const { toolStart, toolEnd, poleHeight } = bedDetail
    pole.box(
      0xa27949,
      ...at((toolEnd + toolStart) / 2, poleHeight),
      toolEnd - toolStart,
      0.056,
      0.056,
      mid,
    )
    pole.box(0x59736a, ...at(toolEnd, poleHeight), 0.07, 0.14, 0.12, mid)
    pole.finish()
    const drip = gardenDrip(bed)
    for (let i = 1; i < drip.length; i++) segment(drip[i - 1], drip[i], 0.018, 0x627e73, fit)
    fit.finish()
    for (const c of Object.keys(gardenMains) as GardenCircuit[]) {
      const path = gardenRoute(bed, c)
      const color = { feed: 0x548884, drain: 0x587993, spill: 0xad774a }[c]
      for (let i = 1; i < path.length; i++)
        segment(path[i - 1], path[i], c === 'feed' ? 0.032 : 0.055, color)
      if (bed.index === 0 || bed.index === 7) {
        const {
          at: [x, y, z],
        } = gardenPort(bed, c)
        main.box(color, x, y, z - 0.22, c === 'feed' ? 0.26 : 0.62, c === 'feed' ? 0.26 : 0.62, 0.5)
      }
    }
    const find = (suffix: string) => groupNode.children.find((o) => o.name.endsWith(suffix))!
    const parts: Record<GardenComponent, T.Object3D> = {
      Leaf: find('Fronds'),
      Trunk: find('/ trunk'),
      Edge: find('/ box'),
      Fixture: fixture,
      Tool: tool,
    }
    return { bed, parts }
  })
  main.finish()
  return { root, displays, pipes, dispose: retainResources(root) }
}
