import * as T from 'three'
import { mesh, matte } from '../three/primitives.js'
import { tagSpace } from '../three/facility.js'

export type Ring = [number, number][]
export type Outline = Ring[][]

export function rectangle(x: number, y: number, w: number, d: number): Outline {
  return [
    [
      [
        [x - w / 2, y - d / 2],
        [x + w / 2, y - d / 2],
        [x + w / 2, y + d / 2],
        [x - w / 2, y + d / 2],
      ],
    ],
  ]
}

// Classify the polygon boundary separately so shared edges can go to the
// more specific address. All drawing coordinates are in local metres.
function inside(ring: Ring, x: number, y: number) {
  let odd = false
  for (let j = ring.length - 1, i = 0; i < ring.length; j = i++) {
    const [ax, ay] = ring[j],
      [bx, by] = ring[i]
    if (y < Math.min(ay, by) - 1e-9 || y > Math.max(ay, by) + 1e-9) continue
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax)
    if (Math.abs(cross) <= 1e-9 && x >= Math.min(ax, bx) - 1e-9 && x <= Math.max(ax, bx) + 1e-9)
      return 0
    const crossesRay = ay > y !== by > y
    const toRight = cross > 0 === by > ay
    if (crossesRay && toRight) odd = !odd
  }
  return odd ? 1 : -1
}

export function prepare(outline: Outline) {
  const polygons = outline.map(([outer, ...holes]) => {
    const xs = outer.map((p) => p[0]),
      ys = outer.map((p) => p[1])
    return {
      outer,
      holes,
      left: Math.min(...xs) - 1e-9,
      right: Math.max(...xs) + 1e-9,
      bottom: Math.min(...ys) - 1e-9,
      top: Math.max(...ys) + 1e-9,
    }
  })
  return (x: number, y: number) => {
    for (const p of polygons) {
      if (x < p.left || x > p.right || y < p.bottom || y > p.top) continue
      if (inside(p.outer, x, y) >= 0 && !p.holes.some((h) => inside(h, x, y) > 0)) return true
    }
    return false
  }
}

export function floorFinish(
  parent: T.Object3D,
  code: string,
  outline: Outline,
  tint: number,
  depth = 0,
) {
  const object = floorMesh(parent, outline, tint, depth)
  object.name = 'Floor finish ' + code
  tagSpace(object, code)
  return object
}

export function floorMesh(parent: T.Object3D, outline: Outline, tint: number, depth: number) {
  const shapes = outline.map(([outer, ...holes]) => {
    const path = (r: Ring) => r.map(([x, y]) => new T.Vector2(x, y))
    const shape = new T.Shape(path(outer))
    shape.holes = holes.map((h) => new T.Path(path(h)))
    return shape
  })
  const geometry = depth
    ? new T.ExtrudeGeometry(shapes, { depth, bevelEnabled: false }).translate(0, 0, -depth)
    : new T.ShapeGeometry(shapes)
  const material = matte(tint)
  if (!depth) {
    // A flush change in finish on the structural slab. Keep the datum and
    // the opening geometry intact, including in the isolated floor view.
    material.polygonOffset = true
    material.polygonOffsetFactor = -1
    material.polygonOffsetUnits = -1
  }
  return mesh(parent, geometry, material, false)
}
