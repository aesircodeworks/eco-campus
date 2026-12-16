import { Box3, Ray, Triangle, Vector3, type BufferGeometry } from 'three'

// All distances in EC-LOCAL metres. Separating the axial distance from the
// radius also lets the schedule distinguish pipe contact from an insulation hit.
const v = () => new Vector3()
const dir = v(),
  edge = v(),
  diff = v(),
  u = v(),
  w = v(),
  tmp = v(),
  ray = new Ray()
export function segmentDistance(a: Vector3, b: Vector3, c: Vector3, d: Vector3, hit: Vector3) {
  dir.subVectors(b, a)
  edge.subVectors(d, c)
  diff.subVectors(a, c)
  const aa = dir.lengthSq(),
    bb = dir.dot(edge),
    cc = edge.lengthSq(),
    dd = dir.dot(diff),
    ee = edge.dot(diff)
  const clamp = (n: number) => Math.min(1, Math.max(0, n))
  const det = aa * cc - bb * bb
  let s = det > 1e-18 ? clamp((bb * ee - cc * dd) / det) : 0
  const t = cc > 1e-16 ? clamp((bb * s + ee) / cc) : 0
  s = aa > 1e-16 ? clamp((bb * t - dd) / aa) : 0
  hit.copy(a).addScaledVector(dir, s)
  return hit.distanceTo(tmp.copy(c).addScaledVector(edge, t))
}
export function triangleDistance(a: Vector3, b: Vector3, t: Triangle, hit: Vector3) {
  ray.origin.copy(a)
  ray.direction.subVectors(b, a).normalize()
  if (
    ray.intersectTriangle(t.a, t.b, t.c, false, u) &&
    u.distanceToSquared(a) <= b.distanceToSquared(a) + 1e-12
  ) {
    hit.copy(u)
    return 0
  }
  let best = Infinity
  for (const p of [a, b]) {
    const d = t.closestPointToPoint(p, u).distanceTo(p)
    if (d < best) {
      best = d
      hit.copy(p)
    }
  }
  for (const [c, d] of [
    [t.a, t.b],
    [t.b, t.c],
    [t.c, t.a],
  ]) {
    const gap = segmentDistance(a, b, c, d, w)
    if (gap < best) {
      best = gap
      hit.copy(w)
    }
  }
  return best
}
type Face = { bounds: Box3; t: Triangle }
type Node = { bounds: Box3; left?: Node; right?: Node; faces?: Face[] }
function spatial(faces: Face[]): Node {
  const bounds = new Box3()
  for (const face of faces) bounds.union(face.bounds)
  if (faces.length <= 10) return { bounds, faces }
  const { x, y, z } = bounds.getSize(v())
  const k = x > y && x > z ? 'x' : y > z ? 'y' : 'z'
  faces.sort((a, b) => a.bounds.min[k] + a.bounds.max[k] - b.bounds.min[k] - b.bounds.max[k])
  const half = faces.length >> 1
  return { bounds, left: spatial(faces.slice(0, half)), right: spatial(faces.slice(half)) }
}
export function surface(geometry: BufferGeometry, z: number) {
  const positions = geometry.getAttribute('position'),
    indices = geometry.index
  const vertex = (i: number) => {
    const p = v().fromBufferAttribute(positions, indices ? indices.getX(i) : i)
    p.z += z
    return p
  }
  const faces: Face[] = []
  for (let j = 0; j < (indices?.count ?? positions.count); j += 3) {
    const t = new Triangle(vertex(j), vertex(j + 1), vertex(j + 2))
    if (t.getArea() > 1e-12) faces.push({ t, bounds: new Box3().setFromPoints([t.a, t.b, t.c]) })
  }
  return spatial(faces)
}
const test = new Box3(),
  local = v()
export function contact(node: Node, a: Vector3, b: Vector3, radius: number) {
  test.makeEmpty().expandByPoint(a).expandByPoint(b).expandByScalar(radius)
  if (!test.intersectsBox(node.bounds)) return
  let best = Infinity
  const at = v()
  function visit(n: Node) {
    if (!test.intersectsBox(n.bounds) || best === 0) return
    if (n.faces) {
      for (const { t, bounds } of n.faces) {
        if (!test.intersectsBox(bounds)) continue
        const d = triangleDistance(a, b, t, local)
        if (d < best) {
          best = d
          at.copy(local)
        }
      }
    } else {
      visit(n.left!)
      visit(n.right!)
    }
  }
  visit(node)
  if (best <= radius + 1e-7) return { at, distance: best }
  if (contains(node, a)) return { at: a.clone(), distance: 0 }
}

// Signed crossings preserve the interior of overlapping closed solids.
// Coalesce hits on triangle seams, cancelling opposite faces at shared ends.
function contains(node: Node, point: Vector3) {
  if (!node.bounds.containsPoint(point)) return false
  ray.set(point, dir.set(0.347, 0.181, 1).normalize())
  const enters = new Set<number>(),
    exits = new Set<number>()
  function visit(n: Node) {
    if (!ray.intersectsBox(n.bounds)) return
    if (n.faces) {
      for (const { t } of n.faces) {
        if (!ray.intersectTriangle(t.a, t.b, t.c, false, u)) continue
        const crossings = t.getNormal(tmp).dot(ray.direction) > 0 ? exits : enters
        crossings.add(Math.round(point.distanceTo(u) * 1e7))
      }
    } else {
      visit(n.left!)
      visit(n.right!)
    }
  }
  visit(node)
  return exits.size !== enters.size
}

const transformed = new Triangle()
export function inReserve(
  node: Node,
  world: Box3,
  localBox: Box3,
  transform: import('three').Matrix4,
): boolean {
  if (!world.intersectsBox(node.bounds)) return false
  function intersects(n: Node): boolean {
    if (!world.intersectsBox(n.bounds)) return false
    if (!n.faces) return intersects(n.left!) || intersects(n.right!)
    for (const { t, bounds } of n.faces) {
      if (!world.intersectsBox(bounds)) continue
      transformed.a.copy(t.a).applyMatrix4(transform)
      transformed.b.copy(t.b).applyMatrix4(transform)
      transformed.c.copy(t.c).applyMatrix4(transform)
      if (localBox.intersectsTriangle(transformed)) return true
    }
    return false
  }
  return intersects(node) || contains(node, world.getCenter(local))
}
