import { tagSpace } from '../../three/facility.js'
import { outdoorBay } from '../../landscape/gardens/beds.js'
import * as T from 'three'
import { fitSupport } from './support.js'
import {
  group,
  nameplate,
  matte,
  porcelain,
  clay,
  stone,
  shadow,
  glazing,
  steel,
  foliage,
  branch,
  bench,
  Batch,
} from '../../three/primitives.js'
import { plates, TAU, polar, seeded, type Point, type XYZ } from '../../core/site.js'
import { rad, type Layout, type Zone } from '../../spatial/collision/layout.js'

const paper = matte(0xf6f5ef),
  linen = matte(0xd9dcd6),
  fabric = matte(0xc9d1ca),
  dark = matte(0x7d8986)
const deskTop = matte(0xe9e4d9),
  ceramic = matte(0xffffff),
  sage = matte(0xc4cec0)
const glass = new T.MeshPhongMaterial({
  color: 0xc4dcdb,
  transparent: true,
  opacity: 0.28,
  shininess: 48,
  depthWrite: false,
})
const leaves = matte(0xdde3d6)
const half = Math.PI / 2

// Local x follows the tangent, and local y grows away from the central opening.
// Each object and its walk obstruction share the very same transform.
export class Kit {
  b: Batch
  green: Batch
  fixed: Batch
  people: Batch
  frame: T.Group
  zone: Zone
  angle: number
  random: () => number
  constructor(
    parent: T.Group,
    public layout: Layout,
    public i: number,
    title: string,
    detail: string,
    a: number,
    r: number,
    radius: number,
  ) {
    const id = 'zone-' + layout.zones.length
    const angle = a * rad
    this.angle = angle - half
    const [x, y] = polar(0, 0, r, angle)
    const eye = polar(
      0,
      0,
      Math.cos(angle) > 0.81 ? 11.35 : Math.cos(angle) < -0.94 ? 9.62 : 9.85,
      angle,
    )
    if (a === 180 && i >= 2) {
      eye[0] = i === 4 ? -13.44 : -13.83
      eye[1] = i === 4 ? 3.12 : 1.37
    }
    this.frame = group(parent, id, true)
    const space = tagSpace(this.frame, id)
    if (
      space.levelIdentifier !== parent.userData.levelIdentifier &&
      parent.userData.levelIdentifier
    )
      throw Error('Wrong Level for ' + id)
    this.zone = {
      id,
      spaceIdentifier: space.identifier,
      spaceName: space.name,
      referenceCode: space.referenceCode,
      floor: i,
      title,
      detail,
      x,
      y,
      z: plates[i].z,
      angle,
      eye,
      radius,
    }
    layout.zones.push(this.zone)
    this.b = new Batch(group(this.frame, 'furniture'))
    this.green = new Batch(group(this.frame, 'greenery'))
    this.fixed = new Batch(group(this.frame, 'partitions'))
    this.people = new Batch(group(this.frame, 'figures'))
    this.random = seeded(i * 10242 + Math.round(a * 50))
  }
  at(x: number, y: number): Point {
    return [
      this.zone.x + x * Math.cos(this.angle) - y * Math.sin(this.angle),
      this.zone.y + x * Math.sin(this.angle) + y * Math.cos(this.angle),
    ]
  }
  box(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    turn = 0,
    b = this.b,
  ) {
    b.box(mat, ...this.at(x, y), z, w, d, h, this.angle + turn)
  }
  pole(mat: T.Material, x: number, y: number, z: number, r: number, h: number, b = this.b) {
    b.post(mat, ...this.at(x, y), z, r, h)
  }
  obstacle(
    x: number,
    y: number,
    w: number,
    d: number,
    a = 0,
    kind: 'fixed' | 'furniture' | 'greenery' = 'furniture',
  ) {
    this.layout.add(this.i, ...this.at(x, y), w, d, this.angle + a, kind, this.zone.title)
  }
  finish() {
    for (const b of [this.b, this.fixed, this.green, this.people]) b.finish()
  }
  chair(x: number, y: number, a: number, office = false) {
    const orient = (u: number, v: number): Point => [
      x + u * Math.cos(a) - v * Math.sin(a),
      y + u * Math.sin(a) + v * Math.cos(a),
    ]
    const seat = office ? shadow : clay
    this.obstacle(x, y, office ? 0.58 : 0.53, 0.56, a)
    if (office) {
      this.pole(steel, x, y, 0, 0.055, 0.47)
      for (let j = 0; j < 3; j++)
        this.box(steel, x, y, 0.07, 0.58, 0.037, 0.052, a + (Math.PI * j) / 3)
    } else
      for (const u of [-0.19, 0.19])
        for (const v of [-0.18, 0.18]) this.pole(steel, ...orient(u, v), 0, 0.023, 0.43)
    this.box(seat, x, y, 0.46, 0.51, 0.5, 0.1, a)
    this.box(seat, ...orient(0, -0.235), 0.69, 0.495, 0.058, 0.49, a)
    for (const side of [-1, 1])
      this.box(seat, ...orient(side * 0.228, -0.16), 0.73, 0.052, 0.19, 0.32, a)
  }
  round(x: number, y: number, n = 4, tableR = 0.69) {
    this.pole(steel, x, y, 0, 0.31, 0.045)
    this.pole(stone, x, y, 0, 0.071, 0.72)
    this.pole(paper, x, y, 0.72, tableR, 0.07)
    this.pole(fabric, x, y, 0.79, 0.099, 0.18)
    this.b.leaves(sage, ...this.at(x, y), 1.05, 0.15, 0.13, 0.18, 0)
    this.obstacle(x, y, tableR * 2, tableR * 2)
    for (let j = 0; j < n; j++) {
      const a = (TAU * j) / n
      this.chair(...polar(x, y, tableR + 0.32, a), a + half)
      this.pole(white, ...polar(x, y, tableR * 0.69, a), 0.79, 0.074, 0.086)
    }
  }
  desk(x: number, y: number, count: number, two = false, drafting = false) {
    const width = count * 1.39,
      depth = two ? 1.5 : 0.81
    this.box(deskTop, x, y, 0.748, width, depth, 0.095)
    this.obstacle(x, y, width, depth)
    for (const end of [-1, 1]) {
      this.box(clay, x + end * (width / 2 - 0.12), y, 0.35, 0.13, depth - 0.08, 0.7)
      this.box(steel, x + end * (width / 2 - 0.12), y, 0.055, 0.18, depth, 0.11)
    }
    if (two) this.box(linen, x, y, 0.96, width - 0.09, 0.036, 0.33)
    for (const sign of two ? [-1, 1] : [-1]) {
      for (let j = 0; j < count; j++) {
        const u = x + 1.39 * (j - (count - 1) / 2)
        const v = y + sign * (depth / 2 - 0.45)
        this.chair(u, y + sign * (depth / 2 + 0.34), sign === -1 ? 0 : Math.PI, true)
        if (drafting) {
          this.box(white, u, v, 0.817, 1.01, 0.61, 0.033, 0.06)
          this.box(stone, u, v, 0.85, 0.73, 0.48, 0.05)
          for (let k = 0; k < 6; k++)
            this.box(white, u - 0.26 + 0.11 * k, v, 0.92, 0.064, 0.3, 0.18)
        } else {
          this.box(steel, u, v, 0.93, 0.069, 0.069, 0.25)
          this.box(stone, u, v, 1.19, 0.76, 0.06, 0.452)
          this.box(dark, u, v + sign * 0.032, 1.19, 0.714, 0.015, 0.4)
          this.box(clay, u, v + sign * 0.3, 0.813, 0.48, 0.164, 0.028)
          this.pole(white, u + 0.49, v + sign * 0.28, 0.8, 0.055, 0.11)
        }
      }
    }
  }
  sofa(x: number, y: number, a: number, w = 2.45) {
    const c = Math.cos(a),
      s = Math.sin(a)
    this.obstacle(x, y, w, 0.93, a)
    this.box(shadow, x, y, 0.16, w - 0.18, 0.79, 0.22, a)
    this.box(fabric, x, y, 0.315, w, 0.92, 0.29, a)
    for (const sign of [-1, 1]) {
      this.box(
        linen,
        x + c * sign * w * 0.21,
        y + s * sign * w * 0.21,
        0.47,
        w * 0.419,
        0.78,
        0.14,
        a,
      )
      this.box(
        linen,
        x + c * sign * (w / 2 - 0.09),
        y + s * sign * (w / 2 - 0.09),
        0.48,
        0.18,
        0.86,
        0.58,
        a,
      )
    }
    this.box(fabric, x + s * 0.4, y - c * 0.4, 0.61, w, 0.185, 0.61, a)
    for (let j = -1; j < 2; j++)
      this.box(
        linen,
        x + c * j * w * 0.25 + s * 0.299,
        y + s * j * w * 0.25 - c * 0.299,
        0.718,
        w * 0.247,
        0.14,
        0.374,
        a,
      )
  }
  lounge(x: number, y: number, small = false) {
    const w = small ? 3.8 : 5.35
    this.box(linen, x, y, 0.016, w, 3.44, 0.031)
    this.sofa(x - w * 0.38, y, -half, small ? 1.84 : 2.54)
    this.sofa(x + w * 0.38, y, half, small ? 1.84 : 2.54)
    this.pole(stone, x, y, 0.03, 0.26, 0.36)
    this.pole(porcelain, x, y, 0.39, 0.65, 0.069)
    this.obstacle(x, y, 1.15, 1.15)
    this.box(bench, x - 0.14, y, 0.48, 0.37, 0.23, 0.055, 0.3)
    this.pole(white, x + 0.23, y, 0.46, 0.09, 0.14)
  }
  plant(x: number, y: number, h = 1.8) {
    const size = Math.min(0.45, h * 0.21)
    this.obstacle(x, y, size * 1.8, size * 1.8, 0, 'greenery')
    this.pole(stone, x, y, 0, size, 0.45, this.green)
    this.pole(white, x, y, 0.39, size + 0.03, 0.075, this.green)
    this.pole(sage, x, y, 0.463, size * 0.88, 0.016, this.green)
    for (let j = 0; j < 12; j++) {
      const a = (j * TAU) / 12,
        dist = h * (0.08 + this.random() * 0.23)
      const [u, v] = polar(x, y, dist, a)
      const z = 0.45 + (h - 0.45) * (0.31 + this.random() * 0.53)
      this.green.rod(branch, [...this.at(x, y), 0.46], [...this.at(u, v), z], 0.022, true)
      this.green.leaves(
        j % 2 ? foliage : sage,
        ...this.at(u, v),
        z,
        h * 0.135,
        h * 0.088,
        h * 0.19,
        this.angle + a,
      )
    }
  }
  person(x: number, y: number, a = 0) {
    const p = (u: number, v: number, h: number): XYZ => [
      ...this.at(x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)),
      h,
    ]
    this.people.ellipsoid(steel, ...p(0, 0, 1.625), 0.11, 0.112, 0.14)
    this.people.rod(
      this.random() > 0.5 ? paper : shadow,
      p(0, 0, 1.421),
      p(0, 0, 0.782),
      0.185,
      true,
    )
    for (const s of [-1, 1]) {
      this.people.rod(steel, p(s * 0.08, 0, 0.86), p(s * 0.101, s * 0.14, 0.021), 0.083, true)
      this.people.rod(shadow, p(0.17 * s, 0, 1.38), p(0.226 * s, -s * 0.14, 0.88), 0.074, true)
    }
  }
  shelves(x: number, y: number, width: number, high = true) {
    const n = high ? 6 : 3,
      h = 0.35 * n
    this.obstacle(x, y, width, 0.39)
    for (let j = 0; j <= n; j++) this.box(clay, x, y, j * 0.35 + 0.046, width, 0.39, 0.061)
    for (let j = 0; j <= 4; j++)
      this.box(stone, x + (j - 2) * width * 0.25, y, h * 0.5, 0.045, 0.4, h)
    for (let row = 0; row < n; row++)
      for (let k = 0; k < 4; k++) {
        const left = x - width / 2 + (k * width) / 4 + 0.07
        const books = Math.floor(((width / 4 - 0.12) * (0.35 + 0.6 * this.random())) / 0.075)
        for (let l = 0; l < books; l++) {
          const height = 0.17 + this.random() * 0.109
          this.box(
            [bench, linen, white, glazing][Math.floor(this.random() * 4)],
            left + 0.075 * l,
            y - 0.03,
            0.078 + 0.35 * row + height / 2,
            0.064,
            0.241,
            height,
          )
        }
      }
  }
  partition(x: number, y: number, w: number, a: number, opaque = false) {
    const mat = opaque ? clay : glass
    this.obstacle(x, y, w, 0.11, a, 'fixed')
    const h = 3.14
    this.box(mat, x, y, h / 2, w, opaque ? 0.135 : 0.035, h, a, this.fixed)
    for (const z of [0.055, h]) this.box(stone, x, y, z, w + 0.04, 0.11, 0.11, a, this.fixed)
    const n = Math.ceil(w / 1.4)
    for (let j = 0; j <= n; j++) {
      const [u, v] = polar(x, y, w * (j / n - 0.5), a)
      this.box(steel, u, v, h / 2, 0.052, 0.054, h, a, this.fixed)
    }
  }
  room(
    w: number,
    d: number,
    shift = 0,
    rear = 0,
    use: 'reading' | 'conference' | 'office' | 'presentation' = 'conference',
  ) {
    const presentation = use === 'presentation'
    this.zone.size = [w, d - shift + rear]
    this.zone.depthOffset = (shift + rear) / 2
    if (shift)
      this.zone.detail +=
        ' The front moved another ' +
        Math.round(100 * (shift - 0.3)) +
        ' cm toward the perimeter in P03.2.'
    // Half the spacing between the 52 mm posts. Conference seating
    // needs a turning circle in the open threshold, offices have an aisle.
    const jamb = presentation ? 0.84 : use === 'conference' ? 0.8 : 0.68
    const front = shift - d / 2
    if (use === 'conference') this.zone.eye = this.at(0, front + 0.17)
    if (use === 'office') this.zone.eye = this.at(0, front + 0.65)
    for (const sign of [-1, 1]) {
      this.partition((sign * w) / 2, (shift + rear) / 2, d - shift + rear, half, true)
      this.partition(sign * (w / 4 + jamb / 2), -d / 2 + shift, w * 0.5 - jamb, 0)
    }
    this.partition(0, d / 2 + rear, w, 0, presentation)
    const plateWidth = Math.min(1.38, w / 2 - jamb - 0.08),
      u = -Math.min(1.46, w / 4 + jamb / 2),
      v = -d / 2 + shift - (shift ? 0.037 : 0.083)
    this.box(stone, u, v, 1.6, plateWidth, shift ? 0.026 : 0.051, 0.268, 0, this.fixed)
    nameplate(
      this.frame,
      this.zone.title,
      plates[this.i].id,
      [...this.at(u, v - (shift ? 0.014 : 0.027)), 1.6],
      this.angle,
      plateWidth - 0.02,
    )
  }
  meetingTable(y: number, compact = false) {
    // Four flank seats and two end seats keep the entrance axis open.
    const w = 2.64,
      d = compact ? 0.66 : 0.82
    this.obstacle(0, y, w, d)
    this.box(deskTop, 0, y, 0.743, w, d, 0.076)
    for (const s of [-1, 1]) {
      this.pole(steel, s * 0.77, y, 0, 0.08, 0.72)
      this.pole(stone, s * 0.77, y, 0, 0.27, 0.035)
      this.chair(s * 1.65, y, s * half, true)
      this.box(white, s * 1.09, y, 0.792, 0.19, 0.285, 0.02)
      for (const t of [-1, 1]) {
        this.chair(
          t * (compact ? 0.97 : 0.91),
          y + s * (compact ? 0.63 : 0.72),
          s > 0 ? Math.PI : 0,
          true,
        )
        this.box(
          white,
          t * (compact ? 0.97 : 0.91),
          y + s * (compact ? 0.21 : 0.245),
          0.792,
          0.24,
          0.19,
          0.02,
        )
      }
    }
    this.box(steel, 0, y, 0.788, 0.45, 0.116, 0.015)
  }
  conference(x: number, y: number, n: number, pitch = 1.07) {
    const len = n * pitch
    this.obstacle(x, y, len, 1.08)
    this.box(deskTop, x, y, 0.738, len, 1.08, 0.083)
    for (const sign of [-1, 1]) {
      this.box(clay, x + sign * (len / 2 - 0.4), y, 0.37, 0.126, 0.74, 0.68)
      for (let j = 0; j < n; j++) {
        const u = x + (j - (n - 1) / 2) * pitch
        this.chair(u, y + 0.87 * sign, sign === 1 ? Math.PI : 0, true)
        this.box(white, u, y + sign * 0.31, 0.795, 0.32, 0.235, 0.025)
      }
    }
  }
  screen(x: number, y: number, w: number) {
    this.box(stone, x, y, 1.59, w, 0.15, 1.42)
    this.box(dark, x, y - 0.082, 1.59, w - 0.085, 0.02, 1.34)
  }
  island(x: number, y: number, w: number) {
    this.obstacle(x, y, w, 1.08)
    this.box(steel, x, y, 0.11, w - 0.2, 0.9, 0.21)
    this.box(linen, x, y, 0.57, w, 1, 0.85)
    this.box(porcelain, x, y, 1.039, w + 0.19, 1.16, 0.108)
    for (let j = 0; j < w * 9; j++)
      this.box(clay, x - w / 2 + 0.06 + j / 9, y - 0.518, 0.589, 0.048, 0.059, 0.828)
  }
  border(x: number, y: number, w: number, d: number = 1.1) {
    this.box(stone, x, y, 0.281, w, d, 0.56, 0, this.green)
    this.box(white, x, y, 0.555, w + 0.083, d + 0.083, 0.11, 0, this.green)
    this.obstacle(x, y, w, d, 0, 'greenery')
    for (let k = 0; k < w * 17; k++) {
      const [u, v] = this.at(x + (this.random() - 0.5) * w, y + (this.random() - 0.5) * d)
      const size = 0.14 + this.random() * 0.29
      this.green.leaves(
        k % 3 === 0 ? leaves : sage,
        u,
        v,
        0.57 + size * 0.53,
        size,
        size * 0.96,
        size * 1.22,
        k * 1.3,
        true,
      )
    }
  }
}
const white = ceramic

