import { floorMesh } from '../../outlines.js'
import { requireSubspaceIdentity } from '../../../core/spaces.js'
import { tagFacility, tagSpace, tagSubspace } from '../../../three/facility.js'
import * as T from 'three'
import { polar, site, TAU, type XYZ } from '../../../core/site.js'
import { retainResources } from '../../../three/resources.js'
import { group, mesh } from '../../../three/primitives.js'
import { kit } from '../../../expansion/architecture.js'
import { botanicalRing, garden } from './garden.js'

const b = site.allocations.B07
const entry = Math.atan2(b.entry[1] - b.y, b.entry[0] - b.x)
const chalk = 0xfffef9,
  stone = 0xe4e6df,
  trim = 0xa8b6af
const half = Math.PI / 2
export const domePlan = {
  radius: b.radius,
  height: b.top_z - b.base_z,
  portal: 3,
  stage: 2.25,
  garden,
  seats: 12,
  hosts: 2,
  seatRadius: 4.1,
  seatPitch: 0.285,
  aisle: 1.8,
  pathInner: 5.16,
  pathOuter: 6.86,
  // In the local frame the entry lies due south.
  yaw: entry + half,
} as const

/** One register for the furniture, occupied plans and changeover inventory. */
export const domeSeats = Array.from({ length: domePlan.seats }, (_, i) => {
  const bank = domePlan.seats / 2
  const angle = ((i % bank) - (bank - 1) / 2) * domePlan.seatPitch + (i >= bank ? Math.PI : 0)
  return {
    id: (i < bank ? 'E' : 'W') + (1 + (i % bank)),
    angle,
    at: polar(0, 0, domePlan.seatRadius, angle),
  }
})

function auditorium(root: T.Group, detail: boolean) {
  const floor = group(root, 'B07 / Auditorium')
  tagSpace(floor, 'ECO-SPC-000090')
  const path = group(floor, 'B07 / Perimeter circulation')
  tagSubspace(path, 'ECO-SUB-000052')
  const { box: seam, finish: finishFloor } = kit()(path)
  const { stage, radius } = domePlan
  // Keep the auditorium's 96-sided perimeter and split the actual slab
  // at the two path joints. The seams alone have no usable walking surface.
  const { pathInner, pathOuter } = domePlan
  const ring = (r: number) => Array.from({ length: 96 }, (_, i) => polar(0, 0, r, (TAU * i) / 96))
  const inner = ring(pathInner),
    outer = ring(pathOuter)
  const disc = floorMesh(floor, [[ring(radius), outer], [inner]], stone, 0.24)
  const walk = floorMesh(path, [[outer, inner]], stone, 0.24)
  disc.castShadow = walk.castShadow = true
  tagSubspace(walk, 'ECO-SUB-000052')
  const platform = mesh(
    floor,
    new T.CylinderGeometry(stage, stage, 0.008, 96).rotateX(half),
    new T.MeshLambertMaterial({ color: 0xfffefa }),
  )
  platform.position.z = 0.004
  tagSubspace(platform, 'ECO-SUB-000049')
  for (const r of [stage, stage + 0.12, pathInner, pathOuter]) {
    const m = mesh(
      floor,
      new T.RingGeometry(r - 0.022, r + 0.022, 128),
      new T.MeshLambertMaterial({ color: r === stage ? 0x7c9891 : trim }),
      false,
    )
    if (r === pathInner || r === pathOuter) tagSubspace(m, 'ECO-SUB-000052')
    m.position.z = 0.012
  }
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48
    seam(0xc4cdc5, ...polar(0, 0, 6.02, a), 0.003, 1.65, 0.014, 0.006, a)
    if (i % 2 === 0) seam(chalk, ...polar(0, 0, 5.31, a), 0.009, 0.085, 0.23, 0.016, a)
  }
  finishFloor()
  return placeChairs(root, domeSeats, detail)
}

export function placeChairs(
  root: T.Group,
  chairs: typeof domeSeats,
  detail = true,
  register = true,
) {
  const seating = group(root, 'B07 / Seating')
  if (register) tagSpace(seating, 'ECO-SPC-000090')
  const seatIds = ['ECO-SUB-000050', 'ECO-SUB-000051'].map(
    (key) => requireSubspaceIdentity(key).identifier,
  )
  if (register) seating.userData.subspaceIdentifiers = seatIds
  const batch = kit()
  const { add, finish } = batch(seating)
  const banks = seatIds.map((id) => {
    const side = group(seating, requireSubspaceIdentity(id).name)
    if (register) tagSubspace(side, id)
    return batch(side)
  })
  for (const {
    id,
    at: [x, y],
    angle: a,
  } of chairs) {
    const { box } = banks[id.startsWith('E') ? 0 : 1]
    add('round', trim, x, y, 0.04, 0.58, 0.58, 0.08)
    add('round', trim, x, y, 0.24, 0.18, 0.18, 0.4)
    box(chalk, x, y, 0.45, 0.67, 0.76, 0.15, a)
    box(0xf8f5eb, ...polar(x, y, 0.31, a), 0.81, 0.14, 0.78, 0.82, a, 0, 0.17)
    if (!detail) continue
    box(0xd4dcd4, ...polar(x, y, 0.405, a), 0.81, 0.04, 0.62, 0.62, a, 0, 0.17)
    box(stone, ...polar(x, y, 0.014, a), 0.545, 0.56, 0.66, 0.064, a)
    for (const sign of [-1, 1]) {
      const arm = polar(x, y, sign * 0.386, a + half)
      box(stone, ...arm, 0.59, 0.37, 0.06, 0.31, a)
      box(chalk, ...arm, 0.765, 0.55, 0.084, 0.059, a)
    }
  }
  finish()
  for (const side of banks) side.finish()
  return seating
}

