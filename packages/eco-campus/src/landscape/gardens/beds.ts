import type { Outline } from '../../architecture/outlines.js'
import { requireSubspaceIdentity } from '../../core/spaces.js'
import { tagSpace, tagSubspace } from '../../three/facility.js'
import * as T from 'three'
import { Surface, radial } from '../vegetation/botany.js'
import type { Kit } from '../../architecture/interiors/furnish.js'
import { edge, rad } from '../../spatial/collision/layout.js'
import { clay, group, matte, porcelain, steel, stone } from '../../three/primitives.js'
import { polar, seeded, TAU } from '../../core/site.js'

// Angular intervals are measured counterclockwise from east around T01.
// Both terrace plates are eccentric, so every section follows the actual edge.
export const decks = [4, 1, 2]
export type Bed = {
  floor: number
  start: number
  end: number
  depth: number
  seat: boolean
  id: string
  island?: number
}
export const beds: Bed[] = []
function bed(floor: number, from: number, to: number, depth: number, seat = true) {
  beds.push({
    floor,
    start: from * rad,
    end: to * rad,
    depth,
    seat,
    id: 'B' + String(beds.length + 1).padStart(2, '0'),
  })
}
// Leave an open window on all four lookout axes and clear the two roof risers.
for (let q = 0; q < 4; q++) {
  const a = 90 * q
  bed(4, a + 8, a + 38, q === 2 ? 1.07 : 1.36, q !== 2)
  bed(4, a + 42, a + 53, 0.94, false)
  bed(4, a + 57, a + 82, q === 1 ? 1.07 : 1.38, q !== 1)
}
for (const [a, b, d] of [
  [-42, -26, 1.22],
  [-23, -8, 1.43],
  [-6, 9, 1.36],
  [12, 29, 1.52],
  [32, 53, 1.43],
  [56, 70, 1.22],
  [72, 82, 0.89],
])
  bed(1, a, b, d, a < 70)
for (let j = 0; j < 12; j++) {
  const a = 30 * j
  const deep = a >= 120 && a <= 300
  bed(2, a - 12, a + 12, deep && a !== 300 ? 1.85 : 1.03, deep && a !== 300)
}
// Freestanding garden islands break up the long views across the paving.
for (const [i, angles, radius] of [
  [4, [60, 149, 211, 300], 12.37],
  [2, [170, 208, 245], 19.2],
] as const) {
  for (const a of angles) {
    const half = i === 4 ? 9 : 6.8
    bed(i, a - half, a + half, 1.47, true)
    beds[beds.length - 1].island = radius
  }
}
export function profile(b: Bed, t: number) {
  if (!Number.isFinite(t) || t < 0 || t > 1)
    throw new RangeError('Expected bed position from 0 to 1')
  const a = b.start + (b.end - b.start) * t
  if (b.island) {
    const center = b.island + 0.28 * Math.sin(Math.PI * t)
    const half = 0.16 + 0.58 * Math.sin(t * Math.PI) ** 0.49
    return { a, inner: center - half, outer: center + half }
  }
  const outer = edge(b.floor, a) - 0.75
  const taper = 0.54 + 0.46 * Math.sin(Math.PI * t) ** 0.54
  const inner = outer - b.depth * taper * (1 + 0.12 * Math.sin(t * TAU + b.start * 4))
  return { a, inner, outer }
}
const bone = new T.Color(0xfaf9f4),
  stoneTone = new T.Color(0xdddcd4),
  soil = new T.Color(0xbebeb5),
  reveal = new T.Color(0x959f98),
  slat = new T.Color(0xe8e1d5)
const foliage = [0xced6c6, 0xc1ccb9, 0xf4f4eb, 0xdde4d4, 0xe6e8dc].map((n) => new T.Color(n))

