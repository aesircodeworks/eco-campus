import * as T from 'three'
import { Surface, radial } from '../vegetation/botany.js'
import { beds, profile, strip } from '../gardens/beds.js'
import { entrances } from '../../interactions/doors/entrances.js'
import { edge, facadeRadius, rad } from '../../spatial/collision/layout.js'
import { Batch, group, matte, steel, stone } from '../../three/primitives.js'
import { plates, polar, type XYZ } from '../../core/site.js'

// Proposed falls in a separate drainage layer below the level wearing
// surface. Local Z is relative to the plate. The final node reserves a
// stormwater connection, without changing the slab or borrowing a soil stack.
export const channelRadius = (i: number, a: number) => edge(i, a) - 0.44
const startAngle = (i: number) => (i === 1 ? -94 : i === 2 ? -15 : -45)
const sweep = (i: number) => (i === 1 ? 192 : 360)
const sectors = (i: number) => (i === 1 ? 2 : 4)
const intercept = (i: number, a: number) => (i === 4 ? 10.85 : facadeRadius(i, a) + 0.17)
const fall = 0.005
const gutter = (i: number, a: number, z: number): XYZ => [...polar(0, 0, channelRadius(i, a), a), z]
export type WaterPath = {
  kind:
    | 'Paving inlet'
    | 'Collector'
    | 'Threshold'
    | 'Bed drain'
    | 'Outlet'
    | 'Drip feed'
    | 'Drip lateral'
  source: string
  target: string
  points: XYZ[]
}
export const lengthOf = (pts: XYZ[]) =>
  pts.slice(1).reduce((l, p, j) => l + Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]), 0)
export function networks(i: number) {
  const paths: WaterPath[] = []
  const local = beds.filter((b) => b.floor === i)
  const grates = entrances.filter((e) => e.floor === i)
  const prefix = plates[i].id
  const drains = Array.from({ length: sectors(i) }, (_, j) => {
    const angle = (startAngle(i) + ((j + 0.5) * sweep(i)) / sectors(i)) * rad
    return { angle, id: prefix + '-RW' + (j + 1), point: gutter(i, angle, -0.23) }
  })
  // Split each collector at all lateral connections. Shared XY and Z
  // coordinates make the flow arrows and the exported network agree.
  const inlets = [
    ...(i === 1
      ? [-41, -14, 31, 65]
      : i === 4
        ? [0, 43, 90, 136, 180, 225, 270, 318]
        : [15, 58, 102, 146, 195, 236, 277, 323]
    ).map((deg, j) => {
      const a = deg * rad
      const point: XYZ = [...polar(0, 0, intercept(i, a) + 0.57, a), -0.024]
      return { a, source: prefix + '-P' + (j + 1), point, kind: 'Paving inlet' as const }
    }),
    ...local.map((b) => {
      const { a, inner, outer } = profile(b, 0.5)
      return {
        a,
        source: b.id,
        point: [...polar(0, 0, (inner + outer) / 2, a), -0.024] as XYZ,
        kind: 'Bed drain' as const,
      }
    }),
    ...grates.map((d) => {
      const [x, y] = d.at(0, -0.28)
      return {
        a: Math.atan2(y, x),
        source: d.id,
        point: [x, y, -0.024] as XYZ,
        kind: 'Threshold' as const,
      }
    }),
  ]
  const span = (sweep(i) * rad) / sectors(i)
  const wrap = (angle: number) => {
    const first = startAngle(i) * rad
    return angle - first < 0
      ? angle + Math.PI * 2
      : angle >= first + Math.PI * 2
        ? angle - Math.PI * 2
        : angle
  }
  for (const inlet of inlets) {
    inlet.a = wrap(inlet.a)
    if (inlet.a > (startAngle(i) + sweep(i)) * rad)
      throw new Error('Unserved inlet ' + inlet.source)
  }
  for (const { angle, id, point } of drains) {
    for (const sign of [-1, 1]) {
      const stops = Array.from({ length: 49 }, (_, j) => (span * j) / 96)
      const joins = inlets.filter((p) => {
        const index = Math.min(
          drains.length - 1,
          Math.floor((p.a - startAngle(i) * rad) / span + 1e-10),
        )
        return drains[index].id === id && (p.a >= angle ? 1 : -1) === sign
      })
      for (const join of joins) stops.push(Math.min(span / 2, Math.abs(join.a - angle)))
      const points: XYZ[] = []
      for (const t of stops
        .sort((a, b) => a - b)
        .filter((v, j, all) => !j || v - all[j - 1] > 1e-8)) {
        const p = gutter(i, angle + t * sign, point[2])
        const prev = points.at(-1)
        if (prev) p[2] = prev[2] + Math.hypot(p[0] - prev[0], p[1] - prev[1]) * fall
        points.push(p)
        for (const join of joins.filter((j) => Math.abs(Math.abs(j.a - angle) - t) < 1e-8))
          paths.push({ kind: join.kind, source: join.source, target: id, points: [join.point, p] })
      }
      paths.push({
        kind: 'Collector',
        source: id + (sign > 0 ? ' B' : ' A'),
        target: id,
        points: points.reverse(),
      })
    }
    paths.push({
      kind: 'Outlet',
      source: id,
      target: 'Stormwater tie-in',
      points: [point, [point[0], point[1], -0.35]],
    })
  }
  // One separately fed drip main per deck, with a branch along every bed.
  const feed = prefix + '-IR'
  const main = (a: number): XYZ => [...polar(0, 0, edge(i, a) - 0.94, a), -0.012]
  const angles = Array.from({ length: 181 }, (_, j) => (startAngle(i) + (sweep(i) * j) / 180) * rad)
  for (const b of local) {
    const pts: XYZ[] = []
    for (let j = 0; j <= 28; j++) {
      const { a, inner, outer } = profile(b, 0.035 + (0.93 * j) / 28)
      pts.push([...polar(0, 0, (inner + outer) / 2, a), b.seat ? 0.538 : 0.408])
    }
    const angle = wrap(profile(b, 0.035).a)
    angles.push(angle)
    // Cross the walk below the paving and rise only inside the planter.
    const tap = main(angle)
    const riser: XYZ = [pts[0][0], pts[0][1], tap[2]]
    paths.push({ kind: 'Drip lateral', source: feed, target: b.id, points: [tap, riser, ...pts] })
  }
  paths.push({
    kind: 'Drip feed',
    source: 'Irrigation supply',
    target: feed,
    points: angles.sort((a, b) => a - b).map(main),
  })
  return { paths, drains, grates }
}

