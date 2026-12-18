import type * as T from 'three'
import { difference, intersection, union } from 'polyclip-ts'
import { plates, polar, TAU } from '../../../core/site.js'
import { requireSubspaceIdentity } from '../../../core/spaces.js'
import { bayCount, bayPoint, entrances } from '../../../interactions/doors/entrances.js'
import { lift, liftStops, rad, stair, type Zone } from '../../../spatial/collision/layout.js'
import { shafts } from '../../../systems/plumbing/shafts.js'
import { bedOutline, beds } from '../../../landscape/gardens/beds.js'
import { floorFinish, prepare, rectangle, type Ring, type Outline } from '../../outlines.js'
import { curveSegments } from './structure.js'

// Setting-out lines for the open bays. Angles run counterclockwise from
// east about the tree. Radial limits are metres to the paving joints.
// The façade, enclosed rooms and vertical cores cut these areas back.
type Bay = readonly [from: number, to: number, inner: number, outer: number | 'facade']
const bays: Record<string, Bay> = {
  'ECO-SPC-000001': [-131, -101, 13.3, 19.2],
  'ECO-SPC-000002': [-75, -46, 13.5, 20.3],
  'ECO-SPC-000003': [-37, 37, 11.5, 21],
  'ECO-SPC-000005': [109, 130, 13, 18.9],
  'ECO-SPC-000008': [64, 84, 16.3, 20.3],
  'ECO-SPC-000020': [-35, -3, 11.65, 17.45],
  'ECO-SPC-000021': [4, 36, 11.65, 17.45],
  'ECO-SPC-000022': [40, 67, 11.45, 17.95],
  'ECO-SPC-000023': [110, 129, 11.45, 18.35],
  'ECO-SPC-000026': [236, 263, 12.45, 18.95],
  'ECO-SPC-000033': [-17, 17, 11.15, 'facade'],
  'ECO-SPC-000034': [25, 54, 11.15, 'facade'],
  'ECO-SPC-000036': [100, 127, 11.15, 'facade'],
  'ECO-SPC-000037': [128, 154, 11.15, 'facade'],
  'ECO-SPC-000038': [174, 191, 13.35, 'facade'],
  'ECO-SPC-000039': [209, 236, 11.15, 'facade'],
  'ECO-SPC-000041': [280, 308, 11.15, 'facade'],
  'ECO-SPC-000042': [311, 339, 11.15, 'facade'],
  'ECO-SPC-000058': [174, 191, 13.35, 'facade'],
}
const terraces: Record<string, readonly [number, number]> = {
  'ECO-SPC-000027': [-45, 86],
  // Joints fall in the gaps between raised beds, including the islands.
  'ECO-SPC-000043': [45, 163],
  'ECO-SPC-000044': [163, 197],
  'ECO-SPC-000045': [197, 255],
  'ECO-SPC-000046': [255, 285],
  'ECO-SPC-000047': [285, 405],
}
const commons = [
  'ECO-SPC-000018',
  'ECO-SPC-000032',
  'ECO-SPC-000052',
  'ECO-SPC-000067',
  'ECO-SPC-000080',
]

function sector(
  start: number,
  end: number,
  inner: number,
  outer: number,
  n = Math.ceil((end - start) / rad),
): Outline {
  const arc = (r: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      // Adjacent sectors share identical endpoints, even at 405° / 45°.
      const a = i === n ? end : start + ((end - start) * i) / n
      return polar(0, 0, r, a % TAU)
    })
  return [[[...arc(outer), ...arc(inner).reverse()]]]
}
function room(z: Zone): Outline {
  const [w, d] = z.size!,
    c = Math.cos(z.angle),
    s = Math.sin(z.angle)
  const ring = rectangle(0, z.depthOffset ?? 0, w, d)[0][0]
  return [[ring.map(([u, v]) => [z.x + u * s + v * c, z.y - u * c + v * s])]]
}
function facade(floor: number): Outline {
  const wall: Ring = []
  const doors = entrances.filter((d) => d.floor === floor)
  for (let i = 0; i < bayCount; i++) {
    if (doors.some((d) => (bayCount + i - d.first) % bayCount < d.count && i !== d.first)) continue
    wall.push(bayPoint(floor, i))
    const door = doors.find((d) => d.first === i)
    if (door?.id === 'D13') wall.push(door.at(-door.width / 2, 0), door.at(door.width / 2, 0))
  }
  return [[wall]]
}

