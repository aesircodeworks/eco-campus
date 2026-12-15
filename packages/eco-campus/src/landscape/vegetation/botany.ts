import * as T from 'three'
import { TAU } from '../../core/site.js'
import { mesh } from '../../three/primitives.js'

export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const radial = (a: number, r: number, z = 0) => v(Math.cos(a) * r, Math.sin(a) * r, z)
const up = v(0, 0, 1)
const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })

// One indexed mesh per independently visible element. The viewer can reuse
// these buffers for floor sections and the stencil pass, even for fine foliage.
export class Surface {
  private xyz: number[] = []
  private rgb: number[] = []
  private indices: number[] = []
  vertex(p: T.Vector3, color: T.Color, value = 1) {
    this.rgb.push(color.r * value, color.g * value, color.b * value)
    return this.xyz.push(p.x, p.y, p.z) / 3 - 1
  }
  triangle(i: number, j: number, k: number) {
    this.indices.push(i, j, k)
  }
  stitch(i: number, j: number, n: number) {
    for (let k = 0; k < n; k++) {
      const l = (k + 1) % n
      this.indices.push(i + k, i + l, j + l, i + k, j + l, j + k)
    }
  }
  disk(points: T.Vector3[], center: T.Vector3, color: T.Color) {
    const i = this.vertex(center, color)
    for (const p of points) this.vertex(p, color)
    for (let k = 0; k < points.length; k++)
      this.triangle(i, i + 1 + k, i + 1 + ((k + 1) % points.length))
  }
  // Transport a normal along the curve. This keeps the section from suddenly
  // flipping where a root flattens out or a twig turns back toward the sky.
  limb(
    points: T.Vector3[],
    radii: number[],
    color: T.Color,
    sides = 7,
    steps = points.length * 2,
    flare = 1,
    collar?: T.Vector3[],
  ) {
    const curve = new T.CatmullRomCurve3(points)
    const normal = curve.getTangent(0)
    normal.cross(Math.abs(normal.z) > 0.96 ? v(1) : up).normalize()
    if (collar) normal.set(1, 0, 0)
    let previous = 0
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const p = curve.getPoint(t)
      const dir = curve.getTangent(t)
      const binormal = v().crossVectors(dir, normal).normalize()
      normal.crossVectors(binormal, dir)
      const j = t * (radii.length - 1)
      const start = Math.min(Math.floor(j), radii.length - 2)
      const radius = T.MathUtils.lerp(radii[start], radii[start + 1], j - start)
      const first = this.xyz.length / 3
      for (let i = 0; i < sides; i++) {
        const a = (i * TAU) / sides
        const point = p
          .clone()
          .addScaledVector(normal, radius * Math.cos(a))
          .addScaledVector(binormal, radius * Math.sin(a) * flare)
        if (collar && k < 3) {
          const initial = collar[i].clone().sub(points[0]).add(p)
          point.lerp(initial, 1 - k / 3)
        }
        this.vertex(point, color)
      }
      if (k) this.stitch(previous, first, sides)
      previous = first
    }
    const last = this.vertex(points[points.length - 1], color)
    for (let i = 0; i < sides; i++) this.triangle(previous + i, previous + ((i + 1) % sides), last)
    return curve
  }
  leaf(start: T.Vector3, tip: T.Vector3, width: number, arch: number, color: T.Color) {
    const side = v().crossVectors(up, tip.clone().sub(start)).setLength(width)
    const mid = start.clone().lerp(tip, 0.47)
    mid.z += arch
    const i = this.vertex(start, color, 0.74)
    this.vertex(mid.clone().add(side), color)
    this.vertex(mid.clone().sub(side), color)
    mid.z -= width * 0.42
    this.vertex(mid, color, 0.93)
    this.vertex(tip, color, 1.06)
    this.indices.push(i, i + 3, i + 1, i + 1, i + 3, i + 4, i, i + 2, i + 3, i + 2, i + 4, i + 3)
  }
  add(parent: T.Group, name: string) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const part = mesh(parent, g, material)
    part.name = name
    return part
  }
}