export function furnish(levels: T.Group[], layout: Layout) {
  const make = (i: number, a: number, r: number, title: string, detail: string, size = 5) =>
    new Kit(levels[i], layout, i, title, detail, a, r, size)
  // Ground floor. The two axes across the plate align with E01 and E08.
  {
    const reception = make(
      0,
      -117,
      15.65,
      'Reception',
      'Arrival desk and a waiting area beside the south entrance.',
      4.7,
    )
    reception.zone.eye = reception.at(0, -1.8)
    reception.island(0, 0, 5.4)
    for (const x of [-1.47, 1.47]) {
      reception.chair(x, 1.14, Math.PI, true)
      reception.box(steel, x, 0, 1.33, 0.62, 0.094, 0.365)
      reception.pole(steel, x, 0, 1.09, 0.061, 0.17)
    }
    reception.plant(-2.86, 1.12, 2.15)
    reception.plant(2.86, 1.12, 2.15)
    reception.person(-1.55, 1.34)
    reception.person(-0.98, -1.15)
    reception.shelves(0, 2.35, 4.1, false)
    reception.finish()
    const waiting = make(
      0,
      -61,
      15.85,
      'Arrival lounge',
      'Paired sofas overlook the reception gallery and the south garden.',
      5,
    )
    waiting.zone.eye = waiting.at(0, -1.75)
    waiting.lounge(0, 0)
    waiting.border(0, 2.83, 5.2)
    waiting.plant(-2.9, 1.8)
    waiting.person(-3.23, -1.25)
    waiting.finish()
    const cafe = make(
      0,
      0,
      16,
      'Community café',
      'A shared coffee bar, six café tables and counter seating overlook the east garden.',
      8,
    )
    cafe.zone.eye = cafe.at(0, -2.8)
    cafe.island(0, 1.28, 7.35)
    for (let j = 0; j < 6; j++) {
      cafe.pole(clay, (j - 2.5) * 1.05, 0.17, 0, 0.275, 0.68)
      cafe.obstacle((j - 2.5) * 1.05, 0.17, 0.5, 0.5)
    }
    cafe.island(0, 3.78, 7)
    cafe.box(steel, 0, 3.78, 1.098, 0.86, 0.53, 0.02)
    cafe.box(white, 0, 3.78, 1.111, 0.75, 0.43, 0.015)
    cafe.pole(steel, 0, 4.09, 1.09, 0.025, 0.3)
    cafe.box(steel, 0, 3.98, 1.38, 0.05, 0.24, 0.04)
    for (const x of [-2.5, 2.5]) {
      cafe.box(steel, x, 3.78, 1.31, 0.99, 0.68, 0.46)
      for (const offset of [-0.31, 0, 0.31]) cafe.pole(white, x + offset, 3.62, 1.545, 0.07, 0.14)
    }
    cafe.box(glazing, 0, 1.33, 1.37, 2.75, 0.69, 0.55)
    cafe.box(white, 0, 1.33, 1.67, 2.83, 0.75, 0.065)
    for (let i = 0; i < 8; i++) cafe.pole(bench, (i - 3.5) * 0.31, 1.28, 1.1, 0.12, 0.12)
    for (const s of [-1, 1]) {
      cafe.round(s * 3.8, -2.61)
      cafe.round(s * 6.91, -2.08)
      cafe.round(s * 6.5, 1.55)
      cafe.plant(s * 4.65, 3.16, 2.27)
      cafe.border(s * 8.99, -0.48, 1.08, 3.35)
    }
    cafe.person(1.8, 2.47)
    cafe.person(-1, -0.73)
    cafe.finish()
    const read = make(
      0,
      49.4,
      16.43,
      'Reading room',
      'Open bookshelves, a communal reading table and window seats.',
      5.55,
    )
    read.zone.serviceAnchor = polar(0, 0, 16.43, 51 * rad)
    read.room(8.08, 6.68, 0, 0, 'reading')
    read.zone.eye = read.at(0, -2.54)
    read.conference(0, -0.52, 5, 0.88)
    read.shelves(0, 2.94, 7.51)
    read.sofa(-3.42, 0, -half, 3)
    read.sofa(3.42, 0, half, 3)
    read.plant(3.42, 2.17)
    read.plant(-3.42, 2.17)
    read.finish()
    const club = make(
      0,
      119.7,
      14.94,
      'Atrium lounge',
      'Soft seating along the north side of the gallery.',
      5.45,
    )
    club.zone.eye = club.at(0, -1.45)
    club.lounge(-0.085, 0.05, true)
    club.sofa(0, 2.56, Math.PI, 3.6)
    club.plant(-1.94, 1.65)
    club.plant(1.94, 1.65)
    club.finish()
    for (const a of [139, 221]) {
      const bay = make(
        0,
        a,
        14.12,
        a === 139 ? 'Conversation room' : 'Quiet room',
        'Glazed enclosure with an open doorway to the gallery.',
        3.7,
      )
      bay.room(5.32, 4.27)
      bay.conference(0, 0, 3)
      bay.screen(0, 2.08, 2.06)
      bay.plant(2.14, 1.47)
      bay.finish()
    }
    const nook = make(
      0,
      75,
      18.37,
      'Waiting area',
      'A quiet seating bay near the north entrance.',
      3.4,
    )
    nook.zone.eye = nook.at(0, -1.6)
    nook.lounge(0, 0, true)
    nook.plant(2.3, 0.25)
    nook.finish()
  }
  // Collaborative work floor and open east terrace.
  for (const a of [-58, -18, 21, 54, 120, 139, 221, 249]) {
    const radius = a === -58 ? 15.26 : a === 120 ? 14.99 : a === 249 ? 14.6 : 14
    const title =
      a === -58
        ? 'Project room'
        : a === 139
          ? 'Team room'
          : a === 221
            ? 'Focus room'
            : a === 249
              ? 'Breakout lounge'
              : a === 54
                ? 'Library'
                : a === 120
                  ? 'Shared desks'
                  : a === 21
                    ? 'East workbench'
                    : 'South workbench'
    const k = make(
      1,
      a,
      radius,
      title,
      [139, 221, -58].includes(a)
        ? 'A glazed meeting bay with shared display and an open gallery entrance.'
        : a === 249
          ? 'Informal seating away from the desk clusters.'
          : a === 54
            ? 'Reference shelves and a shared table.'
            : 'Two rows of four workstations with individual screens and task chairs.',
    )
    if ([139, 221, -58].includes(a)) {
      k.room(a === -58 ? 6.53 : 5.32, 4.58)
      k.conference(0, 0, 3)
      k.plant(2.19, 1.6)
      k.screen(0, 2.12, 2.24)
    } else if (a === 249) {
      k.zone.eye = k.at(0, -1.6)
      k.lounge(0, 0)
      k.border(0, 2.78, 5)
    } else if (a === 54) {
      k.zone.eye = k.at(0, -2.4)
      k.shelves(0, 2.77, 6)
      k.conference(0, -0.5, 4)
    } else {
      if (a === 120) {
        k.zone.eye = k.at(1.35, -3.4)
        k.angle += half
        k.desk(0, 0, 4, true)
        k.angle -= half
      } else {
        k.zone.eye = k.at(0, -2.12)
        k.desk(0, 0, 4, true)
        k.border(0, 2.35, 4.95, 0.7)
        k.plant(3.34, 1.14)
      }
    }
    if (a === -18) k.person(-3.55, -0.95)
    k.finish()
  }
  {
    const k = make(1, 0, 21.8, 'East terrace', 'Outdoor tables on the projecting edge of L01.', 6)
    k.zone.eye = [19.42, 0]
    outdoorBay(k, 0)
  }
  // Maker studios, display models and outdoor review terrace.
  for (const a of [0, 38, 69, 113, 139, 180, 221, 247, 292, 323]) {
    const k = make(
      2,
      // Rotate the Review room clear of the D22 terrace approach.
      a === 247 ? 243.2 : a,
      a === 180 ? 14.67 : a === 69 || a === 247 ? 12.805 : 13.03,
      a === 0
        ? 'Model workshop'
        : a === 180
          ? 'Materials'
          : a === 69
            ? 'Critique room'
            : a === 247
              ? 'Review room'
              : 'Design studio ' + ([38, 113, 139, 221, 292, 323].indexOf(a) + 1),
      a === 0
        ? 'Foam study models on a four-place assembly bench.'
        : a === 180
          ? 'Sample storage and material library.'
          : [69, 247].includes(a)
            ? 'Review table with a presentation wall.'
            : 'Drafting stations and pin-up boards facing the gallery.',
      4,
    )
    if (a === 180) k.layout.safetyStudy ? k.shelves(-1.13, 0, 2.12) : k.shelves(0, 0, 3.15)
    else if ([69, 247].includes(a)) {
      // Keep the D22 approach free at the east end of the presentation wall.
      const review = a === 247
      k.zone.serviceAnchor = polar(0, 0, 13.03, a * rad)
      k.room(review ? 4 : 5.04, 3.55, 0, 0, 'presentation')
      k.screen(0, 1.61, 2)
      k.conference(0, 0.2, 3, review ? 0.86 : 1.07)
      k.zone.eye = k.at(0, -1.72)
    } else {
      // Use the open end of the drafting row, clear of the pin-up board.
      if (a === 38 || a === 113) k.zone.eye = k.at(2.2, -1.65)
      if (a === 139 || a === 221) k.zone.eye = k.at(a === 139 ? -2.05 : 2.05, -1.75)
      if (a === 292 || a === 323) k.zone.eye = k.at(-2.6, -1.75)
      k.desk(0, 0, a === 0 ? 4 : 3, false, true)
      k.partition(0, 1.35, 4.16, 0, true)
      for (const x of [-1.39, -0.46, 0.46, 1.39]) {
        k.box(linen, x, 1.25, 1.76, 0.77, 0.046, 1.04)
        k.box(paper, x, 1.217, 1.74, 0.54, 0.029, 0.73)
      }
      if (a === 38 || a === 221) k.person(2.62, -0.74)
      if (layout.safetyStudy && a === 113) k.plant(-2.57, 0.28, 1.76)
      else k.plant(-2.79, a === 0 ? 0.82 : 0.73, 1.76)
    }
    k.finish()
  }
  for (const a of [151, 189, 226, 265, 300]) {
    const k = make(
      2,
      a,
      19.25,
      'Review terrace ' + ([151, 189, 226, 265, 300].indexOf(a) + 1),
      'Outdoor seating along the western and southern overhangs.',
      4.6,
    )
    k.zone.eye = polar(0, 0, 16.74, a * rad)
    outdoorBay(k, [151, 189, 226, 265, 300].indexOf(a))
  }
  // Compact private offices and meeting rooms.
  for (const a of [0, 42, 70, 111, 139, 180, 221, 249, 290, 318]) {
    const meeting = [0, 139, 221].includes(a)
    const k = make(
      3,
      a,
      a === 180 ? 14.67 : 12.95,
      a === 180
        ? 'Archive'
        : meeting
          ? 'Meeting room ' + ([0, 139, 221].indexOf(a) + 1)
          : 'Private office ' + ([42, 70, 111, 249, 290, 318].indexOf(a) + 1),
      a === 180
        ? 'Storage adjacent to the lift core.'
        : meeting
          ? 'Six seats around a compact table. The pair of end seats keeps the central approach clear.'
          : 'A private desk and visitor seat behind a glazed partition.',
      4,
    )
    if (a === 180) {
      k.layout.safetyStudy ? k.shelves(-1.13, 0, 2.12) : k.shelves(0, 0, 3.15)
      k.finish()
      continue
    }
    const east = [0, 42, 318].includes(a)
    k.room(
      meeting ? (east ? 5.5 : 5.44) : 5.04,
      3.37,
      a === 0 ? 0.6 : east ? 0.5 : 0,
      a === 0 ? 0.12 : 0,
      meeting ? 'conference' : 'office',
    )
    if (meeting) {
      k.meetingTable(east ? 0.36 : 0, east)
      k.screen(0, east ? 1.68 : 1.56, 2.1)
    } else {
      k.desk(-1.3, 0.57, 1)
      k.chair(1.05, 0.29, half)
      k.shelves(-1.44, 1.38, 1.91, false)
    }
    k.plant(meeting ? (east ? 2.22 : 2.16) : 1.94, 0.98, 1.65)
    k.finish()
  }
  // Roof planting stays under the +22 m crown datum.
  for (let n = 0; n < 12; n++) {
    const a = n * 30
    const k = make(
      4,
      a,
      // The four islands occupy the nominal bay centres. Mark their open
      // promenade side, clear of both the raised bed and its bench.
      [2, 5, 7, 10].includes(n) ? 11.02 : 13.18,
      n % 3 === 0 ? 'Lookout ' + ['East', 'North', 'West', 'South'][n / 3] : 'Garden bay ' + n,
      'An open terrace with a continuous inner promenade and low planting.',
      4,
    )
    // Stand alongside the island bench, or just inside the open bay.
    if (n === 2 || n === 5 || n === 7 || n === 10) k.zone.eye = k.at(n < 6 ? -1.9 : 1.9, 0)
    else if (n === 4 || n === 8) k.zone.eye = k.at(n === 4 ? 1.7 : -1.7, -1.65)
    else if (n % 3 === 0 && n !== 0) k.zone.eye = k.at(0, -1.2)
    outdoorBay(k, n)
  }
  const roomDoors: ReturnType<typeof fitSupport>[] = []
  function support(...args: Parameters<typeof fitSupport>) {
    roomDoors.push(fitSupport(...args))
  }
  // Preserve the original 54 selection IDs.
  for (let i = 0; i < 4; i++) {
    for (const a of [160.02, 199.98]) {
      support(
        make(
          i,
          a,
          12.98,
          a === 160.02 ? 'North restroom' : 'South restroom',
          'Single-user room beside the lift with a sliding door, toilet, basin and mirror.',
          2.6,
        ),
        'Restroom',
        2.6,
        2.98,
      )
    }
    const store = make(
      i,
      i < 2 ? 74 : 270,
      i < 2 ? 14.01 : 13.03,
      ['Café storage', 'Office storage', 'Studio storage', 'Records storage'][i],
      'Stock room with side shelving, labelled bins and a clear central aisle.',
      2.7,
    )
    support(store, 'Storage', i < 2 ? 2.84 : 2.62, 3.08)
    const service = make(
      i,
      i < 2 ? 106 : 90,
      i < 2 ? 14.01 : 13.03,
      ['Building services', 'Cleaning room', 'Studio services', 'Floor services'][i],
      i === 1
        ? 'Housekeeping supplies, a mop sink and wall-mounted tools.'
        : 'Utility cabinets, a service riser and a clear approach for inspection.',
      2.7,
    )
    support(service, 'Service', i < 2 ? 2.84 : 2.62, 3.08)
  }
  return roomDoors
}
