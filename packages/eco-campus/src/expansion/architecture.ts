import { tagFacility, tagZone } from '../three/facility.js'
import * as T from 'three'
import { dimensions, type FootprintId, expansionPlan as plan } from './plan.js'
import { group, mesh, matte } from '../three/primitives.js'

// One material and an instance colour per primitive. Keep the white palette local to the overlay.
const chalk = 0xfffefa,
  plaster = 0xf0efe9,
  linen = 0xe2e2db,
  glass = 0xa5b6b5,
  metal = 0xb4bbb7
export function kit() {
  const shapes = {
    box: () => new T.BoxGeometry(),
    round: () => new T.CylinderGeometry(0.5, 0.5, 1, 32).rotateX(Math.PI / 2),
    crown: () => new T.IcosahedronGeometry(1, 1),
    trunk: () => new T.CylinderGeometry(0.28, 0.5, 1, 6).rotateX(Math.PI / 2),
  }
  type Form = keyof typeof shapes
  const geometries: Partial<Record<Form, T.BufferGeometry>> = {}
  let neutral: ReturnType<typeof matte> | undefined, foliage: ReturnType<typeof matte> | undefined
  const cached = new T.Object3D()
  return function batch(parent: T.Group) {
    const buckets = new Map<Form, { matrix: T.Matrix4; tint: number }[]>()
    function add(
      form: Form,
      color: number,
      x: number,
      y: number,
      z: number,
      w: number,
      d: number,
      h: number,
      yaw = 0,
      tilt = 0,
      pitch = 0,
    ) {
      cached.position.set(x, y, z)
      cached.scale.set(w, d, h)
      cached.rotation.set(tilt, pitch, yaw, 'ZYX')
      cached.updateMatrix()
      if (!buckets.has(form)) buckets.set(form, [])
      buckets.get(form)!.push({ matrix: cached.matrix.clone(), tint: color })
    }
    function box(...args: Parameters<typeof add> extends [Form, ...infer R] ? R : never) {
      add('box', ...args)
    }
    function finish() {
      for (const [key, list] of buckets) {
        // Allocate only resources that will be attached to the model.
        const geometry = (geometries[key] ??= shapes[key]())
        const material =
          key === 'crown' ? (foliage ??= matte(0xffffff)) : (neutral ??= matte(0xffffff))
        if (key === 'crown') material.flatShading = true
        const m = new T.InstancedMesh(geometry, material, list.length)
        list.forEach(({ matrix, tint }, i) => {
          m.setMatrixAt(i, matrix)
          m.setColorAt(i, new T.Color(tint))
        })
        m.castShadow = m.receiveShadow = true
        m.name = parent.name + ' / ' + key
        parent.add(m)
      }
      buckets.clear()
    }
    return { add, box, finish }
  }
}

