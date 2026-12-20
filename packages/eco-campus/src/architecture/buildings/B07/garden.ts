import { gardenBeds } from '../../footprints.js'
import { tagSpace, tagSubspace } from '../../../three/facility.js'
import * as T from 'three'
import { polar, TAU, type XYZ } from '../../../core/site.js'
import { group, mesh } from '../../../three/primitives.js'
import { kit } from '../../../expansion/architecture.js'

// In the Dome drawing -Y faces E07. Only the ends of displays 4 and 5
// facing +Y are set back for the opposing passage.
export const garden = {
  inner: 7.1,
  outer: 9.35,
  beds: 8,
  opening: 0.52,
  exitOpening: 0.48,
} as const
export function displayArc(i: number) {
  const step = (TAU - garden.opening) / garden.beds
  const from = -Math.PI / 2 + garden.opening / 2 + i * step
  const start = from + (i === 4 ? garden.exitOpening / 2 : 0)
  const end = from + step - (i === 3 ? garden.exitOpening / 2 : 0)
  return { start, end, mid: (start + end) / 2, span: end - start - 0.017 }
}

export type GardenGrowth = 'current' | 'mature' | 'maintained'
// Geometric allowance around each existing root, pending horticultural review.
export const matureFactors = { spread: 1.1, height: 1.04, trunk: 1.2 }
export const maintainedFactors = { spread: 1.03, height: 1, trunk: 1.2 }

export function botanicalRing(parent: T.Group, detail: boolean, study?: GardenGrowth) {
  const growth =
    study === 'mature'
      ? matureFactors
      : study === 'maintained'
        ? maintainedFactors
        : { spread: 1, height: 1, trunk: 1 }
  const node = group(parent, 'B07 / Botanical garden')
  tagSpace(node, 'ECO-SPC-000091')
  const batch = kit()
  const { inner, outer, beds } = garden
  const vertices: number[] = [],
    colors: number[] = []
  const palette = [0xc6d5bf, 0xe0e8d7, 0xa9c2b0, 0x91afa0, 0xb6cbb6].map((c) => new T.Color(c))
  // A folded blade has an arched centre vein, two sloping sides and a tapered tip.
  function leaf(
    at: XYZ,
    a: number,
    length: number,
    height: number,
    curl: number,
    width: number,
    tint: T.Color,
  ) {
    const [x, y, z] = at
    const point = (t: number, sign: number): XYZ => {
      const w = width * Math.sin(Math.PI * t)
      const p = polar(x, y, length * t * growth.spread, a)
      return [
        ...polar(...p, sign * w * growth.spread, a + Math.PI / 2),
        z + (height * t + curl * Math.sin(Math.PI * t) - Math.abs(sign) * w * 0.48) * growth.height,
      ]
    }
    for (let i = 0; i < 6; i++) {
      const u = i / 6,
        v = (i + 1) / 6
      for (const s of [-1, 1]) {
        const p = point(u, 0),
          q = point(u, s),
          r = point(v, s),
          t = point(v, 0)
        if (i > 0) vertices.push(...p, ...q, ...r)
        if (i < 5) vertices.push(...r, ...t, ...p)
      }
    }
    while (colors.length < vertices.length) colors.push(tint.r, tint.g, tint.b)
  }
  function rosette(x: number, y: number, z: number, k: number, seed: number, canopy = false) {
    const count = canopy ? 15 : 10
    for (let i = 0; i < count; i++) {
      const t = i / count,
        a = seed + i * 2.4
      leaf(
        [x, y, z],
        a,
        k * (1 - t * 0.68),
        k * (canopy ? t - 0.36 : 0.28 + t * 0.97),
        k * (canopy ? 0.45 : 0.27),
        k * (canopy ? 0.125 : 0.19),
        palette[(i + Math.floor(seed)) % palette.length],
      )
    }
  }
  for (let i = 0; i < beds; i++) {
    const bed = group(node, gardenBeds[i])
    tagSubspace(bed, gardenBeds[i])
    const { box, add, finish } = batch(bed)
    const { mid, span } = displayArc(i)
    const radius = (inner + outer) / 2
    for (let j = 0; j < 18; j++) {
      const a = mid + span * ((j + 0.5) / 18 - 0.5)
      const strip = (r: number, z: number, d: number, h: number, color: number) =>
        box(color, ...polar(0, 0, r, a), z, d, (r * span) / 18 + 0.009, h, a)
      strip(radius, 0.22, outer - inner, 0.44, 0xe3e4db)
      if (!detail) continue
      strip(radius, 0.445, outer - inner - 0.19, 0.026, 0x9fae9c)
      strip(inner + 0.04, 0.47, 0.14, 0.07, 0xfffefa)
      strip(outer - 0.04, 0.47, 0.14, 0.07, 0xfffefa)
      strip(inner - 0.025, 0.1, 0.022, 0.048, 0xafbdb5)
      if (j % 2 === 0) strip(inner - 0.024, 0.255, 0.045, 0.35, 0xfbfaf4)
    }
    if (!detail) {
      for (let j = -2; j <= 2; j++)
        add(
          'crown',
          0xbbcdb8,
          ...polar(0, 0, radius, mid + j * Math.min(0.126, span * 0.14)),
          0.7,
          0.81,
          0.74,
          0.63,
          mid,
        )
      finish()
      continue
    }
    for (const side of [-1, 1]) {
      const a = mid + side * (span / 2 - 0.005)
      box(0xf8f9f5, ...polar(0, 0, radius, a), 0.46, outer - inner, 0.11, 0.08, a)
    }
    for (let j = 0; j < 13; j++) {
      const a = mid + (span * (j - 6)) / 15
      rosette(
        ...polar(0, 0, j % 2 ? 8.46 : 7.68, a),
        0.46,
        0.47 + 0.28 * (0.5 + 0.5 * Math.sin(i * 27 + j * 13)),
        i * 13 + j,
      )
    }
    for (const side of [-1, 1]) {
      const [x, y] = polar(0, 0, 8.03, mid + side * Math.min(0.16, span * 0.2))
      const h = (1.15 + 0.76 * (0.5 + 0.5 * Math.cos(2.31 * i + side))) * growth.height
      add('trunk', 0xc7c5b6, x, y, 0.46 + h * 0.5, 0.24 * growth.trunk, 0.24 * growth.trunk, h)
      rosette(x, y, h + 0.46, 1.06, i * 8 + (side + 1), true)
    }
    finish()
    if (study) finishFronds(bed)
  }
  if (vertices.length) finishFronds(node)
  function finishFronds(parent: T.Group) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    mesh(
      parent,
      geometry,
      new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    ).name = 'B07 / Fronds'
    vertices.length = colors.length = 0
  }
  return node
}