// Loft a cross-section along a polar path. Duplicate face edges keep crisp
// architectural arrises, while consecutive samples share normals along the arc.
export function strip(
  s: Surface,
  n: number,
  at: (t: number) => [T.Vector3, T.Vector3],
  color: T.Color,
) {
  let prev = 0
  for (let j = 0; j <= n; j++) {
    const [a, b] = at(j / n)
    const i = s.vertex(a, color)
    s.vertex(b, color)
    if (j) {
      s.triangle(prev, prev + 1, i + 1)
      s.triangle(prev, i + 1, i)
    }
    prev = i
  }
}
export function bedStats(b: Bed) {
  const p = profile(b, 0.5)
  let area = 0,
    seatLength = 0
  const n = 100
  for (let j = 0; j < n; j++) {
    const { inner, outer } = profile(b, (j + 0.5) / n)
    const da = (b.end - b.start) / n
    area += (outer ** 2 - inner ** 2) * da * 0.5
    if (b.seat && j >= 19 && j < 81) {
      const a = profile(b, j / n),
        z = profile(b, (j + 1) / n)
      seatLength += radial(a.a, a.inner - 0.27).distanceTo(radial(z.a, z.inner - 0.27))
    }
  }
  return {
    area,
    seatLength,
    height: b.seat ? 0.62 : 0.49,
    angle: p.a,
    at: polar(0, 0, (p.inner + p.outer) / 2, p.a),
  }
}
const sections = (b: Bed) => Math.ceil((b.end - b.start) * edge(b.floor, b.start) * 4)
export function bedOutline(b: Bed): Outline {
  const n = sections(b)
  const side = (key: 'inner' | 'outer') =>
    Array.from({ length: n + 1 }, (_, j) => {
      const p = profile(b, j / n)
      return polar(0, 0, p[key], p.a)
    })
  return [[[...side('outer'), ...side('inner').reverse()]]]
}
function planter(k: Kit, b: Bed, parent = k.frame) {
  const shell = new Surface(),
    bench = new Surface(),
    plants = new Surface()
  const h = b.seat ? 0.62 : 0.49
  const count = sections(b)
  const point = (t: number, side: 'inner' | 'outer', offset: number, z: number) => {
    const section = profile(b, t)
    return radial(section.a, section[side] + offset, z)
  }
  for (const side of ['inner', 'outer'] as const) {
    const sign = side === 'inner' ? 1 : -1
    const p = (t: number, u: number, z: number) => point(t, side, u * sign, z)
    strip(shell, count, (t) => [p(t, 0.042, 0.012), p(t, 0.042, 0.1)], reveal)
    strip(shell, count, (t) => [p(t, 0, 0.1), p(t, 0, h - 0.05)], stoneTone)
    strip(shell, count, (t) => [p(t, 0, h - 0.05), p(t, 0, h)], bone)
    strip(shell, count, (t) => [p(t, 0, h), p(t, 0.105, h)], bone)
    strip(shell, count, (t) => [p(t, 0.105, h), p(t, 0.105, h - 0.09)], stoneTone)
  }
  for (const t of [0, 1]) {
    strip(
      shell,
      1,
      (u) => [
        point(t, 'inner', 0, 0.015 + (h - 0.015) * u),
        point(t, 'outer', 0, 0.015 + (h - 0.015) * u),
      ],
      bone,
    )
    const dt = ((t === 0 ? 1 : -1) * 0.33) / count
    strip(
      shell,
      1,
      (u) => [point(t + dt * u, 'inner', 0, h), point(t + dt * u, 'outer', 0, h)],
      bone,
    )
    strip(
      shell,
      1,
      (u) => [point(t + dt, 'inner', 0, h - 0.09 * u), point(t + dt, 'outer', 0, h - 0.09 * u)],
      stoneTone,
    )
  }
  strip(
    shell,
    count,
    (t) => [point(t, 'inner', 0.08, h - 0.085), point(t, 'outer', -0.08, h - 0.085)],
    soil,
  )
  // A continuous recessed plinth supports five curved slats.
  if (b.seat) {
    const at = (t: number, u: number, z: number) => point(0.19 + 0.62 * t, 'inner', -u, z)
    strip(bench, count, (t) => [at(t, 0.48, 0.018), at(t, 0.48, 0.414)], stoneTone)
    strip(bench, count, (t) => [at(t, 0.49, 0.414), at(t, 0, 0.414)], reveal)
    for (const t of [0, 1])
      strip(bench, 1, (u) => [at(t, 0, 0.02 + u * 0.394), at(t, 0.48, 0.02 + u * 0.394)], stoneTone)
    for (let j = 0; j < 5; j++) {
      const d = 0.026 + j * 0.106
      strip(bench, count, (t) => [at(t, d + 0.091, 0.473), at(t, d, 0.473)], slat)
      for (const side of [d, d + 0.091])
        strip(bench, count, (t) => [at(t, side, 0.41), at(t, side, 0.473)], slat)
      for (const t of [0, 1])
        strip(
          bench,
          1,
          (u) => [at(t, d, 0.41 + u * 0.063), at(t, d + 0.091, 0.41 + u * 0.063)],
          slat,
        )
    }
  }
  // The wall and permanent bench plinth are one fixed footprint. Small
  // tangent boxes enclose both ends of each curved piece for route checks.
  for (let j = 0; j < count; j++) {
    const lo = j / count,
      hi = (j + 1) / count,
      { a } = profile(b, (lo + hi) / 2)
    const seat = b.seat && hi > 0.19 && lo < 0.81
    const ends = [lo, (lo + hi) / 2, hi].map((t) => profile(b, t))
    const r0 = Math.min(...ends.map((p) => p.inner)) - (seat ? 0.55 : 0) - 0.01
    const r1 = Math.max(...ends.map((p) => p.outer)) + 0.01
    k.layout.add(
      k.i,
      ...polar(0, 0, (r0 + r1) / 2, a),
      r1 - r0,
      (r1 * (b.end - b.start)) / count + 0.01,
      a,
      'fixed',
      b.id,
    )
  }
  const rng = seeded(12051 + Math.floor(100 * b.start) + k.i)
  const length = (b.end - b.start) * (edge(k.i, b.start) - 1.3)
  const rows = b.depth > 1.2 ? 4 : 3
  for (let j = 0; j < Math.floor(length * 3); j++) {
    for (let row = 0; row < rows; row++) {
      const t = 0.036 + (0.928 * (j + 0.24 + rng() * 0.56)) / Math.floor(length * 3)
      const { a, inner, outer } = profile(b, t)
      const r = inner + 0.12 + ((outer - inner - 0.24) * (row + 0.26 + 0.48 * rng())) / rows
      const p = radial(a, r, h - 0.112)
      const grass = row === rows - 1 || Math.cos(16 * t + b.start) > 0
      const size = (0.33 + 0.31 * rng() + 0.068 * row) * (0.88 + 0.22 * Math.sin(10 * t + b.end))
      const tone = foliage[(row + Math.floor(3 * t) + k.i) % foliage.length]
      for (let q = 0; q < (grass ? 17 : 10); q++) {
        const reach = size * (0.42 + 0.55 * rng())
        const tip = p
          .clone()
          .add(
            radial(
              q * 2.4 + a,
              reach * (grass ? 0.42 : 0.81),
              size * (0.28 + rng() * (grass ? 1.09 : 0.58)),
            ),
          )
        plants.leaf(p, tip, reach * (grass ? 0.06 : 0.22), reach * 0.3, q === 1 ? bone : tone)
      }
    }
  }
  // Small multi-stem shrubs punctuate the lower planting in irregular groups.
  const tall = k.i === 4 ? 1.34 : 1.95
  for (const t of b.depth > 1.1 ? [0.14, 0.28, 0.62, 0.74, 0.84] : [0.27, 0.56]) {
    const { a, inner, outer } = profile(b, t)
    const p = radial(a, (inner + outer) / 2, h - 0.1)
    for (let arm = 0; arm < 6; arm++) {
      const turn = a + arm * 2.4
      const head = p.clone().add(radial(turn, 0.18 + 0.28 * rng(), tall * (0.55 + 0.31 * rng())))
      const mid = p.clone().lerp(head, 0.56).add(radial(turn, 0.07))
      plants.limb([p, mid, head], [0.033, 0.021, 0.007], reveal, 5, 4)
      for (let j = 0; j < 4; j++) {
        const origin = mid.clone().lerp(head, 0.26 + j * 0.24)
        for (let q = 0; q < 5; q++) {
          const tip = origin
            .clone()
            .add(radial(turn + q * 2.4, 0.16 + 0.16 * rng(), 0.04 + 0.19 * rng()))
          plants.leaf(origin, tip, 0.081, 0.063, foliage[(arm + j) % 5])
        }
      }
    }
  }
  // Spikes above the groundcover carry small porcelain flower heads.
  for (let j = 0; j < length * 3; j++) {
    const t = 0.1 + 0.8 * rng()
    const { a, inner, outer } = profile(b, t)
    const r = inner + (outer - inner) * (0.23 + 0.49 * rng())
    const p = radial(a, r, h - 0.1)
    const head = p.clone().add(radial(a + 0.6, 0.16, 0.52 + 0.36 * rng()))
    plants.limb([p, head], [0.009, 0.007], foliage[1], 4, 1)
    for (let n = 0; n < 6; n++)
      plants.leaf(head, head.clone().add(radial((n * TAU) / 6, 0.071, 0.045)), 0.037, 0.019, bone)
  }
  const node = group(parent, 'Planter ' + b.id)
  node.userData.bed = b.id
  tagSubspace(node, node.name)
  shell.add(node, 'Raised bed')
  if (b.seat) bench.add(node, 'Bench slats')
  plants.add(node, 'Outdoor planting')
}

