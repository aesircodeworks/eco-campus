import * as T from 'three'
import { plates, polar, TAU, type Point, type XYZ } from '../core/site.js'
import { rise, facadeRadius } from '../spatial/collision/layout.js'
import {
  Batch,
  group,
  matte,
  mesh,
  porcelain,
  stone,
  steel,
  clay,
  screen,
} from '../three/primitives.js'
import { eastBay, west, westLink, westBay } from './escape.js'
const rib = matte(0x9ba9a4),
  tile = matte(0xd8e4df)
const { near, far, north, south, axis, landing, risers, going } = west
function rail(b: Batch, a: XYZ, c: XYZ) {
  const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 1.1)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    b.post(
      steel,
      a[0] + (c[0] - a[0]) * t,
      a[1] + (c[1] - a[1]) * t,
      a[2] + (c[2] - a[2]) * t - 0.025,
      0.027,
      1.11,
    )
  }
  for (const h of [0.12, 0.52, 0.92, 1.08])
    b.rod(
      h > 1 ? porcelain : steel,
      [a[0], a[1], a[2] + h],
      [c[0], c[1], c[2] + h],
      h > 1 ? 0.044 : 0.026,
    )
}
// Leave a real break in the glass and both rim bands. End each piece on the bridge edges.
export function splitGuard(level: T.Group, i: number) {
  const p = plates[i],
    { y } = westLink(i),
    [cx, cy] = p.center
  const b = new Batch(group(level, 'Bridge edge guards'))
  const start = Math.PI - Math.asin((y - 0.9 - cy) / p.radius)
  const end = 3 * Math.PI - Math.asin((y + 0.9 - cy) / p.radius)
  const count = 192
  for (let j = 0; j < count; j++) {
    const a = start + ((j + 0.5) * (end - start)) / count
    for (const [mat, r, z, d, h] of [
      [screen, p.radius - 0.12, 0.59, 0.02, 0.9],
      [clay, p.radius - 0.09, 0.07, 0.18, 0.14],
      [porcelain, p.radius - 0.11, 1.035, 0.09, 0.08],
    ] as const)
      b.box(
        mat,
        ...polar(cx, cy, r, a),
        z,
        (r * (end - start)) / count + 0.01,
        d,
        h,
        a + Math.PI / 2,
      )
    if (j % 3 === 0) b.post(stone, ...polar(cx, cy, p.radius - 0.12, a), 0.12, 0.032, 0.93)
  }
  b.finish()
}
function station(parent: T.Group, at: Point, name: string) {
  const [x, y] = at,
    b = new Batch(group(parent, name))
  b.box(tile, x, y, 0.009, 1.2, 0.8, 0.018)
  for (const s of [-1, 1]) {
    b.box(rib, x + s * 0.58, y, 0.02, 0.033, 0.8, 0.02)
    b.box(rib, x, y + s * 0.38, 0.02, 1.2, 0.033, 0.02)
  }
  b.box(stone, x, y + 0.46, 0.71, 0.26, 0.11, 1.42)
  b.box(steel, x, y + 0.395, 1.1, 0.22, 0.03, 0.4)
  b.box(porcelain, x, y + 0.369, 1.2, 0.15, 0.03, 0.09)
  b.box(tile, x, y + 0.368, 1, 0.08, 0.04, 0.08)
  b.finish()
}
// Mitred deck edges keep the clear lane continuous through the bend.
function span(parent: T.Group, b: Batch, i: number) {
  const slab = group(parent, 'Bridge span')
  const deckBatch = new Batch(slab)
  const { line, rim, y } = westLink(i)
  const [, , bend, end] = line
  const angle = Math.atan2(end[1] - y, bend[0] - end[0])
  const m = 0.9 * Math.tan(angle / 2)
  const sides: Point[][] = []
  for (const sign of [-1, 1]) {
    const v = y + sign * 0.9
    const side: Point[] = [
      [rim(v) + 0.13, v],
      [bend[0] + sign * m, v],
      [end[0] + sign * m, axis + sign * 0.9],
      [-30.9, axis + sign * 0.9],
    ]
    sides.push(side)
    for (let j = 1; j < side.length; j++) {
      rail(deckBatch, [...side[j - 1], 0], [...side[j], 0])
      const [x, y] = side[j - 1],
        [u, v] = side[j]
      deckBatch.rod(stone, [x, y, -0.31], [u, v, -0.31], 0.115)
      if (j < 3) {
        deckBatch.rod(clay, [x, y, -0.73], [u, v, -0.73], 0.085)
        const n = 2 * Math.ceil(Math.hypot(u - x, v - y) / 1.6)
        const node = (k: number): XYZ => [
          x + ((u - x) * k) / n,
          y + ((v - y) * k) / n,
          k % 2 ? -0.73 : -0.31,
        ]
        for (let k = 1; k <= n; k++) deckBatch.rod(steel, node(k - 1), node(k), 0.041)
      }
    }
  }
  const shape = new T.Shape(
    [...sides[0], ...sides[1].slice().reverse()].map((p) => new T.Vector2(...p)),
  )
  const deck = mesh(
    slab,
    new T.ExtrudeGeometry(shape, { depth: 0.23, bevelEnabled: false }),
    porcelain,
  )
  deck.position.z = -0.24
  deckBatch.finish()
  // Two replacement openings above the west gallery, with clear jambs.
  if (i === 1 || i === 3) {
    const fac = (k: number) => {
      const angle = (k * TAU) / 96
      return polar(0, 0, facadeRadius(i, angle), angle)
    }
    const [u, v] = fac(45),
      [s, t] = fac(47),
      theta = Math.atan2(t - v, s - u)
    for (const [px, py] of [
      [u, v],
      [s, t],
    ])
      b.post(stone, px, py, 0, 0.07, 2.62)
    b.box(stone, (u + s) / 2, (v + t) / 2, 2.54, Math.hypot(t - v, s - u), 0.21, 0.16, theta)
  }
  // The waiting recess sits north of the through route on its own return.
  b.box(porcelain, -32.45, 10.55, -0.135, 3.3, 4.6, 0.26)
  rail(b, [-30.9, 11.3, 0], [-30.9, 12.75, 0])
  rail(b, [-30.9, 12.75, 0], [-34.1, 12.75, 0])
  rail(b, [-34.1, 12.75, 0], [-34.1, 11.48, 0])
  rail(b, [-34.1, 8.35, 0], [-30.9, 8.35, 0])
  rail(b, [-30.9, 8.35, 0], [-30.9, 9.5, 0])
  b.box(stone, -32.5, 12.79, 1.32, 3.24, 0.1, 2.64)
  station(parent, westBay, 'West assistance bay')
}

