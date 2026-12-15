import * as T from 'three'
import { group } from '../../three/primitives.js'
import { plates, seeded, site, TAU } from '../../core/site.js'
import { Surface, radial, v } from './botany.js'

const bark = new T.Color(0xd5d0c4)
const endGrain = new T.Color(0xeee7d8)
const { crown_base_z: base, crown_envelope_radius: reach, top } = site.tree
const axis = (z: number) => v(0.41 * Math.sin(0.37 * z), 0.31 * Math.sin(0.52 * z), z)
const stemRadius = (z: number) =>
  1.62 - 0.036 * z + 0.65 * Math.exp(-z * 0.66) - 0.065 * Math.max(z - 14, 0)
const forks = [10, 13, 9, 15, 11, 14, 12, 16].map((z, i) => ({
  z,
  a: (TAU * (i + 0.22)) / 8,
  spread: [5.1, 4.3, 5.4, 3.7, 5.2, 4.7, 4.9, 3.9][i],
}))
function bough(fork: (typeof forks)[number], z: number) {
  const t = (z - fork.z) / (base - fork.z)
  const bend = Math.sin(t * Math.PI)
  const turn = Math.sin(2 * fork.a + 4 * t) * bend
  const wave = 0.38 * Math.sin(3 * fork.a + 7 * t) * bend
  return axis(z)
    .multiplyScalar(1 - 0.72 * t)
    .setZ(z)
    .add(
      radial(
        fork.a - 0.38 * (1 - t) + 0.26 * turn,
        0.04 + (fork.spread + 0.38) * t ** 1.5 + 0.36 * bend + wave,
      ),
    )
}
function wood() {
  const bands = plates.map(() => new Surface())
  const cuts = plates.map(() => new Surface())
  const collars: T.Vector3[][] = []
  // Horizontal rings coincide at every floor even when the centreline leans.
  // End grain is only displayed on the upper cut of an isolated storey.
  function loft(
    start: number,
    center: (z: number) => T.Vector3,
    radius: (z: number) => number,
    n: number,
  ) {
    for (const [i, plate] of plates.entries()) {
      const low = Math.max(start, plate.z),
        high = plates[i + 1]?.z ?? base
      if (low >= high) continue
      const buf = bands[i]
      let prev = 0
      for (let z = low; z <= high; z += 0.125) {
        const p = center(z),
          r = radius(z)
        const ring = Array.from({ length: n }, (_, j) => {
          const a = (j / n) * TAU
          const phase = a - 0.075 * z + 0.042 * Math.sin(1.3 * z + a * 3)
          const flute =
            0.072 * Math.cos(phase * 8) +
            0.035 * Math.sin(phase * 15 + z * 0.22) +
            0.018 * Math.cos(phase * 27)
          return radial(a, r * (1 + flute)).add(p)
        })
        const first = buf.vertex(ring[0], bark)
        for (const point of ring.slice(1)) buf.vertex(point, bark)
        if (z > low) buf.stitch(prev, first, n)
        if (z === high) {
          cuts[i].disk(ring, p, endGrain)
          if (high === base) collars.push(ring)
        }
        prev = first
      }
    }
  }
  loft(0, axis, stemRadius, 96)
  for (const f of forks)
    loft(
      f.z,
      (z) => bough(f, z),
      (z) => 0.83 - (0.4 * (z - f.z)) / (base - f.z),
      40,
    )
  return { bands, cuts, collars }
}

function roots() {
  const root = new Surface()
  const random = seeded(366)
  for (let i = 0; i < 12; i++) {
    const a = (TAU * (i + random() * 0.45)) / 12
    const height = 2.8 + random() * 1.94
    const drift = random() * 0.53 - 0.265
    const r = 5.1 + 1.46 * random()
    const path = root.limb(
      [
        axis(height).add(radial(a + 0.27, 0.99)),
        radial(a + 0.14, 1.44, height * 0.57),
        radial(a, 2.07, 1.07 + 0.24 * Math.sin(i * 1.24)),
        radial(a + drift, 2.88, 0.52 + 0.22 * Math.cos(i * 3.6)),
        radial(a + drift + 0.08, 3.7, 0.35),
        radial(a + drift, r - 0.74, 0.15),
        radial(a + drift + 0.05, r, -0.11),
      ],
      [0.24, 0.45, 0.55, 0.37, 0.23, 0.12, 0.01],
      bark,
      18,
      32,
      1.44 + 0.19 * Math.sin(a * 5),
    )
    for (let j = 0; j < 5; j++) {
      const t = 0.46 + j * 0.092
      const from = path.getPoint(t)
      const turn = a + (j % 2 ? -1 : 1) * (0.34 + random() * 0.56)
      const tip = radial(turn, 0.9 + random() * 1.26, -0.17)
        .add(from)
        .setZ(-0.16)
      const mid = from
        .clone()
        .lerp(tip, 0.44)
        .add(radial(turn + 1.57, 0.23))
        .setZ(0.21)
      root.limb([from, mid, tip], [0.19 - 0.022 * j, 0.09, 0.008], bark, 9, 10)
      root.limb(
        [
          mid,
          mid.clone().lerp(tip, 0.52).setZ(0.12),
          mid
            .clone()
            .add(radial(turn - 0.73, 1))
            .setZ(-0.15),
        ],
        [0.073, 0.038, 0.005],
        bark,
      )
    }
  }
  return root
}

