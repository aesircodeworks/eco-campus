import { domeGate } from '../../architecture/footprints.js'
import { gardenExit } from '../../architecture/buildings/B07/exit.js'
import { union, difference } from 'polyclip-ts'
import { floorMesh, type Ring } from '../../architecture/outlines.js'
import * as T from 'three'
import {
  site,
  west,
  east,
  north,
  south,
  width,
  depth,
  buildings,
  treePositions,
  polar,
  seeded,
  grade,
  TAU,
  domeX,
  domeY,
  type XYZ,
} from '../../core/site.js'
import {
  group,
  mesh,
  matte,
  ring,
  splitRing,
  clay,
  porcelain,
  stone,
  bench,
  branch,
  foliage,
  Batch,
} from '../../three/primitives.js'

function rectangle(x1: number, y1: number, x2: number, y2: number) {
  return new T.Shape([
    new T.Vector2(x1, y1),
    new T.Vector2(x2, y1),
    new T.Vector2(x2, y2),
    new T.Vector2(x1, y2),
  ])
}
function outline(points: number[][]) {
  return points.map(([x, y]) => new T.Vector2(x, y))
}
function pavingRings() {
  // The return walk joins the existing slab, with rounded corners and no
  // raised crossing at P05. Both B07 thresholds meet the circular floor.
  const { width, points } = gardenExit
  const strips: Ring[][] = []
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    const normal = Math.atan2(v - y, u - x) + Math.PI / 2
    const l = width / 2
    strips.push([
      [
        polar(x, y, l, normal),
        polar(u, v, l, normal),
        polar(u, v, -l, normal),
        polar(x, y, -l, normal),
      ],
    ])
    if (i < points.length - 1)
      strips.push([Array.from({ length: 24 }, (_, j) => polar(u, v, l, (j * TAU) / 24))])
  }
  const { x, y, radius, entry } = site.allocations.B07
  const yaw = Math.atan2(entry[1] - y, entry[0] - x) + Math.PI / 2
  // Fill both threshold joints up to the actual 96-sided edge. Stopping
  // at the tangent alone would leave crescent-shaped gaps at the sides.
  for (const [a, b] of [entry, points[0]]) {
    strips.push([
      [
        [-1.5, -0.25],
        [1.5, -0.25],
        [1.5, 0.25],
        [-1.5, 0.25],
      ].map(([u, v]) => polar(...polar(a, b, u, yaw), v, yaw + Math.PI / 2)),
    ])
  }
  const edge = Array.from({ length: 96 }, (_, i) => polar(x, y, radius, yaw + (i * TAU) / 96))
  const joined = difference(union(site.paving_xy_rings as Ring[], ...strips), [edge])
  if (joined.length !== 1) throw Error('Garden exit must connect to the existing paving')
  // The P01 drawing retains its own measured paving area. Only add
  // the new return walk and joint infill outside its original polygons.
  return { trim: joined[0], addition: difference(joined, site.paving_xy_rings as Ring[]) }
}
let groundRings: ReturnType<typeof pavingRings> | undefined
export function makeGround(parent: T.Group, includeDome = true, openSills = false) {
  const base = group(parent, 'Site')
  const lawn = rectangle(west, south, east, north)
  for (const b of buildings.filter((it) => it.id === 'B06' || it.id.startsWith('W'))) {
    const hole = new T.Path()
    hole.absarc(b.x, b.y, b.radius, 0, TAU, true)
    lawn.holes.push(hole)
  }
  const soil = mesh(
    base,
    new T.ExtrudeGeometry(lawn, { depth: 2.3, curveSegments: 80, bevelEnabled: false }),
    matte(0xd4d9d0),
    false,
  )
  soil.position.z = -2.34
  const [outer, ...holes] = site.paving_xy_rings
  const shape = new T.Shape(outline(outer))
  shape.holes = holes.map((r) => new T.Path(outline(r)))
  const paving = mesh(
    base,
    new T.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }),
    clay,
    false,
  )
  paving.name = 'United paving'
  paving.position.z = -0.07
  const { trim, addition } = (groundRings ??= pavingRings())
  floorMesh(base, addition, clay.color.getHex(), 0.07).name =
    'B07 / Garden walk and threshold joints'
  const paths = new Batch(base)
  const thresholds = [site.allocations.B07.entry, gardenExit.points[0]]
  for (const r of trim)
    for (let i = 1; i < r.length; i++) {
      const [x, y] = r[i - 1],
        [u, v] = r[i]
      // Stop the raised perimeter trim at the jambs, including the full
      // end of P01 where the canopy walk arrives.
      if (y === -90 && v === -90) continue
      if (thresholds.some(([a, b]) => Math.hypot((x + u) / 2 - a, (y + v) / 2 - b) < 1.55)) continue
      paths.rod(stone, [r[i - 1][0], r[i - 1][1], -0.005], [r[i][0], r[i][1], -0.005], 0.038)
    }
  if (includeDome)
    for (const sign of [-1, 1]) {
      const y = domeY + sign * site.dome.radius
      for (const side of [-1, 1]) {
        paths.box(clay, side * 3.62, y, 2.28, 0.29, 3.65, 4.56)
        paths.box(porcelain, side * 3.24, y, 2.28, 0.12, 3.65, 4.56)
      }
      paths.box(porcelain, 0, y, 4.64, 7.6, 3.85, 0.21)
    }
  for (const [x, y, angle] of [
    [-21, -40, 1.57],
    [21, -40, 1.57],
    [-11, -62, -0.54],
    [11, -62, 0.54],
    [-20, 27, 0.6],
    [20, 27, -0.6],
  ]) {
    paths.box(bench, x, y, 0.44, 3.7, 0.56, 0.14, angle)
    for (const d of [-1.46, 1.46])
      paths.box(clay, ...polar(x, y, d, angle), 0.18, 0.24, 0.53, 0.4, angle)
  }
  paths.finish()
  if (includeDome) {
    if (openSills)
      splitRing(base, stone, domeX, domeY, 0.012, site.dome.radius, 0.41, 0.055, domeGate.halfWidth)
    else ring(base, stone, domeX, domeY, 0.012, site.dome.radius, 0.41, 0.055)
  }
  // The foam base sits on a continuous studio floor.
  const desk = mesh(base, new T.PlaneGeometry(2400, 2400), matte(0xe7e8e5), false)
  desk.position.z = -2.36
  const underside = mesh(base, new T.BoxGeometry(width - 0.3, depth - 0.3, 0.21), stone)
  underside.position.set((west + east) / 2, (north + south) / 2, -2.36)
  return base
}