type Batch = ReturnType<ReturnType<typeof kit>>
export function building(parent: T.Group, id: FootprintId, batch: Batch) {
  tagFacility(parent, id)
  const { rect } = plan.footprints[id]
  const { x, y, width: w, depth: d } = dimensions(rect)
  const [a, b, r, t] = rect
  const { add, box } = batch
  box(linen, x, y, 0.09, w, d, 0.18)
  const home = id.startsWith('H')
  const terminal = id === 'A1'
  const lab = id === 'B1'
  // Paired roof planes, with a reveal at the ridge and overhanging eaves.
  function roof(
    cx: number,
    cy: number,
    width: number,
    depth: number,
    base: number,
    rise: number,
    across = false,
  ) {
    const size = across ? width : depth
    const slope = Math.atan2(rise, size / 2)
    const sheet = Math.hypot(size / 2, rise) - 0.24 * Math.tan(slope)
    for (const sign of [-1, 1]) {
      box(
        chalk,
        cx + (across ? (sign * size) / 4 : 0),
        cy + (across ? 0 : (sign * size) / 4),
        base + rise / 2,
        across ? sheet : width,
        across ? depth : sheet,
        0.24,
        0,
        across ? 0 : -sign * slope,
        across ? sign * slope : 0,
      )
    }
    box(plaster, cx, cy, base + rise + 0.085, across ? 0.28 : width, across ? depth : 0.28, 0.17)
  }
  function glazed(cx: number, cy: number, width: number, depth: number, h: number) {
    box(glass, cx, cy, h / 2 + 0.17, width, depth, h)
    for (const side of [-1, 1]) {
      const count = Math.ceil(width / 2.6),
        ends = Math.ceil(depth / 2.6)
      for (let j = 0; j <= count; j++)
        box(
          chalk,
          cx - width / 2 + (width * j) / count,
          cy + (side * depth) / 2,
          h / 2 + 0.18,
          0.15,
          0.32,
          h + 0.12,
        )
      for (let j = 0; j <= ends; j++)
        box(
          chalk,
          cx + (side * width) / 2,
          cy - depth / 2 + (depth * j) / ends,
          h / 2 + 0.18,
          0.32,
          0.15,
          h + 0.12,
        )
    }
    box(plaster, cx, cy, h + 0.15, width + 0.3, depth + 0.3, 0.32)
  }
  if (id === 'A2') {
    // Interface reservation only. The aircraft and flight geometry live elsewhere.
    const ring = mesh(parent, new T.RingGeometry(11.4, 12, 72), matte(chalk), false)
    ring.position.set(x, y, 0.2)
    for (const s of [-1, 1]) {
      for (let j = -3; j <= 3; j++) box(chalk, x + j * 8, y + s * 15, 0.21, 3, 0.45, 0.04)
      box(chalk, x + s * 32, y, 0.21, 0.4, 30, 0.04)
    }
  } else if (id === 'E1') {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 10; j++) {
        const px = a + 4.55 + i * 8.3,
          py = b + 3 + j * 5.5
        box(metal, px, py, 1.05, 0.34, 0.7, 1.95)
        box(chalk, px, py, 2, 7.75, 4.35, 0.23, 0, 0.22)
        for (let n = -2; n <= 2; n++)
          box(0x96a9ac, px + n * 1.48, py - 0.04, 2.14, 1.4, 4.06, 0.06, 0, 0.22)
      }
  } else if (id === 'W1' || id === 'W2') {
    if (id === 'W2') {
      for (let i = 0; i < 4; i++)
        box(
          i === 3 ? 0xabc4c4 : 0xe3e4de - i * 0x090909,
          x,
          y,
          0.95 - i * 0.22,
          w - 1 - 2 * i,
          d - 1 - 2 * i,
          0.22,
        )
      box(chalk, x, y, 1.21, 1.5, d, 0.32)
      for (const s of [-1, 1]) box(metal, x + s * 0.72, y, 2.05, 0.08, d, 0.08)
      for (let i = -14; i <= 14; i += 2)
        for (const s of [-1, 1]) box(metal, x + s * 0.72, y + i, 1.68, 0.07, 0.07, 0.82)
    } else {
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const px = x + side * 6,
            py = y + end * 5.6
          add('round', plaster, px, py, 2.15, 9.7, 9.7, 4)
          add('round', chalk, px, py, 4.12, 10, 10, 0.25)
          add('round', 0xb4c5c6, px, py, 4.26, 9.3, 9.3, 0.08)
          box(chalk, px, py, 4.5, 0.6, 9.8, 0.45)
        }
      box(chalk, x, y, 3, 1.5, d, 1)
    }
  } else if (id === 'F1' || id === 'F2') {
    glazed(x, y, w - 1, d - 1, 4)
    for (let i = 0; i < 3; i++) {
      const px = a + 5 + i * 10
      for (const sign of [-1, 1]) {
        box(0xd5e3e1, px + sign * 2.5, y, 5.34, 5.3, d, 0.18, 0, 0, sign * 0.38)
        for (let j = 0; j < 15; j++)
          box(
            chalk,
            px + sign * 2.5,
            b + 0.2 + (j * (d - 0.4)) / 14,
            5.5,
            5.3,
            0.19,
            0.17,
            0,
            0,
            sign * 0.38,
          )
      }
      box(chalk, px, y, 6.47, 0.43, d, 0.24)
    }
  } else if (id === 'B2') {
    for (const side of [-1, 1]) {
      add('round', metal, x, y + side * 4, 4, 0.27, 0.27, 8)
      for (let j = 0; j < 4; j++) add('round', chalk, x, y + side * 4, 7 + j * 0.4, 2.1, 2.1, 0.15)
    }
  } else if (terminal || lab || home || id === 'V1' || id === 'V2') {
    const h = terminal ? 6.4 : lab ? 4.9 : home ? 3.25 : 4.4
    const length = terminal ? 4 : lab ? 3 : id === 'V2' ? 2 : 1
    glazed(x, y + 0.45, w - (home ? 2.6 : 4), d - 3.6, h)
    for (let i = 0; i < length; i++) {
      const span = w / length
      roof(
        a + span * (i + 0.5),
        y,
        span - 0.04,
        d,
        h + 0.46,
        home ? 1.9 : terminal ? 3 : 2.2,
        !home,
      )
    }
    for (const edge of [b + 0.55, t - 0.55]) {
      const n = home ? 2 : Math.ceil(w / 5)
      for (let j = 0; j <= n; j++) {
        if (j === n / 2) continue
        box(chalk, a + 0.6 + ((w - 1.2) * j) / n, edge, h / 2 + 0.27, 0.28, 0.28, h + 0.4)
      }
    }
    if (home) {
      box(chalk, x, y - d / 2 + 2.12, 1.75, 2.4, 0.5, 3.2)
      for (const side of [-1, 1]) {
        box(plaster, x + side * 3.35, b + 0.8, 0.52, 2.9, 0.6, 0.62)
        for (let i = 0; i < 5; i++)
          box(linen, x + side * (4.32 + i * 0.22), b + 1.9, 1.86, 0.12, 2.8, 3.34)
      }
    } else {
      for (const side of [-1, 1]) {
        box(linen, x + side * w * 0.31, b + 1, 0.58, w * 0.16, 0.75, 0.76)
        box(chalk, x + side * w * 0.31, t - 1, 1, w * 0.16, 0.6, 1.65)
      }
    }
  } else {
    // Service sheds with separate loading bays and repeated roof lights.
    const h = id === 'S1' ? 7 : 5
    box(plaster, x, y, h / 2, w - 0.55, d - 0.55, h)
    box(chalk, x, y, h + 0.18, w, d, 0.43)
    const bays = Math.max(2, Math.floor(w / 6))
    for (let j = 0; j < bays; j++) {
      const px = a + ((j + 0.5) * w) / bays
      box(glass, px, t - 0.23, 2.18, (w / bays) * 0.7, 0.19, 4)
      box(linen, px, y, h + 0.6, 2.3, d * 0.76, 0.75)
      box(0xc6d5d5, px, y, h + 1, 1.86, d * 0.73, 0.1)
    }
    box(glass, r - 0.22, y, 2, 0.24, d * 0.44, 3.4)
    box(chalk, x, t - 0.19, 4.5, w - 0.8, 0.38, 0.26)
  }
  batch.finish()
}

