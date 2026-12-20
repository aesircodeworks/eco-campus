import { Box3, InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three'
import type { Point, XYZ } from '../../../core/site.js'

type Face = { vertices: XYZ[]; label: string; low: number; high: number }
type Hit = { distance: number; at: Point; obstacle: Point }
export type Limit = Hit & { component: string }
export type Sweep = { side: Limit; overhead: Limit | null }

function clip(vertices: XYZ[], height: number) {
  const out: XYZ[] = []
  let a = vertices[vertices.length - 1]
  for (const b of vertices) {
    // A vertex on the plane is already emitted as an endpoint. Interpolating
    // it again creates a zero-length edge that breaks face containment.
    if ((a[2] < height && b[2] > height) || (a[2] > height && b[2] < height)) {
      const t = (height - a[2]) / (b[2] - a[2])
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, height])
    }
    if (b[2] <= height) out.push(b)
    a = b
  }
  return out
}

// Minimum XY separation between a complete segment and a convex projected
// face. Include edge crossings, face interiors and vertical (degenerate) faces.
export function nearest(a: Point, b: Point, vertices: XYZ[], max: number): Hit | null {
  let best = max * max,
    hit: Hit | null = null
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  const length2 = dx * dx + dy * dy
  let insidePositive = true,
    insideNegative = true
  function consider(t: number, x: number, y: number) {
    const u = a[0] + t * dx,
      v = a[1] + t * dy
    const d = (x - u) ** 2 + (y - v) ** 2
    if (d < best) {
      best = d
      hit = { distance: Math.sqrt(d), at: [u, v], obstacle: [x, y] }
    }
  }
  let p = vertices[vertices.length - 1]
  for (const q of vertices) {
    const ex = q[0] - p[0],
      ey = q[1] - p[1],
      edge2 = ex * ex + ey * ey
    const ux = a[0] - p[0],
      uy = a[1] - p[1]
    const cross = ux * ey - uy * ex
    if (cross <= 0) insidePositive = false
    if (cross >= 0) insideNegative = false
    const det = dx * ey - dy * ex
    if (det !== 0) {
      const t = -cross / det,
        s = (dx * uy - dy * ux) / det
      if (t >= 0 && t <= 1 && s >= 0 && s <= 1) {
        const at: Point = [a[0] + t * dx, a[1] + t * dy]
        return { distance: 0, at, obstacle: at }
      }
    }
    if (edge2) {
      for (let t = 0; t <= 1; t++) {
        const s = Math.min(1, Math.max(0, ((ux + t * dx) * ex + (uy + t * dy) * ey) / edge2))
        consider(t, p[0] + s * ex, p[1] + s * ey)
      }
    }
    consider(length2 ? Math.min(1, Math.max(0, -(ux * dx + uy * dy) / length2)) : 0, p[0], p[1])
    p = q
  }
  return insidePositive || insideNegative ? { distance: 0, at: a, obstacle: a } : hit
}

// One-metre broad phase. All coordinates are local to the study, even when
// the displayed model has been moved into the viewer's Y-up frame.
export function sweepIndex(bound = 1.6) {
  const cells = new Map<string, Face[]>()
  function visit(points: (Point | XYZ)[], pad: number, fn: (key: string) => void) {
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1])
    for (let x = Math.floor(Math.min(...xs) - pad); x <= Math.floor(Math.max(...xs) + pad); x++)
      for (let y = Math.floor(Math.min(...ys) - pad); y <= Math.floor(Math.max(...ys) + pad); y++)
        fn(x + ',' + y)
  }
  function face(label: string, vertices: XYZ[]) {
    const z = vertices.map((p) => p[2])
    const f = { vertices, label, low: Math.min(...z), high: Math.max(...z) }
    // Exclude only floor finishes, the disc, seam markers and sill strips.
    if (f.high <= 0.02) return
    visit(vertices, 0, (key) => {
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push(f)
    })
  }
  function add(
    object: Object3D,
    name?: string,
    corridor?: {
      near: (box: Box3) => boolean
      grade: (x: number, y: number) => number
      gradeDetails: (name: string, tri: XYZ[]) => void
      floorFace?: (tri: XYZ[]) => void
    },
  ) {
    object.updateWorldMatrix(true, true)
    const m = new Matrix4(),
      p = new Vector3()
    const bounds = new Box3()
    object.traverseVisible((node) => {
      if (!(node instanceof Mesh)) return
      if (corridor && !node.geometry.boundingBox) node.geometry.computeBoundingBox()
      const {
        index,
        attributes: { position },
      } = node.geometry
      const count = node instanceof InstancedMesh ? node.count : 1
      for (let n = 0; n < count; n++) {
        if (node instanceof InstancedMesh) node.getMatrixAt(n, m)
        else m.identity()
        m.premultiply(node.matrixWorld)
        if (corridor && !corridor.near(bounds.copy(node.geometry.boundingBox!).applyMatrix4(m)))
          continue
        const points: XYZ[] = Array.from({ length: position.count }, (_, i) => {
          p.fromBufferAttribute(position, i).applyMatrix4(m)
          if (corridor) p.z -= corridor.grade(p.x, p.y)
          return p.toArray()
        })
        const at = (i: number) => points[index ? index.getX(i) : i]
        for (let i = 0; i < (index?.count ?? position.count); i += 3) {
          const tri = [at(i), at(i + 1), at(i + 2)]
          const label = name ?? (node.name || node.parent?.name || 'Mesh')
          if (corridor) {
            if (!corridor.near(bounds.setFromArray(tri.flat()))) continue
            // Include the finished deck in the support test even when
            // it lies below the interior floor-finish exclusion band.
            if (tri.every((v) => Math.abs(v[2]) <= 0.1)) corridor.floorFace?.(tri)
            if (tri.every((v) => v[2] <= 0.0001)) continue
            if (tri.every((v) => v[2] <= 0.1)) {
              corridor.gradeDetails(label, tri)
              continue
            }
          }
          face(label, tri)
        }
      }
    })
  }
  function measure(a: Point, b: Point, radius: number, height: number, ignore?: string): Sweep {
    const candidates = new Set<Face>()
    let side: Limit = { distance: bound, at: a, obstacle: a, component: 'Study width limit' }
    let overhead: Limit | null = null
    visit([a, b], bound, (key) => {
      for (const f of cells.get(key) ?? []) candidates.add(f)
    })
    for (const { vertices, label, low, high } of candidates) {
      if (label === ignore) continue
      if (low <= height && side.distance > 0) {
        const h = nearest(a, b, high <= height ? vertices : clip(vertices, height), side.distance)
        if (h) side = { ...h, component: label }
      }
      // The first Z whose clipped face intersects the horizontal capsule.
      // This also detects sloping surfaces and obstructions between ray samples.
      if (low >= (overhead?.distance ?? Infinity)) continue
      let h = nearest(a, b, vertices, radius + 1e-9)
      if (!h) continue
      let lo = low,
        hi = high
      while (hi - lo > 0.00001) {
        const mid = (lo + hi) / 2
        const test = nearest(a, b, clip(vertices, mid), radius + 1e-9)
        if (test) {
          hi = mid
          h = test
        } else lo = mid
      }
      if (hi < (overhead?.distance ?? Infinity)) overhead = { ...h, distance: hi, component: label }
    }
    return { side, overhead }
  }
  return { add, face, measure }
}