export function buildEscape(levels: T.Group[]) {
  for (const [i, level] of levels.entries()) {
    const root = group(level, 'West egress'),
      b = new Batch(root)
    b.box(porcelain, near + landing / 2, axis, -0.13, landing, 3.8, 0.26)
    if (i) {
      station(level, eastBay(i), 'East assistance bay')
      const bridge = group(root, 'West bridge')
      const bridgeBatch = new Batch(bridge)
      span(bridge, bridgeBatch, i)
      bridgeBatch.finish()
    } else {
      const [x, y] = west.discharge
      b.box(stone, (near + landing + x) / 2, (south + y) / 2, -0.07, x - near - landing, 2.35, 0.16)
      b.box(porcelain, x, y, -0.064, 3.9, 5, 0.15)
    }
    // Top landing screen and rails remain visible with the storey below cut away.
    rail(b, [near, axis + 1.83, 0], [near + landing, axis + 1.83, 0])
    rail(b, [near, axis - 1.83, 0], [near + landing, axis - 1.83, 0])
    if (!i || i === levels.length - 1) {
      const a = i ? south : north
      rail(b, [near, a - 0.89, 0], [near, a + 0.89, 0])
    }
    if (i === levels.length - 1) {
      b.finish()
      continue
    }
    for (const y of [8.42, 12.68]) b.box(stone, -31.14, y, rise / 2, 0.18, 0.18, rise)
    const tower = group(root, 'Return stair')
    const flight = new Batch(tower)
    flight.box(porcelain, far - landing / 2, axis, rise / 2 - 0.13, landing, 3.8, 0.26)
    for (const [run, y] of [south, north].entries()) {
      const sign = run ? 1 : -1,
        base = run ? far : near,
        z = (run * rise) / 2
      for (let k = 0; k < risers; k++) {
        const top = z + ((k + 1) * rise) / (2 * risers)
        // First riser is on the landing edge and the last meets the next slab.
        const depth = k === risers - 1 ? 0.032 : going
        const x = base + sign * (going * k + depth / 2)
        flight.box(clay, x, y, top - 0.115, depth, 1.72, 0.23)
        flight.box(rib, x - sign * (depth / 2 - 0.014), y, top + 0.002, 0.023, 1.6, 0.006)
      }
      for (const side of [-1, 1]) {
        const v = y + side * 0.82
        flight.rod(
          stone,
          [base, v, z - 0.12],
          [base + sign * (near - far), v, z + rise / 2 - 0.12],
          0.105,
        )
        rail(flight, [base, v, z], [base + sign * (near - far), v, z + rise / 2])
      }
    }
    for (const s of [-1, 1]) {
      const y = axis + s * 1.86
      rail(flight, [far - landing, y, rise / 2], [far, y, rise / 2])
      for (const x of [far - landing, far, near, near + landing])
        flight.box(stone, x, y, rise / 2, 0.14, 0.14, rise)
      for (let k = 0; k < 24; k++)
        flight.box(
          porcelain,
          far - landing + 0.14 + k * 0.33,
          y + s * 0.055,
          rise / 2,
          0.045,
          0.145,
          rise - 0.21,
          0.25,
        )
      flight.box(clay, (near + far) / 2, y, rise - 0.13, near - far + 2 * landing, 0.2, 0.26)
    }
    flight.box(clay, far - landing, axis, rise / 2, 0.15, 3.86, rise)
    flight.finish()
    b.finish()
  }
}
