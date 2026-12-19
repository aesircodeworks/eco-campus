import { tagSpace } from '../../../three/facility.js'
import { slabDepth } from '../../structure/members.js'
import * as T from 'three'
import {
  Batch,
  group,
  mesh,
  matte,
  clay,
  porcelain,
  stone,
  steel,
  screen,
  tube,
} from '../../../three/primitives.js'
import { polar, plates, type XYZ } from '../../../core/site.js'
import { stair, stairRadius, stepAngle, steps, rise } from '../../../spatial/collision/layout.js'

const { inner, outer, start, end } = stair
const inset = matte(0xb4b4a9)
const nosing = matte(0x8e9995)
const riser = rise / steps
const at = (r: number, a: number, z: number): XYZ => [...polar(0, 0, r, a), z]

// A level rail over the landing, with a continuous pitch line on either side.
// Sample at equal angles so the long landing follows the curve of the opening.
function pitch(i: number, t: number) {
  if (i >= steps - 1) return rise
  if (i === steps / 2 - 1) t = Math.max(0, t * 4 - 3)
  return riser * (i + 1 + t)
}
export function railPath(r: number, height: number, level: boolean) {
  const points: XYZ[] = []
  for (let i = 0; i < steps; i++) {
    const a = stepAngle(i),
      u = stepAngle(i + 1)
    const landing = i === steps / 2 - 1 || i === steps - 1
    const count = landing ? 8 : 2
    for (let j = 0; j < count; j++) {
      const t = j / count
      const z = level ? 0 : pitch(i, t)
      points.push(at(r, a + (u - a) * t, z + height))
    }
  }
  points.push(at(r, end, (level ? 0 : rise) + height))
  return points
}

// Centreline heights and radial offsets shared by the model and P03.12 review.
export const railSpec = {
  postInset: 0.065,
  gripInset: 0.075,
  gripRadius: 0.029,
  handrail: 0.91,
  cap: 1.09,
}
function guard(parent: T.Group, b: Batch, side: number, level: boolean) {
  const edge = side === 1 ? outer : inner
  const r = edge + side * (level ? 0.048 : -railSpec.postInset)
  const railR = r - side * railSpec.gripInset
  const high = railSpec.cap
  const cap = railPath(r, high, level)
  tube(parent, porcelain, cap, 0.036)
  if (!level) {
    const path = railPath(railR, railSpec.handrail, false)
    // Downturned ends return to the first and last newels.
    path.unshift(at(railR, start - 0.019, 0.73), at(railR, start - 0.018, 0.89))
    path.push(at(railR, end + 0.018, rise + 0.89), at(railR, end + 0.019, rise + 0.73))
    tube(parent, clay, path, railSpec.gripRadius)
    for (const [a, z] of [
      [start, 0],
      [end, rise],
    ])
      b.rod(steel, at(r, a, z + 0.73), at(railR, a + (z ? 1 : -1) * 0.019, z + 0.73), 0.017)
    for (const offset of [0.21, 0.315]) tube(parent, stone, railPath(r, -offset, false), 0.094)
  } else {
    // Slim glazed guard at the open edge of the gallery, separate from the flight.
    tube(parent, stone, railPath(r, 0.072, true), 0.042)
    for (let j = 0; j < 16; j++) {
      const a = start + ((end - start) * j) / 16,
        u = a + (end - start) / 16
      b.box(
        screen,
        ...polar(0, 0, r * Math.cos((u - a) / 2), (a + u) / 2),
        0.574,
        0.018,
        2 * r * Math.sin((u - a) / 2) - 0.009,
        0.972,
        (a + u) / 2,
      )
    }
  }
  // Repeated fine pickets between the heavier posts. Each shoe sits on its tread.
  for (let i = 0; i <= steps; i++) {
    const a = stepAngle(i)
    const last = i === steps
    const count = level ? 1 : last ? 1 : i === steps / 2 - 1 ? 12 : 3
    for (let k = 0; k < count; k++) {
      const main =
        last ||
        (k === 0 && (i % 3 === 0 || i === 13 || i === 14 || i === 27)) ||
        (count === 12 && k === 6)
      if (level && !main) continue
      const t = k / count,
        u = last ? a : a + t * (stepAngle(i + 1) - a)
      const z = level ? 0 : pitch(i, t)
      const bottom = level ? 0 : Math.min(rise, (i + 1) * riser)
      const xy = polar(0, 0, r, u)
      b.post(
        main ? steel : clay,
        ...xy,
        bottom - 0.022,
        main ? 0.022 : 0.012,
        z + high - bottom + 0.022,
      )
      if (main) {
        b.post(stone, ...xy, bottom, 0.052, 0.026)
        if (!level) b.rod(steel, at(r, u, z + 0.887), at(railR, u, z + 0.887), 0.016)
      }
    }
  }
}

