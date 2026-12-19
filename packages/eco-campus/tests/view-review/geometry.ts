import { BufferGeometry, Matrix4, Mesh, InstancedMesh, Vector3 } from 'three'
import { bearing, type Evidence, type Plane } from '../../src/view/index.js'

type Face = [number, number, number]
type Island = { vertices: number[]; faces: Face[] }
const topology = new WeakMap<BufferGeometry, Island[]>()

// Weld exact duplicate positions across hard normals and UV seams. Components
// must share an edge, not just one vertex. No tolerance enters connectivity.
function islands(g: BufferGeometry) {
  const cached = topology.get(g)
  if (cached) return cached
  const p = g.getAttribute('position'),
    index = g.index,
    count = index?.count ?? p.count
  const welded = new Map<string, number>()
  const ids: number[] = []
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].join(',')
    const j = welded.get(key) ?? i
    ids.push(j)
    welded.set(key, j)
  }
  const vertex = (i: number) => ids[index ? index.getX(i) : i]
  const parent: number[] = [],
    edges = new Map<number, number>(),
    faces: Face[] = []
  function find(i: number): number {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const u = new Vector3(),
    v = new Vector3(),
    w = new Vector3()
  const end = Math.min(count, g.drawRange.start + g.drawRange.count)
  for (let i = g.drawRange.start; i + 2 < end; i += 3) {
    const a = vertex(i),
      b = vertex(i + 1),
      c = vertex(i + 2)
    u.fromBufferAttribute(p, a)
    v.fromBufferAttribute(p, b).sub(u)
    w.fromBufferAttribute(p, c).sub(u)
    if (v.cross(w).lengthSq() === 0) continue
    const n = faces.length
    faces.push([a, b, c])
    parent.push(n)
    for (const [x, y] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = Math.min(x, y) * p.count + Math.max(x, y)
      const previous = edges.get(key)
      if (previous === undefined) edges.set(key, n)
      else parent[find(previous)] = find(n)
    }
  }
  const groups = new Map<number, Face[]>()
  faces.forEach((face, i) => {
    const root = find(i)
    if (!groups.has(root)) groups.set(root, [])
    groups.get(root)!.push(face)
  })
  const result = [...groups.values()].map((faces) => ({
    faces,
    vertices: [...new Set(faces.flat())],
  }))
  topology.set(g, result)
  return result
}

export type Extent = [number, number]
export type Component = {
  vertices: Float64Array
  normals: Float64Array
  x: Extent
  y: Extent
  z: Extent
  faces: number
}

function range(data: Float64Array, k: number): Extent {
  let lo = Infinity,
    hi = -Infinity
  for (let i = k; i < data.length; i += 3) {
    lo = Math.min(lo, data[i])
    hi = Math.max(hi, data[i])
  }
  return [lo, hi]
}

// Retain double-precision EC-LOCAL positions. Never flatten Instances into a
// single component, even if they use exactly the same BufferGeometry.
export function components(
  mesh: Mesh,
  matrix: Matrix4,
  onUpward?: (a: Vector3, b: Vector3, c: Vector3) => void,
): Component[] {
  const g = mesh.geometry,
    p = g.getAttribute('position'),
    parts = islands(g)
  const local = new Matrix4(),
    transform = new Matrix4()
  const result: Component[] = [],
    temp = new Vector3(),
    ab = new Vector3(),
    ac = new Vector3()
  const coords = Array.from({ length: p.count }, () => new Vector3())
  for (let j = 0; j < (mesh instanceof InstancedMesh ? mesh.count : 1); j++) {
    if (mesh instanceof InstancedMesh) {
      mesh.getMatrixAt(j, local)
      transform.multiplyMatrices(matrix, local)
    } else transform.copy(matrix)
    if (!transform.elements.every(Number.isFinite)) throw Error('Non-finite transform')
    if (transform.determinant() === 0) continue
    for (let k = 0; k < p.count; k++) coords[k].fromBufferAttribute(p, k).applyMatrix4(transform)
    for (const part of parts) {
      const data = new Float64Array(part.vertices.length * 3),
        normals = new Float64Array(part.faces.length * 3)
      part.vertices.forEach((n, i) => coords[n].toArray(data, i * 3))
      part.faces.forEach(([a, b, c], i) => {
        temp
          .crossVectors(ab.subVectors(coords[b], coords[a]), ac.subVectors(coords[c], coords[a]))
          .toArray(normals, i * 3)
        if (onUpward && temp.z > 0) onUpward(coords[a], coords[b], coords[c])
      })
      if (!data.every(Number.isFinite) || !normals.every(Number.isFinite))
        throw Error('Non-finite geometry')
      result.push({
        vertices: data,
        normals,
        x: range(data, 0),
        y: range(data, 1),
        z: range(data, 2),
        faces: part.faces.length,
      })
    }
  }
  return result
}

export function crosses(
  components: Component[],
  { normal: [x, y, z], offset }: Plane,
  toleranceM: number,
) {
  if (!Number.isFinite(toleranceM) || toleranceM < 0) throw RangeError('Invalid distance tolerance')
  // For a mesh connected by nondegenerate triangle edges, vertices strictly
  // on both sides imply a positive-length intersection (including a shared
  // edge in the plane). Isolated point contacts cannot join the two sides.
  return components.some((part) => {
    let lo = Infinity,
      hi = -Infinity
    if (x === 1 && y === 0 && z === 0) [lo, hi] = part.x
    else if (y === 1 && x === 0 && z === 0) [lo, hi] = part.y
    else if (z === 1 && x === 0 && y === 0) [lo, hi] = part.z
    else {
      const a = part.vertices
      for (let i = 0; i < a.length; i += 3) {
        const d = a[i] * x + a[i + 1] * y + a[i + 2] * z
        lo = Math.min(lo, d)
        hi = Math.max(hi, d)
      }
    }
    return lo < offset - toleranceM && hi > offset + toleranceM
  })
}

// Positive area of a finite union is equivalent to at least one triangle
// with positive area. Use a determinant, never an area threshold in metres.
function hasArea(parts: Component[], x: number, y: number, z: number) {
  return parts.some(({ normals: n }) => {
    for (let i = 0; i < n.length; i += 3)
      if (n[i] * x + n[i + 1] * y + n[i + 2] * z !== 0) return true
    return false
  })
}
export function evidence(parts: Component[], toleranceM: number): Evidence {
  if (!parts.length) return {}
  return {
    nonempty: true,
    footprint: hasArea(parts, 0, 0, 1),
    silhouette: (deg) => hasArea(parts, ...bearing(deg), 0),
    crosses: (plane, t = toleranceM) => crosses(parts, plane, t),
  }
}
