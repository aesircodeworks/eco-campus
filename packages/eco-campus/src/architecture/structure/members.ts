import { openingBay } from '../../interactions/doors/entrances.js'
import {
  edge,
  facadeRadius,
  lastLift,
  lift,
  liftStops,
  rise,
  stair,
} from '../../spatial/collision/layout.js'
import { plates, polar, site, TAU, type Point } from '../../core/site.js'

// P03.2 post locations. The support index refers to the floor below the slab.
export const atriumPosts = Array.from({ length: 20 }, (_, j) => (TAU * j) / 20).filter(
  (a) => Math.cos(a) <= 0.79 && Math.abs(Math.sin(a)) <= 0.99,
)
export const atriumRadius = 8.44
export const slabDepth = (i: number) => (i ? 0.43 : 0.24)
export const shaftHeight = (i: number) => (i === lastLift ? rise - slabDepth(i + 1) : rise)
export const shaftTop = liftStops[lastLift].z + shaftHeight(lastLift)
export function supports(i: number) {
  const posts = atriumPosts.map((a, j) => ({
    code: 'A' + String(j + 1).padStart(2, '0'),
    a,
    r: atriumRadius,
    radius: 0.145,
  }))
  for (let j = 0; j < 16; j++) {
    const a = (j * TAU) / 16,
      r = facadeRadius(i, a)
    const [x] = polar(0, 0, r, a)
    if (Math.abs(x) <= 2.6 || openingBay(i, j * 6)) continue
    posts.push({ code: 'P' + String(j + 1).padStart(2, '0'), a, r, radius: 0.203 })
  }
  return posts
}
export const families = {
  slabs: 'Floor slabs',
  columns: 'Columns',
  rings: 'Ring beams',
  beams: 'Radial beams',
  tips: 'Cantilevers',
  core: 'Lift core',
  pads: 'Foundations',
  reserve: 'Root reserve',
}
export type Family = keyof typeof families
export const familyIds = Object.keys(families) as Family[]
export const drop = 0.34
export const width = 0.28
export const reserveRadius = site.tree.open_radius
export const foundationBottom = -1.42
export const degrees = (a: number) => ((a * 360) / TAU + 360) % 360
export function projection(i: number) {
  const p = plates[i],
    below = plates[i - 1]
  if (!below) return null
  const dx = p.center[0] - below.center[0],
    dy = p.center[1] - below.center[1]
  const offset = Math.hypot(dx, dy)
  const a = Math.atan2(dy, dx)
  const length = Math.max(0, offset + p.radius - below.radius)
  return { length, a, tip: polar(p.center[0], p.center[1], p.radius, a) }
}
type Shape =
  | { kind: 'deck' }
  | { kind: 'post'; at: Point; radius: number; axis: string }
  | { kind: 'pad'; at: Point; angle: number; w: number; d: number }
  | { kind: 'rib'; a: number; start: number; end: number }
  | { kind: 'band'; path: Point[]; thickness: number }
  | { kind: 'walls' }
  | { kind: 'root' }
export type Member = {
  id: string
  i: number
  family: Family
  name: string
  shape: Shape
  base: number
  top: number
  measure: string
  description: string
}
const xy = (p: Point) => p.map((n) => n.toFixed(2)).join(', ') + ' m'
const dim = (n: number) => n.toFixed(2) + ' m'