const pavers = [0xf5f3ec, 0xfdfcf8, 0xecece6, 0xf9f8f2].map((c) => new T.Color(c))
const joint = new T.Color(0xb6bdb7),
  slot = new T.Color(0x86928f)
const grille = matte(0x858e8a)
function paving(parent: T.Group, i: number) {
  const s = new Surface()
  const a0 = startAngle(i) * rad
  const n = i === 1 ? 72 : 144
  const da = (sweep(i) * rad) / n
  // Keep a gap around the existing shaft openings on the upper deck.
  for (let j = 0; j < n; j++) {
    const start = a0 + j * da
    for (let row = 0; row < 7; row++) {
      const span = (t: number, pad: number): [T.Vector3, T.Vector3] => {
        const a = start + da * t,
          r0 = intercept(i, a),
          r1 = channelRadius(i, a) - 0.076
        const r = (u: number) => r0 + ((r1 - r0) * (row + u)) / 7
        const z = pad ? 0.017 : 0.009
        return [radial(a, r(0) + pad, z), radial(a, r(1) - pad, z)]
      }
      const deg = (start + da / 2) / rad
      if (i === 4 && (row === 4 || row === 5) && Math.abs(Math.abs(deg - 180) - 18) < 5) continue
      strip(s, 3, (t) => span(t, 0), joint)
      strip(
        s,
        3,
        (t) => span(0.014 + t * 0.972, 0.012),
        row === 1 || row === 6 ? pavers[2] : pavers[(j + row) % 3 === 0 ? 3 : 0],
      )
    }
  }
  // Continuous slot with a fine metal edge on both sides.
  for (const [offset, width, color] of [
    [0, 0.061, slot],
    [-0.082, 0.018, joint],
    [0.082, 0.018, joint],
  ] as const)
    strip(
      s,
      n * 3,
      (t) => {
        const a = a0 + t * da * n
        const r = channelRadius(i, a) + offset
        return [radial(a, r - width, 0.02), radial(a, r + width, 0.02)]
      },
      color,
    )
  s.add(parent, 'Pavers and perimeter channel')
}