function crown(collars: T.Vector3[][]) {
  const wood = new Surface(),
    leaves = new Surface()
  const random = seeded(6931)
  const palette = [0xf9f9f1, 0xe8ebdf, 0xf0f1e9, 0xdce2d6, 0xeff0e3].map((c) => new T.Color(c))
  // Keep all leaf tips within the P01 crown envelope.
  function limit(p: T.Vector3) {
    const r = Math.hypot(p.x, p.y)
    if (r > reach - 0.28) {
      p.x *= (reach - 0.28) / r
      p.y *= (reach - 0.28) / r
    }
    p.z = T.MathUtils.clamp(p.z, base + 0.22, top)
    return p
  }
  function spray(from: T.Vector3, a: number) {
    const color = palette[Math.floor(random() * palette.length)]
    for (let i = 0; i < 10; i++) {
      const turn = a + i * 2.4
      const length = 0.46 + random() * 0.56
      const tip = limit(from.clone().add(radial(turn, length, (random() - 0.35) * 0.87)))
      leaves.leaf(from, tip, length * 0.23, Math.min(0.19, top - Math.max(from.z, tip.z)), color)
    }
  }
  function cluster(start: T.Vector3, a: number, z: number) {
    for (let j = 0; j < 6; j++) {
      const turn = a + (j * TAU) / 6 + random() * 0.45
      const target = limit(
        start
          .clone()
          .add(radial(turn, 1.16 + random() * 0.86))
          .setZ(z + random() * 1.24 - 0.51),
      )
      const mid = start
        .clone()
        .lerp(target, 0.46)
        .add(radial(turn + 0.96, 0.26, -0.08))
      const twig = wood.limb([start, mid, target], [0.056, 0.031, 0.009], bark, 5, 4)
      for (const t of [0.45, 0.73, 1]) spray(twig.getPoint(t), turn)
      const side = limit(mid.clone().add(radial(turn + 1.28, 0.8, 0.62)))
      wood.limb([mid, side], [0.028, 0.006], bark, 5, 1)
      spray(side, turn + 1.28)
    }
  }
  // Offset groups of forks form distinct low, middle and high leaf masses.
  const leaders = forks.map((f) => ({ p: bough(f, base), a: f.a, r: 0.43 }))
  leaders.push({ p: axis(base), a: 0, r: stemRadius(base) })
  for (const [i, { p, a, r }] of leaders.entries()) {
    const central = i === forks.length
    const head = p
      .clone()
      .add(radial(a + 0.1, central ? 0.62 : 1.44, central ? 6.4 : 2.24 + random()))
    const elbow = p
      .clone()
      .lerp(head, 0.49)
      .add(radial(a - 0.56, 0.27, 0.04))
    // Begin with the exact last ring of the floor loft, then turn the
    // section perpendicular to the limb as it opens out over the roof.
    const collar = collars[(i + 1) % collars.length]
    wood.limb([p, elbow, head], [r, r * 0.86, r * 0.62], bark, collar.length, 12, 1, collar)
    for (let j = 0; j < 4; j++) {
      const turn = central ? (j * TAU) / 4 : a + [-0.38, 0.29, 0.04, -0.07][j]
      const spread = central ? 3.7 : [10.6, 10.9, 8.8, 5.3][j] + random() * 0.88
      const z = central
        ? 34.12
        : [25.0, 27.6, 29.7, 31.1][j] + random() * 1.38 + 1.24 * Math.sin(4 * i + j * 1.71)
      const fork = radial(turn, spread, Math.max(base + 0.63, z - 2.12))
      const from = j < 2 ? elbow : head
      const bend = from
        .clone()
        .lerp(fork, 0.48)
        .add(radial(turn + 0.84, 0.48, 0.16 * Math.cos(i * 1.27 + j)))
      const main = wood.limb([from, bend, fork], [r * 0.62, 0.19, 0.11], bark, 11, 9)
      for (let k = 0; k < 4; k++) {
        const angle = turn + k * 1.57 - 0.29
        const end = limit(
          fork.clone().add(radial(angle, 1.1 + random() * 1.18, 0.63 + random() * 1.22)),
        )
        const foot = main.getPoint(0.62 + 0.125 * k)
        const middle = foot
          .clone()
          .lerp(end, 0.53)
          .add(radial(angle - 0.75, 0.41, -0.23))
        wood.limb([foot, middle, end], [0.128, 0.09, 0.045], bark, 7, 6)
        cluster(end, angle, z + random() * 0.96)
      }
    }
  }
  return { wood, leaves }
}

export function centralTree(parent: T.Group) {
  const tree = group(parent, 'T01', true)
  const slice = group(parent, 'trunk-section')
  const { bands, cuts, collars } = wood()
  const buttresses = roots().add(tree, 'Buttress roots')
  const sectionRoots = buttresses.clone()
  const caps = plates.map((plate, i) => {
    const part = bands[i].add(tree, 'Stem ' + plate.id)
    const section = group(slice, 'trunk-' + i)
    section.add(part.clone())
    if (!i) section.add(sectionRoots)
    return cuts[i].add(section, 'End grain')
  })
  const canopy = crown(collars)
  canopy.wood.add(tree, 'Crown branches')
  const leaves = canopy.leaves.add(tree, 'Foliage')
  return { tree, slice, caps, leaves, buttresses, sectionRoots }
}