const paper = matte(0xfaf9f6),
  linen = matte(0xd8ddd4)
// Architectural review tables carry small white massing studies.
function review(k: Kit) {
  k.obstacle(0, 0, 2.5, 1.02)
  k.box(paper, 0, 0, 0.825, 2.5, 1.02, 0.097)
  for (const s of [-1, 1]) {
    k.box(stone, s * 0.88, 0, 0.405, 0.14, 0.88, 0.81)
    k.chair(s * 1.65, 0, (s * Math.PI) / 2)
  }
  k.box(linen, 0, 0, 0.887, 1.72, 0.78, 0.036)
  for (let j = 0; j < 5; j++) {
    const h = 0.12 + 0.042 * (j % 3)
    k.box(
      porcelain,
      (j - 2) * 0.316,
      0.105 * Math.cos(j * 2),
      0.902 + h / 2,
      0.268,
      0.4,
      h,
      0.12 * Math.sin(j),
    )
  }
}
function lookout(k: Kit) {
  // Two short leaning rails leave a clear axial view between the planted wings.
  for (const sign of [-1, 1]) {
    const u = sign * (k.layout.safetyStudy && k.zone.title === 'Lookout West' ? 1.57 : 1.28)
    k.obstacle(u, 2.03, 1.1, 0.41)
    for (const x of [-0.39, 0.39]) k.pole(steel, u + x, 2.03, 0.018, 0.034, 0.998)
    k.box(clay, u, 2.03, 1.047, 1.1, 0.41, 0.071)
    k.box(linen, u, 2.03, 1.087, 0.38, 0.22, 0.016)
  }
}
export function outdoorBay(k: Kit, index: number) {
  k.frame.userData.outdoor = true
  const local = beds.filter((b) => b.floor === k.i)
  if (k.i === 4 && index === 0) {
    const garden = group(k.frame.parent!, 'Roof Garden')
    tagSpace(garden, 'ECO-SPC-000080')
    for (const b of local) planter(k, b, garden)
  } else if (k.i !== 4) {
    for (const b of local)
      if (requireSubspaceIdentity('Planter ' + b.id).spaceIdentifier === k.zone.spaceIdentifier)
        planter(k, b)
  }
  if (k.i === 4) {
    if (index % 3 === 0) {
      k.zone.detail = 'An open view between planted wings, with a pair of leaning rails.'
      lookout(k)
    } else if ([1, 4, 8, 11].includes(index)) {
      k.zone.detail = 'A small gathering table on the outer garden walk.'
      k.round(0, index === 1 || index === 11 ? 0.18 : -0.17, 4, 0.53)
    } else {
      k.zone.detail = 'A quiet garden bay with a curved seat facing the tree.'
    }
    if (index === 3 || index === 8) k.person(-2.18, -0.98)
  } else if (k.i === 1) {
    k.zone.detail = 'Outdoor coworking tables and curved planting along the eastern crescent.'
    for (const u of [-5.3, 0, 5.3])
      k.round(u, u ? -0.95 : k.layout.safetyStudy ? -0.3 : -0.43, 4, 0.65)
    for (const sign of [-1, 1]) {
      const x = sign * 10.4
      k.round(x, -2.89, 4, 0.57)
      k.person(x - sign * 1.72, -2.34)
    }
  } else {
    k.zone.detail =
      index % 2
        ? 'Outdoor critique table with study models.'
        : 'A shared table beside the planted review walk.'
    if (index % 2) review(k)
    else k.round(0, -0.36, 4, 0.65)
    if (index === 2) k.person(-1.86, 0.74)
  }
  k.finish()
}
