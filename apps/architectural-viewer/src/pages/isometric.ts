import { Box3, BufferGeometry, InstancedMesh, Matrix4, OrthographicCamera, Vector3 } from 'three'
import type { Part } from './geometry'

// EC-LOCAL +X east, +Y north, +Z up becomes east, up, south in Three.js.
// Isometric SE is exactly equidistant along these three axes.
const direction = new Vector3(1, 1, 1).normalize()
const rotation = new Matrix4().lookAt(direction, new Vector3(), new Vector3(0, 1, 0))

// Bounds must come from actual drawable surfaces. Exclude unreferenced vertices,
// zero-area faces and unused instance slots. Many batches share one primitive.
const surfaces = new WeakMap<BufferGeometry, Uint32Array>()
function vertices(g: BufferGeometry) {
  const cached = surfaces.get(g)
  if (cached) return cached
  const p = g.getAttribute('position')
  const ids = new Set<number>()
  const end = Math.min(g.index?.count ?? p.count, g.drawRange.start + g.drawRange.count)
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  const at = (i: number) => (g.index ? g.index.getX(i) : i)
  for (let i = g.drawRange.start; i + 2 < end; i += 3) {
    const u = at(i),
      v = at(i + 1),
      w = at(i + 2)
    a.fromBufferAttribute(p, u)
    b.fromBufferAttribute(p, v).sub(a)
    c.fromBufferAttribute(p, w).sub(a)
    if (!b.cross(c).lengthSq()) continue
    ids.add(u).add(v).add(w)
  }
  const result = Uint32Array.from(ids)
  surfaces.set(g, result)
  return result
}

export function measure(parts: readonly Part[], orientation = rotation) {
  const toCamera = orientation.clone().transpose()
  const image = new Box3(),
    bounds = new Box3()
  const point = new Vector3(),
    matrix = new Matrix4()
  for (const { mesh } of parts) {
    const ids = vertices(mesh.geometry)
    const attribute = mesh.geometry.getAttribute('position')
    const count = mesh instanceof InstancedMesh ? mesh.count : 1
    for (let i = 0; i < count; i++) {
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(i, matrix)
        matrix.premultiply(mesh.matrixWorld)
      } else matrix.copy(mesh.matrixWorld)
      for (const id of ids) {
        point.fromBufferAttribute(attribute, id).applyMatrix4(matrix)
        bounds.expandByPoint(point)
        image.expandByPoint(point.applyMatrix4(toCamera))
      }
    }
  }
  const size = image.getSize(new Vector3())
  if (!Number.isFinite(size.length()) || size.x <= 0 || size.y <= 0) return
  return { size, focus: image.getCenter(new Vector3()).applyMatrix4(orientation), bounds }
}

export type Extent = NonNullable<ReturnType<typeof measure>>
export function isometricCamera({ size, focus }: Extent, width: number, height: number) {
  if (!(width > 0 && height > 0)) throw RangeError('Empty viewport')
  const ratio = width / height
  const half = Math.max(size.x / ratio, size.y) * 0.56
  const distance = size.length()
  const camera = new OrthographicCamera(
    -ratio * half,
    ratio * half,
    half,
    -half,
    distance * 0.25,
    distance * 1.75,
  )
  camera.position.copy(focus).addScaledVector(direction, distance)
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  return camera
}