function enclosure(root: T.Group, wet: boolean) {
  const { radius: r, portal } = domePlan
  const canopy = group(root, 'B07 / Canopy')
  const front = group(canopy, 'B07 / Front shell')
  const rear = group(canopy, 'B07 / Rear shell')
  const frame = kit()
  const pane = new T.MeshPhongMaterial({
    color: 0xcce0dd,
    transparent: true,
    opacity: wet ? 0.3 : 0.15,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const n = 32,
    step = TAU / n,
    spring = Math.PI / 10
  const point = (a: number, t: number): XYZ => [
    ...polar(0, 0, (r - 0.085) * Math.cos(t), a),
    (r - 0.085) * Math.sin(t),
  ]
  for (const [node, first] of [
    [front, 0],
    [rear, 16],
  ] as const) {
    const { box, finish } = frame(node)
    const beam = (a: XYZ, b: XYZ, w: number, c = chalk) => {
      const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      box(
        c,
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        (a[2] + b[2]) / 2,
        Math.hypot(dx, dy, dz) + 0.025,
        w,
        w,
        Math.atan2(dy, dx),
        0,
        -Math.atan2(dz, Math.hypot(dx, dy)),
      )
    }
    for (let i: number = first; i < first + 16; i++) {
      const a = i * step - Math.PI,
        b = a + step
      for (let j = 0; j < 8; j++) {
        const t = j === 0 ? 0 : spring + ((j - 1) * (half - spring)) / 7,
          u = spring + (j * (half - spring)) / 7
        if (j === 0 && (i === 7 || i === 8)) {
          beam(point(a, u), point(b, u), 0.085)
          if (i === 7) beam(point(a, t), point(a, u), 0.085)
          continue
        }
        if (j === 0) beam(point(a, 0), point(b, 0), 0.15, trim)
        if (j < 7) beam(point(a, u), point(b, u), 0.056)
        beam(point(a, t), point(a, u), i % 4 === 0 ? 0.11 : 0.066)
      }
    }
    // Upper glass spans the whole half. Omit the two low panels at E07.
    function glass(a: number, arc: number, t: number, start: number) {
      const g = new T.SphereGeometry(r, Math.round(arc / step) * 3, 14, a, arc, start, t).rotateX(
        half,
      )
      const m = mesh(node, g, pane, false)
      m.userData.envelope = true
      m.name = 'B07 / Glazing'
    }
    const a = first * step
    glass(a, Math.PI, half - spring, 0)
    if (node === front) {
      glass(0, 7 * step, spring, half - spring)
      glass(9 * step, 7 * step, spring, half - spring)
    } else glass(a, Math.PI, spring, half - spring)
    finish()
  }
  const threshold = group(root, 'B07 / E07')
  const { box, finish } = frame(threshold)
  for (const sign of [-1, 1]) {
    box(chalk, sign * (portal / 2 + 0.1), -9.4, 1.48, 0.2, 0.77, 2.96)
    box(trim, sign * (portal / 2 + 0.1), -9.8, 1.43, 0.095, 0.026, 2.7)
    box(0xa7b6b0, sign * 1.48, -8.27, 0.007, 0.045, 2.9, 0.014)
  }
  box(chalk, 0, -9.4, 2.94, portal + 0.4, 0.8, 0.18)
  box(trim, 0, -9.79, 2.92, portal, 0.04, 0.07)
  finish()
  return { canopy, front, rear, pane }
}

/** EC-LOCAL, Z up. The garden remains part of the building with either shell state. */
export function assembleDome(detail = true, wet = false) {
  const root = new T.Group()
  root.name = 'B07'
  root.userData.pick = 'B07'
  tagFacility(root, 'B07')
  root.position.set(b.x, b.y, b.base_z)
  root.rotation.z = domePlan.yaw
  const seating = auditorium(root, detail)
  botanicalRing(root, detail)
  return { root, seating, ...enclosure(root, wet) }
}

export function secondaryDome(parent: T.Group) {
  const { root } = assembleDome()
  parent.add(root)
  return root
}

/** Standalone B07 for hosts that need to isolate the shell or switch its glazing. */
export function createPresentationDome() {
  const parts = assembleDome()
  return { ...parts, dispose: retainResources(parts.root) }
}
