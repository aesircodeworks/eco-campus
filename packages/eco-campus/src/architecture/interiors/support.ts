import { Slide } from '../../interactions/doors/entrances.js'
import { assertStep } from '../../core/validation.js'
import * as T from 'three'
import type { Kit } from './furnish.js'
import { plates, type Point } from '../../core/site.js'
import {
  Batch,
  group,
  mesh,
  matte,
  clay,
  stone,
  porcelain,
  steel,
  shadow,
  nameplate,
} from '../../three/primitives.js'

const taupe = matte(0xd9d5cb),
  chalk = matte(0xfcfcfa),
  graphite = matte(0x717e7b),
  porcelainBlue = matte(0xc7d7d6)
type Use = 'Restroom' | 'Storage' | 'Service'
export const supportOpening = 1.32
// Center height, width, depth and thickness. Shared by rendering and clearance.
export function supportOverhead(w: number, d: number) {
  return {
    lid: [3.2, w + 0.13, d + 0.13, 0.12],
    lamp: [3.12, 1.23, 0.33, 0.05],
  } as const
}
export function fitSupport(k: Kit, type: Use, w: number, d: number) {
  const a = w / 2,
    b = d / 2,
    door = 0,
    opening = supportOpening
  const z = k.zone
  z.support = type
  z.size = [w, d]
  z.doorway = k.at(door, -b)
  z.eye = k.at(0.035, -0.65)
  z.aim = k.at(-0.09, 1.12)
  const wall = (x: number, y: number, width: number, depth: number) => {
    k.obstacle(x, y, width, depth, 0, 'fixed')
    k.box(clay, x, y, 1.56, width, depth, 3.12, 0, k.fixed)
    k.box(stone, x, y, 0.06, width + 0.012, depth + 0.012, 0.12, 0, k.fixed)
    k.box(taupe, x, y, 3.135, width + 0.012, depth + 0.012, 0.04, 0, k.fixed)
  }
  wall(0, b, w + 0.12, 0.12)
  for (const s of [-1, 1]) wall(s * a, 0, 0.12, d)
  const l = door - opening / 2,
    r = door + opening / 2
  wall((l - a) / 2, -b, a + l, 0.12)
  wall((a + r) / 2, -b, a - r, 0.12)
  k.box(clay, door, -b, 2.755, opening, 0.12, 0.73, 0, k.fixed)
  // Two tracks per side keep the retracted panels inside even the shortest return.
  const slide = new Slide()
  slide.progress = 1
  slide.requested = true
  const panels: T.Group[] = []
  const root = group(k.frame, 'Room door')
  root.position.set(...z.doorway, 0)
  root.rotation.z = k.angle
  for (const side of [-1, 1]) {
    k.box(steel, side * (opening / 2 + 0.014), -b, 1.19, 0.027, 0.12, 2.38, 0, k.fixed)
    for (const track of [0, 1]) {
      const leaf = group(root, 'Room leaf')
      const b = new Batch(leaf)
      const y = track ? 0.088 : 0.15
      b.box(shadow, 0, y, 1.17, opening / 4, 0.038, 2.34)
      b.box(stone, 0, y, 0.078, opening / 4, 0.041, 0.15)
      if (!track) {
        for (const face of [-1, 1])
          b.box(steel, -side * 0.106, y + face * 0.029, 1.05, 0.024, 0.02, 0.34)
      }
      b.finish()
      panels.push(leaf)
    }
  }
  function position() {
    panels.forEach(
      (panel, i) => (panel.position.x = (i < 2 ? -1 : 1) * slide.offset(opening / 2, i % 2, 2)),
    )
  }
  position()
  const [dx, dy] = z.doorway
  const c = Math.cos(k.angle),
    s = Math.sin(k.angle)
  function local(x: number, y: number) {
    return { u: (x - dx) * c + (y - dy) * s, v: (y - dy) * c - (x - dx) * s - 0.12 }
  }
  function nearby(at: { x: number; y: number; z: number }, range = 1.45) {
    if (Math.abs(at.z - z.z) > 0.4) return false
    const { u, v } = local(at.x, at.y)
    return Math.abs(u) < opening / 2 + 0.22 && Math.abs(v) < range
  }
  k.layout.moving.push((x, y, height) => {
    if (slide.progress === 1 || Math.abs(height - z.z) > 0.4) return false
    const { u, v } = local(x, y)
    return (
      Math.abs(v) < 0.29 &&
      Math.abs(u) < opening / 2 &&
      Math.abs(u) + 0.217 > (opening / 2) * slide.fraction
    )
  })
  function tick(dt: number, feet?: { x: number; y: number; z: number }) {
    assertStep(dt)
    if (feet && nearby(feet, 0.32)) slide.requested = true
    if (!slide.advance(dt)) return false
    position()
    return true
  }
  k.box(steel, door, -b, 2.37, opening + 0.06, 0.18, 0.052, 0, k.fixed)
  const tag: Point = [0, -b - 0.073]
  k.box(stone, ...tag, 2.67, 1.62, 0.024, 0.31, 0, k.fixed)
  nameplate(k.frame, z.title, plates[z.floor].id, [...k.at(0, -b - 0.088), 2.67], k.angle, 1.58)
  k.box(taupe, 0, 0, 0.01, w - 0.12, d - 0.12, 0.02, 0, k.fixed)
  for (let j = -2; j <= 2; j++) {
    k.box(stone, 0, j * 0.56, 0.021, w - 0.12, 0.012, 0.002, 0, k.fixed)
    k.box(stone, j * 0.56, 0, 0.021, 0.012, d - 0.12, 0.002, 0, k.fixed)
  }
  const lid = new Batch(group(k.frame, 'overhead'))
  const overhead = supportOverhead(w, d)
  k.box(porcelain, 0, 0, ...overhead.lid, 0, lid)
  k.box(new T.MeshBasicMaterial({ color: 0xfffbf2 }), 0, 0, ...overhead.lamp, 0, lid)
  lid.finish()
  if (type === 'Restroom') washroom(k, a, b)
  else if (type === 'Storage') store(k, a)
  else utility(k, a, b)
  k.finish()
  return { slide, zone: z, nearby, tick, panels, position }
}
const seatGeometry = new T.TorusGeometry(1, 0.17, 12, 52)
function washroom(k: Kit, a: number, b: number) {
  // Fixtures stay in place when loose furniture is switched off.
  const f = k.fixed
  const x = -0.65,
    y = b - 0.6
  k.obstacle(x, b - 0.505, 0.52, 0.86, 0, 'fixed')
  k.box(porcelain, x, b - 0.2, 0.535, 0.485, 0.254, 1.02, 0, f)
  k.box(stone, x, b - 0.2, 1.057, 0.47, 0.256, 0.035, 0, f)
  k.pole(steel, x, b - 0.2, 1.076, 0.037, 0.012, f)
  f.ellipsoid(chalk, ...k.at(x, y), 0.254, 0.188, 0.28, 0.258, k.angle)
  f.ellipsoid(porcelain, ...k.at(x, y), 0.405, 0.235, 0.343, 0.109, k.angle)
  f.ellipsoid(porcelainBlue, ...k.at(x, y), 0.48, 0.158, 0.258, 0.052, k.angle)
  const seat = mesh(f.parent, seatGeometry, chalk)
  seat.position.set(...k.at(x, y), 0.513)
  seat.scale.set(0.194, 0.292, 0.19)
  seat.rotation.z = k.angle
  k.box(steel, -a + 0.15, y, 0.83, 0.04, 0.88, 0.043, 0, f)
  for (const side of [-1, 1])
    k.box(steel, -a + 0.105, y + side * 0.41, 0.83, 0.1, 0.047, 0.047, 0, f)
  const u = 0.61,
    v = b - 0.354
  k.obstacle(u, v, 1.03, 0.57, 0, 'fixed')
  k.box(stone, u, v, 0.525, 0.94, 0.46, 0.41, 0, f)
  for (const s of [-1, 1]) k.box(chalk, u + s * 0.42, v, 0.81, 0.19, 0.57, 0.12, 0, f)
  k.box(chalk, u, v - 0.2475, 0.81, 0.65, 0.075, 0.12, 0, f)
  k.box(chalk, u, v + 0.2025, 0.81, 0.65, 0.165, 0.12, 0, f)
  k.box(porcelain, u, v - 0.045, 0.746, 0.66, 0.34, 0.027, 0, f)
  k.pole(steel, u, v + 0.178, 0.87, 0.027, 0.218, f)
  k.box(steel, u, v + 0.112, 1.075, 0.054, 0.18, 0.045, 0, f)
  k.pole(steel, u, v - 0.035, 0.76, 0.032, 0.009, f)
  k.box(steel, u, b - 0.091, 1.638, 0.98, 0.051, 0.96, 0, f)
  k.box(porcelainBlue, u, b - 0.12, 1.638, 0.93, 0.017, 0.91, 0, f)
  k.box(porcelain, u, b - 0.14, 2.18, 0.93, 0.082, 0.052, 0, f)
  k.box(stone, a - 0.116, 0.12, 1.21, 0.108, 0.34, 0.32, 0, f)
  k.box(chalk, a - 0.16, 0.12, 1.06, 0.05, 0.186, 0.18, 0, f)
  k.box(steel, -a + 0.085, -0.49, 1.25, 0.06, 0.56, 0.05, 0, f)
  k.box(porcelain, -a + 0.112, -0.49, 0.99, 0.032, 0.42, 0.52, 0, f)
}
function store(k: Kit, a: number) {
  // Shallower stock bins retain all six tiers in the two narrow stores.
  const scale = k.layout.safetyStudy && k.i >= 2 ? 0.79 : 1
  for (const s of [-1, 1]) {
    const x = s * (a - (0.0745 + 0.2625 * scale))
    k.obstacle(x, 0, 0.525 * scale, 2.42)
    for (const j of [-1, 0, 1])
      for (const r of [-1, 1])
        k.box(steel, x + r * 0.235 * scale, j * 1.17, 1.14, 0.041 * scale, 0.046, 2.28)
    for (let j = 0; j <= 5; j++) {
      const shelf = 0.15 + j * 0.41
      k.box(stone, x, 0, shelf, 0.519 * scale, 2.4, 0.052)
      if (j === 5) break
      for (let n = 0; n < 4; n++) {
        if ((j + n + k.i + s) % 6 === 0) continue
        const y = (n - 1.5) * 0.576,
          h = 0.225 + 0.08 * k.random()
        k.box((j + n) % 2 ? taupe : clay, x, y, shelf + 0.026 + h / 2, 0.452 * scale, 0.513, h)
        k.box(chalk, x, y, shelf + 0.041 + h, 0.472 * scale, 0.528, 0.03)
        k.box(steel, x - s * 0.229 * scale, y, shelf + 0.026 + h / 2, 0.016, 0.155, 0.053)
        k.box(chalk, x - s * 0.24 * scale, y, shelf + 0.026 + h / 2, 0.01, 0.125, 0.032)
      }
    }
  }
}
function utility(k: Kit, a: number, b: number) {
  const f = k.fixed
  const y = b - 0.42
  if (k.i === 1) {
    k.obstacle(-0.57, y, 0.94, 0.67, 0, 'fixed')
    k.box(stone, -0.57, y, 0.308, 0.94, 0.67, 0.55, 0, f)
    k.box(porcelain, -0.57, y, 0.603, 0.97, 0.69, 0.08, 0, f)
    k.box(shadow, -0.57, y, 0.65, 0.8, 0.54, 0.028, 0, f)
    k.pole(steel, -0.57, y + 0.23, 0.63, 0.025, 0.52, f)
    k.box(steel, -0.57, y + 0.105, 1.14, 0.05, 0.26, 0.052, 0, f)
    for (let i = 0; i < 3; i++) {
      k.pole(steel, -a + 0.17, -0.61 + i * 0.41, 0.12, 0.024, 1.81)
      k.box(stone, -a + 0.17, -0.61 + i * 0.41, 0.09, 0.17, 0.34, 0.12)
    }
    k.obstacle(-a + 0.17, -0.2, 0.17, 1.16)
  } else {
    k.obstacle(-0.62, y, 0.93, 0.65, 0, 'fixed')
    k.box(shadow, -0.62, y, 1.19, 0.93, 0.65, 2.36, 0, f)
    for (let j = 0; j < 4; j++) {
      k.box(stone, -0.62, y - 0.34, 0.36 + j * 0.56, 0.884, 0.044, 0.514, 0, f)
      k.box(graphite, -0.33, y - 0.37, 0.36 + j * 0.56, 0.14, 0.04, 0.058, 0, f)
      for (let q = 0; q < 5; q++)
        k.box(steel, -0.8, y - 0.368, 0.29 + j * 0.56 + q * 0.046, 0.292, 0.018, 0.018, 0, f)
    }
    for (let n = 0; n < 3; n++) k.pole(steel, -0.92 + n * 0.26, y, 2.37, 0.056, 0.76, f)
  }
  k.obstacle(0.65, y, 0.86, 0.67, 0, 'fixed')
  k.box(taupe, 0.65, y, 1.18, 0.86, 0.67, 2.32, 0, f)
  k.box(porcelain, 0.65, y - 0.358, 1.18, 0.79, 0.05, 2.24, 0, f)
  k.box(steel, 0.353, y - 0.412, 1.16, 0.033, 0.06, 0.31, 0, f)
  for (let n = 0; n < 9; n++)
    k.box(steel, 0.65, y - 0.391, 0.29 + n * 0.041, 0.52, 0.03, 0.014, 0, f)
  k.box(shadow, a - 0.11, 0, 1.43, 0.1, 0.47, 0.66, 0, f)
  k.box(graphite, a - 0.165, 0, 1.52, 0.03, 0.314, 0.19, 0, f)
}