const planting = beds.map((b) => {
  const part = requireSubspaceIdentity('Planter ' + b.id)
  const outline = bedOutline(b)
  return { floor: b.floor, part, outline, contains: prepare(outline) }
})
export function bedAt(floor: number, x: number, y: number) {
  return planting.find((b) => b.floor === floor && b.contains(x, y))?.part
}

function plan(floor: number, zones: Zone[]) {
  const plate = plates[floor],
    n = 2 * curveSegments
  const circle = (r: number, x = 0, y = 0): Ring =>
    Array.from({ length: n }, (_, i) => polar(x, y, r, (TAU * i) / n))
  const slab: Outline = [[circle(plate.radius, ...plate.center), circle(plate.opening_radius)]]
  const cuts = [sector(stair.start, stair.end, stair.inner, stair.outer, n)]
  if (liftStops[floor]) cuts.push(rectangle(lift.x, lift.y, lift.w, lift.d))
  for (const s of shafts)
    cuts.push([[rectangle(0, 0, s.width, s.depth)[0][0].map(([u, v]) => s.at(u, v))]])
  const here = zones.filter((z) => z.floor === floor)
  const rooms = here.filter((z) => z.size).map(room)
  const available = difference(slab, ...cuts, ...rooms)
  const roof = floor === plates.length - 1
  const wall = roof ? undefined : facade(floor)
  const planted = planting.filter((b) => b.floor === floor)
  const patterns: Outline[] = []
  const open = here
    .filter((z) => !z.size)
    .map((z) => {
      const code = z.referenceCode
      const terrace = terraces[code]
      let pattern: Outline
      if (terrace) {
        const [a, b] = terrace
        const paving = difference(sector(a * rad, b * rad, 10, 30), wall!)
        // A tapered bed may project across a façade chord. Its whole kerb
        // and soil belong to the Space recorded in the frozen register.
        const owned = planted.filter((b) => b.part.spaceIdentifier === z.spaceIdentifier)
        pattern = union(paving, ...owned.map((b) => b.outline))
      } else if (roof) {
        const bay = sector(z.angle - 12 * rad, z.angle + 12 * rad, 10.83, 15.8)
        pattern = difference(bay, ...planted.map((b) => b.outline))
      } else {
        const [a, b, r0, r1] = bays[code]
        // Extend to the actual façade chord instead of approximating
        // the same edge with a second, differently sampled circle.
        const limit = r1 === 'facade' ? plate.radius + Math.hypot(...plate.center) : r1
        pattern = intersection(wall!, sector(a * rad, b * rad, r0, limit))
      }
      patterns.push(pattern)
      const outline = intersection(available, pattern)
      if (!outline.length) throw Error('Empty architectural boundary ' + code)
      return { code, outline, contains: prepare(outline) }
    })
  // Use the original cutting lines in both directions. Subtracting pieces
  // already trimmed against the plate can leave narrow artefacts at joints.
  const common = difference(available, ...patterns)
  return { open, common, code: commons[floor] }
}

// The fixed drawing is shared across campus instances. Meshes and their
// materials still belong to each instance and follow Level visibility.
let plans: ReturnType<typeof plan>[] | undefined
export function drawTreePlans(levels: T.Group[], zones: Zone[]) {
  plans ??= plates.map((_, i) => plan(i, zones))
  plans.forEach(({ open, common, code }, i) => {
    floorFinish(levels[i], code, common, 0xf6f5ef)
    for (const [j, bay] of open.entries())
      floorFinish(levels[i], bay.code, bay.outline, j % 2 ? 0xecece6 : 0xe6e8e2)
  })
}
export function inOpenBay(zone: Zone, x: number, y: number) {
  const open = plans?.[zone.floor].open
  if (!open) return false
  const bay = open.find((p) => p.code === zone.referenceCode)
  if (!bay?.contains(x, y)) return false
  // The first terrace in drawing order owns the joint itself, including
  // the seam that wraps through north-east at 45 degrees.
  return !terraces[bay.code] || open.find((p) => p.contains(x, y)) === bay
}
export function commonSpace(floor: number) {
  return commons[floor]
}
