import * as T from 'three'
import { TAU, type XYZ } from '../core/site.js'

// Geometry is authored Z-up in EC-LOCAL. A single parent rotates it to Three.js Y-up.
export function group(parent: T.Object3D, name: string, selectable = false) {
  const obj = new T.Group()
  obj.name = name
  if (selectable) obj.userData.pick = name
  parent.add(obj)
  return obj
}
export * from '../materials/white/index.js'
export function mesh<G extends T.BufferGeometry>(
  parent: T.Object3D,
  geometry: G,
  material: T.Material,
  casts = true,
) {
  const obj = new T.Mesh(geometry, material)
  obj.castShadow = casts && !material.transparent
  obj.receiveShadow = true
  parent.add(obj)
  return obj
}
// Physical room signs remain part of the model when floating UI labels are hidden.
export function nameplate(
  parent: T.Object3D,
  text: string,
  code: string,
  at: XYZ,
  turn: number,
  width = 1.36,
) {
  if (typeof document === 'undefined') return
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 140
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#f3f3ed'
  ctx.fillRect(0, 0, 768, 140)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#737d76'
  ctx.fillRect(0, 0, 168, 140)
  ctx.fillStyle = '#fcfcf6'
  ctx.font = 'bold 55px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(code, 84, 72)
  ctx.fillStyle = '#505853'
  ctx.font = 'bold 52px Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText(text, 195, 73, 547)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const label = mesh(
    parent,
    new T.PlaneGeometry(width, (width * 140) / 768),
    new T.MeshLambertMaterial({ map }),
    false,
  )
  label.position.set(...at)
  label.rotation.set(Math.PI / 2, 0, turn, 'ZXY')
}
export function disc(
  parent: T.Object3D,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  n = 96,
) {
  const obj = mesh(parent, new T.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2), material)
  obj.position.set(x, y, z - h / 2)
  return obj
}
export function ring(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  h: number,
  offsetX = 0,
  offsetY = 0,
) {
  const shape = new T.Shape()
  shape.absarc(0, 0, r, 0, TAU, false)
  const hole = new T.Path()
  hole.absarc(offsetX, offsetY, r - t, 0, TAU, true)
  shape.holes.push(hole)
  const geo = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 64 })
  const obj = mesh(parent, geo, mat)
  obj.position.set(x, y, z - h)
  return obj
}
// End the inner and outer arcs on the same two jamb planes, leaving north and south clear.
export function splitRing(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  h: number,
  halfWidth: number,
) {
  if (
    ![x, y, z, r, t, h, halfWidth].every(Number.isFinite) ||
    t <= 0 ||
    t >= r ||
    h <= 0 ||
    halfWidth < 0 ||
    halfWidth > r - t
  )
    throw new RangeError('Invalid split ring dimensions')
  const shape = new T.Shape()
  const outer = Math.acos(halfWidth / r),
    inner = Math.acos(halfWidth / (r - t))
  shape.absarc(0, 0, r, -outer, outer, false)
  shape.absarc(0, 0, r - t, inner, -inner, true)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 64 })
  for (const angle of [0, Math.PI]) {
    const side = mesh(parent, geo, mat)
    side.position.set(x, y, z - h)
    side.rotation.z = angle
  }
}

export function tube(parent: T.Object3D, mat: T.Material, points: XYZ[], radius: number) {
  const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
  return mesh(
    parent,
    new T.TubeGeometry(curve, Math.max(14, points.length * 3), radius, 7, false),
    mat,
  )
}
export function skin(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
) {
  const obj = mesh(parent, new T.CylinderGeometry(r, r, h, 128, 1, true).rotateX(Math.PI / 2), mat)
  obj.position.set(x, y, z + h / 2)
  return obj
}
const box = new T.BoxGeometry()
const pole = new T.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2)
const taper = new T.CylinderGeometry(0.55, 1, 1, 7).rotateX(Math.PI / 2)
const ball = new T.SphereGeometry(1, 12, 8)
const leaf = new T.IcosahedronGeometry(1, 1)
const flake = new T.OctahedronGeometry(1, 0)
const axis = new T.Vector3(0, 0, 1)
const dummy = new T.Object3D()
type Item = { shape: T.BufferGeometry; mat: T.Material; matrices: T.Matrix4[] }
// Group repeated columns, rails, trees and entourage into a handful of GPU draws.
export class Batch {
  items = new Map<string, Item>()
  constructor(public parent: T.Object3D) {}
  private add(
    shape: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rot: number | T.Quaternion = 0,
  ) {
    const key = shape.id + '-' + mat.uuid
    let item = this.items.get(key)
    if (!item) {
      item = { shape, mat, matrices: [] }
      this.items.set(key, item)
    }
    dummy.position.set(x, y, z)
    if (typeof rot === 'number') dummy.rotation.set(0, 0, rot)
    else dummy.quaternion.copy(rot)
    dummy.scale.set(w, d, h)
    dummy.updateMatrix()
    item.matrices.push(dummy.matrix.clone())
  }
  box(m: T.Material, x: number, y: number, z: number, w: number, d: number, h: number, a = 0) {
    this.add(box, m, x, y, z, w, d, h, a)
  }
  ellipsoid(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    a = 0,
  ) {
    this.add(ball, m, x, y, z, w, d, h, a)
  }
  leaves(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    a: number,
    low = false,
  ) {
    this.add(low ? flake : leaf, m, x, y, z, w, d, h, a)
  }
  rod(m: T.Material, a: XYZ, b: XYZ, r: number, tapered = false) {
    const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = v.length()
    this.add(
      tapered ? taper : pole,
      m,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      r,
      length,
      new T.Quaternion().setFromUnitVectors(axis, v.normalize()),
    )
  }
  post(m: T.Material, x: number, y: number, z: number, r: number, h: number) {
    this.add(pole, m, x, y, z + h / 2, r, r, h)
  }
  finish() {
    for (const { shape, mat, matrices } of this.items.values()) {
      const inst = new T.InstancedMesh(shape, mat, matrices.length)
      matrices.forEach((m, i) => inst.setMatrixAt(i, m))
      inst.castShadow = !mat.transparent
      inst.receiveShadow = true
      this.parent.add(inst)
    }
    this.items.clear()
  }
}
