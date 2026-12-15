import * as T from 'three'
import { Surface, radial, v } from '../../../landscape/vegetation/botany.js'
import {
  Batch,
  clay,
  disc,
  group,
  matte,
  porcelain,
  ring,
  stone,
} from '../../../three/primitives.js'
import { seeded, site, TAU } from '../../../core/site.js'

const edge = site.tree.open_radius
// A meandering band of light gravel separates the outer planting from
// the exposed roots. Sample the same landform for stones and leaf bases.
const gravel = (a: number) => 5.56 + 0.88 * Math.sin(3 * a) + 0.43 * Math.cos(5 * a + 0.47)
function elevation(a: number, r: number) {
  const folds = 0.08 * Math.sin(7 * a + 1.27 * r) + 0.118 * Math.sin(4 * a - r * 0.47)
  const banks = Math.min(1, Math.abs(gravel(a) - r) * 1.46)
  return (
    0.016 +
    Math.max(0, (4 - r) * 0.092) +
    banks * Math.min(1, (edge - r) * 1.6) * Math.max(0.04, 0.165 + folds)
  )
}

export function atrium(parent: T.Group) {
  const island = group(parent, 'atrium')
  disc(island, stone, 0, 0, 0, edge - 0.04, 0.33, 144)
  ring(island, clay, 0, 0, 0.092, edge, 0.14, 0.17)
  const planting = group(island, 'greenery')
  const ground = new Surface()
  const bed = new T.Color(0xd3d0c6),
    sand = new T.Color(0xf6f5ee)
  const steps = 160
  const center = ground.vertex(v(0, 0, 0.42), bed)
  for (let i = 1; i <= 48; i++) {
    const r = ((edge - 0.1) * i) / 48
    const first = 1 + (i - 1) * steps
    for (let j = 0; j < steps; j++) {
      const a = (TAU * j) / steps
      ground.vertex(radial(a, r, elevation(a, r)), Math.abs(r - gravel(a)) < 0.46 ? sand : bed)
      if (i === 1) ground.triangle(center, first + j, first + ((j + 1) % steps))
    }
    if (i > 1) ground.stitch(first, first - steps, steps)
  }
  ground.add(island, 'Garden bed')
  const stones = new Batch(group(island, 'Gravel and outcrops'))
  const pebble = matte(0xc4c7c0)
  const random = seeded(20102)
  for (let i = 0; i < 960; i++) {
    const a = random() * TAU
    const r = gravel(a) + (random() - 0.5) * 0.87
    const p = radial(a, r, elevation(a, r))
    const size = 0.034 + random() ** 2 * 0.117
    stones.leaves(
      i % 3 ? porcelain : stone,
      p.x,
      p.y,
      p.z,
      size * 1.28,
      size * 0.84,
      size * 0.68,
      a + random(),
    )
  }
  const plants = new Surface()
  const sage = new T.Color(0xc2ccbb),
    ivory = new T.Color(0xf6f6ef),
    mist = new T.Color(0xe0e5d8)
  for (let i = 0; i < 24; i++) {
    const a = (TAU * (i + random() * 0.5)) / 24
    const r = Math.min(6.72, gravel(a) + (i % 2 ? 1 : -1) * (0.91 + random() * 0.56))
    const size = 0.34 + random() * 0.49
    for (let j = 0; j < 5; j++) {
      const t = a + (random() - 0.5) * 0.26
      const b = r + (random() - 0.5) * 0.68
      const p = radial(t, b, elevation(t, b))
      const s = size * (1 - j * 0.16)
      stones.leaves(
        j % 2 ? pebble : stone,
        p.x,
        p.y,
        p.z,
        s * 0.68,
        s,
        Math.min(s * 0.66, p.z + 0.29),
        a + 0.5,
      )
    }
  }
  stones.finish()
  for (let i = 0; i < 500; i++) {
    const a = random() * TAU,
      r = 2.65 + random() * 4.84
    if (Math.abs(r - gravel(a)) < 0.47 || Math.cos(7 * a + 1.26 * r) < -0.65) continue
    const p = radial(a, r, elevation(a, r) - 0.066)
    const grass = Math.sin(5 * a + 0.86 * r) > 0.22
    const size = Math.min(
      edge - r - 0.19,
      (0.46 + random() * 0.59) * (0.84 + 0.32 * Math.sin(6 * a - r)),
    )
    const tone = grass ? mist : random() > 0.34 ? sage : mist
    for (let j = 0; j < (grass ? 23 : 13); j++) {
      const turn = a + j * 2.4
      const length = size * (0.43 + 0.54 * random())
      const tip = p
        .clone()
        .add(
          radial(
            turn,
            length * (grass ? 0.39 : 0.84),
            size * (0.31 + random() * (grass ? 1.12 : 0.56)),
          ),
        )
      plants.leaf(p, tip, length * (grass ? 0.045 : 0.205), length * 0.29, j % 6 ? tone : ivory)
    }
  }
  plants.add(planting, 'Understory')
  const ferns = new Surface()
  for (let i = 0; i < 42; i++) {
    const a = (TAU * (i + random())) / 42
    const r = Math.min(6.4, gravel(a) + (i % 2 ? 0.82 : -1.29))
    const p = radial(a, r, elevation(a, r) - 0.07)
    for (let j = 0; j < 6; j++) {
      const turn = a + (TAU * j) / 6
      const span = 0.67 + random() * 0.68
      const tip = p.clone().add(radial(turn, span, 0.56 + 0.48 * random()))
      const bend = p
        .clone()
        .lerp(tip, 0.48)
        .add(v(0, 0, 0.42))
      const stem = ferns.limb([p, bend, tip], [0.017, 0.014, 0.003], sage, 4, 7)
      for (let k = 2; k < 10; k++) {
        const from = stem.getPoint(k / 10)
        const s = span * (0.28 - k * 0.019)
        for (const side of [-1, 1])
          ferns.leaf(
            from,
            from.clone().add(radial(turn + side * 0.88, s, s * 0.42)),
            s * 0.17,
            s * 0.14,
            mist,
          )
      }
    }
  }
  ferns.add(planting, 'Fern fronds')
  return { island, planting }
}