const ink = (color: number) =>
  new T.MeshBasicMaterial({
    color,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.94,
  })
const storm = ink(0x25769b),
  drip = ink(0x428464),
  white = ink(0xffffff)
function trace(batch: Batch, path: WaterPath, irrigation: boolean) {
  const m = irrigation ? drip : storm
  const r = path.kind === 'Collector' ? 0.072 : irrigation ? 0.041 : 0.052
  for (let j = 1; j < path.points.length; j++) {
    const a = path.points[j - 1],
      b = path.points[j]
    batch.rod(m, a, b, r)
    if (path.kind === 'Drip lateral' && j % 4 === 2) batch.ellipsoid(drip, ...b, 0.104, 0.104, 0.08)
  }
  if (!irrigation && path.kind !== 'Outlet') {
    const k = Math.floor(path.points.length / 2)
    const a = path.points[k - 1],
      b = path.points[k]
    const x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2,
      z = (a[2] + b[2]) / 2
    const turn = Math.atan2(a[1] - b[1], a[0] - b[0])
    const len = Math.min(0.38, lengthOf(path.points) * 0.38)
    for (const sign of [-1, 1])
      batch.rod(m, [x, y, z], [...polar(x, y, len, turn + sign * 0.62), z], 0.056)
  }
}
export function deckWater(level: T.Group, i: number) {
  const node = group(level, 'Landscape paving')
  paving(node, i)
  const drain = group(level, 'Drainage study'),
    irrigation = group(level, 'Irrigation study')
  const fixtures = new Batch(node),
    blue = new Batch(drain),
    green = new Batch(irrigation)
  const network = networks(i)
  for (const d of network.grates) {
    fixtures.box(grille, ...d.at(0, -0.28), 0.023, d.clear + 0.28, 0.142, 0.024, d.angle)
    for (let j = -12; j <= 12; j++)
      fixtures.box(stone, ...d.at((j * d.clear) / 24, -0.28), 0.038, 0.028, 0.13, 0.009, d.angle)
  }
  for (const d of network.drains) {
    const [x, y] = d.point
    fixtures.box(steel, x, y, 0.025, 0.38, 0.4, 0.022, d.angle)
    for (let j = -3; j <= 3; j++)
      fixtures.box(stone, ...polar(x, y, j * 0.048, d.angle), 0.04, 0.021, 0.34, 0.012, d.angle)
    blue.ellipsoid(storm, x, y, 0.03, 0.36, 0.36, 0.1)
    blue.ellipsoid(white, x, y, 0.03, 0.165, 0.165, 0.11)
  }
  for (const p of network.paths) {
    if (p.kind === 'Paving inlet') {
      const [x, y] = p.points[0],
        a = Math.atan2(y, x)
      fixtures.box(grille, x, y, 0.024, 0.23, 0.33, 0.012, a)
      for (let j = -3; j <= 3; j++)
        fixtures.box(
          stone,
          ...polar(x, y, 0.039 * j, a + Math.PI / 2),
          0.033,
          0.21,
          0.016,
          0.008,
          a,
        )
      blue.ellipsoid(storm, x, y, 0.04, 0.125, 0.125, 0.065)
    }
    const supply = p.kind.startsWith('Drip')
    trace(supply ? green : blue, p, supply)
    if (p.kind === 'Drip feed') green.ellipsoid(drip, ...p.points[0], 0.31, 0.31, 0.19)
  }
  fixtures.finish()
  blue.finish()
  green.finish()
  for (const g of [drain, irrigation])
    g.children.forEach((c) => {
      c.castShadow = c.receiveShadow = false
      c.renderOrder = (c as T.Mesh).material === white ? 22 : 21
    })
  drain.visible = irrigation.visible = false
  return { i, node, drain, irrigation, ...network }
}