export function peopleModel(parent: T.Group) {
  const people = group(parent, 'people')
  const batch = new Batch(people)
  const jacket = matte(0x8e9b95),
    darker = matte(0x6c7773)
  const rng = seeded(212)
  function person(x: number, y: number, z: number, dir: number) {
    const scale = 0.93 + rng() * 0.13
    const p = (a: number, b: number, h: number): XYZ => [
      x + scale * (a * Math.cos(dir) - b * Math.sin(dir)),
      y + scale * (a * Math.sin(dir) + b * Math.cos(dir)),
      z + h * scale,
    ]
    const coat = rng() > 0.55 ? porcelain : jacket
    batch.ellipsoid(darker, ...p(0, 0, 1.61), 0.116, 0.12, 0.15)
    batch.rod(coat, p(0, 0, 1.385), p(0, 0, 0.83), 0.191, true)
    for (const side of [-1, 1]) {
      const stride = rng() * 0.22
      const knee = p(side * 0.085, side * stride * 0.5 + 0.05, 0.47)
      batch.rod(darker, p(side * 0.081, 0, 0.91), knee, 0.082, true)
      batch.rod(darker, knee, p(side * 0.11, stride * side, 0.04), 0.065, true)
      batch.rod(coat, p(side * 0.162, 0, 1.37), p(side * 0.24, -stride * side, 0.85), 0.062, true)
    }
  }
  for (const [x, y] of [
    [1.3, -72],
    [2.2, -72],
    [-6.4, -61],
    [13, -31],
    [14, -32],
    [18, -41],
    [-17, -39],
    [-20, -44],
    [-26, -18],
    [-31, -3],
    [-29, 6],
    [30, -8],
    [1, 36],
    [2, 37],
    [0, 53],
    [25, 17],
    [23, 18],
    [-3, -44],
    [-2, -43],
    [1, -50],
    [-36, -46],
    [0.9, -24],
    [-7, -60],
  ]) {
    person(x, y, grade(x, y) + 0.04, rng() * TAU)
  }
  batch.finish()
  return people
}
export function landscape(parent: T.Group) {
  const trees = group(parent, 'groves')
  const batch = new Batch(trees)
  const rng = seeded(5741)
  const snow = matte(0xfdfdf9),
    ash = matte(0xe5e6dc)
  for (const { x, y, h, poplar } of treePositions) {
    batch.rod(branch, [x, y, 0], [x, y, h * 0.72], h * 0.026, true)
    if (poplar) {
      for (let i = 0; i < 6; i++) {
        const size = h * (0.135 - i * 0.011)
        batch.leaves(
          i % 2 === 0 ? foliage : ash,
          x + (rng() - 0.5) * size,
          y + (rng() - 0.5) * size,
          h * (0.39 + i * 0.094),
          size,
          size,
          size * 1.8,
          rng() * TAU,
        )
      }
    } else {
      const tone = rng() > 0.64 ? snow : foliage
      for (let i = 0; i < 8; i++) {
        const a = (TAU * i) / 8 + rng() * 0.5
        const [u, v] = polar(x, y, h * (i < 6 ? 0.19 : 0.07), a)
        const w = h * (0.15 + rng() * 0.081)
        const z = h * (i < 6 ? 0.57 + rng() * 0.15 : 0.81)
        batch.rod(branch, [x, y, h * 0.31], [u, v, z], h * 0.014, true)
        batch.leaves(tone, u, v, z, w * 0.83, w * 0.79, w * 0.84, a, true)
        for (let j = 0; j < 18; j++) {
          const [s, t] = polar(u, v, w * Math.sqrt(rng()), (TAU * j) / 18)
          batch.leaves(
            tone,
            s,
            t,
            z + w * (rng() - 0.45) * 1.28,
            w * 0.52,
            w * 0.51,
            w * 0.43,
            rng() * TAU,
            true,
          )
        }
      }
    }
  }
  batch.finish()
  return trees
}