// All elevations in the register are design datums, independent of display separation.
// One level contains its plate and the members directly under it.
export function frameSchedule() {
  const members: Member[] = []
  for (const [i, p] of plates.entries()) {
    const deck = p.z - slabDepth(i),
      bottom = deck - drop
    const lower = Math.max(0, i - 1)
    const count: Partial<Record<Family, number>> = {}
    function add(
      family: Family,
      name: string,
      shape: Shape,
      base: number,
      top: number,
      measure: string,
      description: string,
    ) {
      const n = (count[family] = (count[family] ?? 0) + 1)
      const prefix = {
        slabs: 'S',
        columns: 'C',
        rings: 'R',
        beams: 'B',
        tips: 'E',
        core: 'K',
        pads: 'F',
        reserve: 'T',
      }[family]
      const id = p.id + '-' + prefix + String(n).padStart(2, '0')
      members.push({ id, i, family, name, shape, base, top, measure, description })
    }
    add(
      'slabs',
      'Annular slab',
      { kind: 'deck' },
      deck,
      p.z,
      'Ø ' + p.radius * 2 + ' m',
      'Plate center ' +
        xy(p.center as Point) +
        '. The 16 m atrium stays on the tree axis. ' +
        (i
          ? liftStops[i]
            ? 'Stair, lift and both service cuts are open.'
            : 'Roof slab closes the west shaft. Stair and service openings remain.'
          : 'The two service slots pass through the ground slab.'),
    )
    for (const post of supports(lower)) {
      const { code, a, r, radius } = post,
        at = polar(0, 0, r, a)
      const inner = code.startsWith('A')
      if (i) {
        add(
          'columns',
          (inner ? 'Atrium' : 'Façade') + ' column · ' + code,
          { kind: 'post', at, radius, axis: code },
          plates[lower].z,
          bottom,
          'Ø ' + (radius * 2000).toFixed() + ' mm',
          'Axis ' +
            xy(at) +
            '. ' +
            (inner
              ? 'This line repeats at the same position on every storey.'
              : 'Follows the glazing line below this slab. Changes of radius put the next column on a radial beam.'),
        )
      } else {
        const w = inner ? 1.48 : 1.82,
          d = inner ? 1.74 : 1.82
        const center = polar(0, 0, inner ? r + 0.5 : Math.min(r, p.radius - 1.04), a)
        add(
          'pads',
          (inner ? 'Atrium' : 'Perimeter') + ' pad · ' + code,
          { kind: 'pad', at: center, angle: a, w, d },
          foundationBottom,
          bottom,
          w + ' × ' + d + ' m',
          'Pad center ' +
            xy(center) +
            '. ' +
            (inner
              ? 'Offset outward from the post to keep the footprint beyond the 8 m study circle. Eccentricity needs review.'
              : 'Reserved below the ground façade post. Bearing conditions are unknown.'),
        )
      }
    }
    if (i)
      add(
        'core',
        'Lift core',
        { kind: 'walls' },
        plates[lower].z,
        liftStops[i] ? p.z : deck,
        lift.w + ' × ' + lift.d + ' m',
        liftStops[i]
          ? 'Three continuous walls and an east doorway within the existing lift cut. Candidate for lateral restraint. Torsion and connections need analysis.'
          : 'L03 is the last stop. Walls end at the underside of the roof slab. The roof garden is reached by the east stair.',
      )
    else {
      add(
        'pads',
        'Core base',
        { kind: 'pad', at: [lift.x, lift.y], angle: 0, w: 3.22, d: 3.48 },
        foundationBottom,
        bottom,
        '3.22 × 3.48 m',
        'Reserved below the lift. Pit and foundation design remain open.',
      )
      add(
        'reserve',
        'Tree root reserve',
        { kind: 'root' },
        foundationBottom,
        0,
        'R ' + reserveRadius.toFixed(2) + ' m',
        'The atrium footprint sets a provisional no-footing zone. Actual roots may extend farther. Confirm by survey and arborist review.',
      )
    }
    function band(name: string, path: Point[], t: number, detail: string) {
      const length = path
        .slice(1)
        .reduce((sum, [x, y], j) => sum + Math.hypot(x - path[j][0], y - path[j][1]), 0)
      add(
        'rings',
        name,
        { kind: 'band', path, thickness: t },
        bottom,
        deck,
        dim(length) + ' run',
        detail,
      )
    }
    function arc(
      r: number | ((a: number) => number),
      start = 0,
      end = TAU,
      center = p.opening_center,
    ) {
      const n = Math.ceil(((end - start) * 256) / TAU)
      return Array.from({ length: n + 1 }, (_, j) => {
        const a = start + ((end - start) * j) / n
        return polar(center[0], center[1], typeof r === 'number' ? r : r(a), a)
      })
    }
    const angle = (3 * TAU) / 32
    band(
      'Atrium ring',
      arc(atriumRadius, i ? angle : 0, i ? TAU - angle : TAU),
      0.36,
      'Follows the inner column line around the open garden.',
    )
    if (i) {
      band(
        'Stair outer trimmer',
        arc(stair.outer + 0.23, -angle, angle),
        0.32,
        'Carries the shortened east ribs around the outer edge of the stair opening.',
      )
      band(
        'Stair inner trimmer',
        arc(8.18, -angle, angle),
        0.22,
        'Follows the narrow strip between the stair and the garden.',
      )
    }
    band(
      'Façade transfer ring',
      arc((a) => facadeRadius(lower, a)),
      0.28,
      'Connects the outer heads below this floor, including across the door bays.',
    )
    band(
      'Edge beam',
      arc(p.radius - 0.17, 0, TAU, p.center),
      0.27,
      'Follows the outer slab edge, including offset terraces.',
    )
    function rib(a: number, start: number, end: number, name: string, extension = false) {
      if (end - start < 0.001) return
      add(
        extension ? 'tips' : 'beams',
        name,
        { kind: 'rib', a, start, end },
        bottom,
        deck,
        dim(end - start) + ' run',
        degrees(a).toFixed(2) +
          '° from east. ' +
          (extension
            ? 'Beyond the outer support line to the edge beam. This modeled length differs from the projection past the slab below.'
            : 'Joins the inner frame to the next bearing line. Beam depth is a drawing allowance.'),
      )
    }
    for (let j = 0; j < 32; j++) {
      const a = (j * TAU) / 32,
        k = Math.min(j, 32 - j)
      const line = facadeRadius(lower, a)
      if (i && j === 16) {
        rib(a, atriumRadius, -lift.x - lift.w / 2, 'Core link · east')
        rib(a, -lift.x + lift.w / 2, line, 'Core link · west')
      } else {
        const start = i && k <= 3 ? (k === 3 ? 8.18 : stair.outer + 0.23) : atriumRadius
        rib(a, start, line, i && k === 3 ? 'Stair header' : i ? 'Radial girder' : 'Ground tie')
      }
      if (i) rib(a, line, edge(i, a) - 0.17, 'Edge cantilever', true)
      else rib(a, line, edge(i, a) - 0.17, 'Ground edge tie')
    }
  }
  return members
}

// Two examples with a continuous perimeter axis all the way to the ground.
// This is a geometric trace. It makes no assumption about load distribution.
export function traceBay(members: Member[], level: 1 | 2) {
  const ends = members.filter((m) => m.i === level && m.shape.kind === 'rib' && m.family === 'tips')
  const length = (m: Member) => (m.shape.kind === 'rib' ? m.shape.end - m.shape.start : 0)
  const tip = ends.sort((a, b) => length(b) - length(a))[0]
  if (!tip || tip.shape.kind !== 'rib') throw new Error('Missing cantilever')
  const { a, start } = tip.shape
  const [x, y] = polar(0, 0, start, a)
  const ids = members
    .filter((m) => {
      if (m.i > level) return false
      const s = m.shape
      if (s.kind === 'post') return Math.hypot(s.at[0] - x, s.at[1] - y) < 0.001
      if (s.kind === 'pad') return Math.hypot(s.at[0] - x, s.at[1] - y) < 0.3
      return s.kind === 'rib' && s.a === a && (m.i === level || m.i === 0 || m.family === 'beams')
    })
    .map((m) => m.id)
  return { tip, ids: new Set(ids), level }
}