export function walks(parent: T.Group, shade: T.Group, batch: ReturnType<typeof kit>) {
  const paving = batch(parent),
    roof = batch(shade)
  for (const [id, path] of Object.entries(plan.paths)) {
    const w = path.width_m
    const cover = ['T1', 'R1', 'T2', 'A3'].includes(id)
    for (let j = 1; j < path.xy.length; j++) {
      const [a, b] = path.xy[j - 1],
        [x, y] = path.xy[j]
      const len = Math.hypot(x - a, y - b),
        yaw = Math.atan2(y - b, x - a)
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw)
      const road = path.access === 'Service'
      paving.box(road ? 0xc5c9c6 : chalk, (x + a) / 2, (y + b) / 2, -0.05, len, w, 0.12, yaw)
      if (j > 1) paving.add('round', road ? 0xc5c9c6 : chalk, a, b, -0.05, w, w, 0.12)
      for (const s of [-1, 1]) {
        const dx = -sin * s * (w / 2 - 0.12),
          dy = cos * s * (w / 2 - 0.12)
        paving.box(
          road ? chalk : linen,
          (x + a) / 2 + dx,
          (y + b) / 2 + dy,
          0.055,
          len,
          0.18,
          0.1,
          yaw,
        )
        if (!cover) continue
        const spans = Math.ceil(len / 5)
        for (let n = 0; n < spans; n++) {
          const at = ((n + 0.5) * len) / spans
          roof.box(plaster, a + cos * at + dx, b + sin * at + dy, 1.77, 0.13, 0.17, 3.54, yaw)
          roof.box(chalk, a + cos * at, b + sin * at, 3.59, 0.13, w, 0.21, yaw)
        }
      }
      if (cover) {
        roof.box(chalk, (x + a) / 2, (y + b) / 2, 3.8, len, w + 0.45, 0.23, yaw)
        if (j > 1) roof.add('round', chalk, a, b, 3.8, w + 0.45, w + 0.45, 0.23)
      }
    }
  }
  paving.finish()
  roof.finish()
}

export function ground(root: T.Group) {
  const [x, y, e, n] = plan.frame.extent_xy
  function contour([a, b, c, d]: readonly number[]) {
    return [
      [a, b],
      [c, b],
      [c, d],
      [a, d],
    ].map(([u, v]) => new T.Vector2(u, v))
  }
  const field = new T.Shape(contour([x, y, e, n]))
  field.holes.push(new T.Path(contour(plan.zones.C.rect).reverse()))
  const base = mesh(
    root,
    new T.ExtrudeGeometry(field, { depth: 3.92, bevelEnabled: false }),
    matte(0xd1d7cf),
    false,
  )
  base.position.z = -4
  base.name = 'Forest floor'
  const clearings = group(root, 'Clearings')
  for (const [id, zone] of Object.entries(plan.zones)) {
    if (id === 'C') continue
    const { x, y, width, depth } = dimensions(zone.rect)
    const pad = mesh(clearings, new T.BoxGeometry(width, depth, 0.035), matte(0xe0e3db), false)
    pad.position.set(x, y, -0.06)
    pad.name = id
    tagZone(pad, id)
  }
}