// Connect adjacent tread blocks across their full width with a sloped soffit.
function waist(parent: T.Group) {
  const positions: number[] = []
  const left = railPath(inner + 0.045, -riser - 0.155, false)
  const right = railPath(outer - 0.045, -riser - 0.155, false)
  const top = (p: XYZ): XYZ => [p[0], p[1], p[2] + 0.156]
  const quad = (a: XYZ, b: XYZ, c: XYZ, d: XYZ) =>
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (let i = 1; i < left.length; i++) {
    const a = left[i - 1],
      b = right[i - 1],
      c = right[i],
      d = left[i]
    quad(a, d, c, b)
    quad(top(a), top(b), top(c), top(d))
    quad(a, top(a), top(d), d)
    quad(b, c, top(c), top(b))
    if (i === 1) quad(a, b, top(b), top(a))
    if (i === left.length - 1) quad(c, d, top(d), top(c))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  mesh(parent, geo, clay).name = 'Curved soffit'
}
function markings(b: Batch, side: number, z = 0) {
  const a = side * end
  for (const offset of [0.002, 0.115])
    b.box(
      inset,
      ...polar(0, 0, stairRadius, a + side * offset),
      z + 0.002,
      2.08,
      0.028,
      0.004,
      a + side * offset,
    )
  for (let j = 0; j < 3; j++)
    for (let k = -13; k <= 13; k++) {
      b.post(
        steel,
        ...polar(0, 0, stairRadius + k * 0.065, a + side * (0.03 + j * 0.007)),
        z + 0.001,
        0.014,
        0.005,
      )
    }
}
// The storey above is hidden in Interior. Keep a short cut of its actual landing
// visible for the stair study, and remove it wherever the full plate is present.
function landingCut(parent: T.Group, index: number) {
  const landing = group(parent, 'Upper landing section')
  const shape = new T.Shape()
  shape.absarc(0, 0, outer, end, end + 0.155, false)
  shape.absarc(0, 0, inner, end + 0.155, end, true)
  shape.closePath()
  const depth = slabDepth(index + 1)
  mesh(
    landing,
    new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 }),
    porcelain,
  ).position.z = rise - depth
  const b = new Batch(landing)
  markings(b, 1, rise)
  b.finish()
  landing.visible = false
}
export function staircase(level: T.Group, index: number) {
  const frame = group(level, 'stair')
  const b = new Batch(frame)
  const roof = index === plates.length - 1
  if (!roof) {
    waist(frame)
    landingCut(frame, index)
    for (let i = 0; i < steps; i++) {
      const a = stepAngle(i),
        u = stepAngle(i + 1),
        top = (i + 1) * riser
      const mid = i === steps / 2 - 1
      const shape = new T.Shape()
      shape.absarc(0, 0, outer, a, u, false)
      shape.absarc(0, 0, inner, u, a, true)
      shape.closePath()
      const geometry = new T.ExtrudeGeometry(shape, {
        depth: riser,
        bevelEnabled: false,
        curveSegments: mid ? 12 : 3,
      })
      const tread = mesh(frame, geometry, mid ? stone : clay)
      tagSpace(tread, 'ECO-SPC-000014')
      tread.name = mid ? 'Half landing' : 'Tread ' + (i + 1)
      tread.position.z = top - riser
      b.box(
        porcelain,
        ...polar(0, 0, stairRadius, a - 0.0008),
        top - 0.021,
        outer - inner,
        0.025,
        0.042,
        a,
      )
      for (const shift of [0.003, 0.0052])
        b.box(
          nosing,
          ...polar(0, 0, stairRadius, a + shift),
          top + 0.001,
          1.83,
          0.011,
          0.003,
          a + shift,
        )
      if (mid)
        for (let j = 1; j <= 3; j++) {
          const joint = a + ((u - a) * j) / 4
          b.box(inset, ...polar(0, 0, stairRadius, joint), top + 0.001, 2.06, 0.009, 0.002, joint)
        }
    }
    for (const side of [-1, 1]) guard(frame, b, side, false)
  }
  for (const side of [-1, 1]) guard(frame, b, side, true)
  if (roof) {
    const a = start
    b.box(screen, ...polar(0, 0, stairRadius, a), 0.566, outer - inner, 0.02, 0.99, a)
    for (const z of [0.07, 1.09])
      b.rod(z > 1 ? porcelain : stone, at(inner - 0.048, a, z), at(outer + 0.048, a, z), 0.04)
    b.post(steel, ...polar(0, 0, stairRadius, a), 0, 0.024, 1.09)
  }
  // Flush floor landings occupy the same approach used by the route solver.
  if (!roof) markings(b, -1)
  if (index) markings(b, 1)
  b.finish()
}
