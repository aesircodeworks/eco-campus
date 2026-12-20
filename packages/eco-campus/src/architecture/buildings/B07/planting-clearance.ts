import * as T from 'three'
import { polar, TAU, type Point, type XYZ } from '../../../core/site.js'
import { createPresentationDome, domePlan } from './index.js'
import { domeEquipment, domeImage } from './rig.js'
import { studyDomePresentation } from './presentation.js'
import { nearest } from './sweep.js'
import { createDomePlanting, gardenComponents } from './planting-model.js'

function faces(node: T.Object3D, visit: (tri: T.Triangle) => void) {
  const m = new T.Matrix4(),
    tri = new T.Triangle()
  const corners = [tri.a, tri.b, tri.c]
  node.traverse((child) => {
    if (!(child instanceof T.Mesh)) return
    const {
      index,
      attributes: { position },
    } = child.geometry
    const count = child instanceof T.InstancedMesh ? child.count : 1
    for (let i = 0; i < count; i++) {
      if (child instanceof T.InstancedMesh) child.getMatrixAt(i, m)
      else m.identity()
      m.premultiply(child.matrixWorld)
      for (let j = 0; j < (index?.count ?? position.count); j += 3) {
        for (let k = 0; k < 3; k++)
          corners[k]
            .fromBufferAttribute(position, index ? index.getX(j + k) : j + k)
            .applyMatrix4(m)
        visit(tri)
      }
    }
  })
}

const zero = new T.Vector3()
function shellLimit() {
  const dome = createPresentationDome()
  try {
    dome.root.position.set(0, 0, 0)
    dome.root.rotation.set(0, 0, 0)
    dome.root.updateMatrixWorld()
    let inner = Infinity
    const p = new T.Vector3()
    faces(dome.canopy, (t) => {
      inner = Math.min(inner, t.closestPointToPoint(zero, p).length())
    })
    return inner
  } finally {
    dome.dispose()
  }
}

const loop = Array.from({ length: 96 }, (_, i) => polar(0, 0, domePlan.pathOuter, (TAU * i) / 96))
const boundary = loop.map((a, i) => {
  const b = loop[(i + 1) % loop.length]
  return {
    a,
    b,
    left: Math.min(a[0], b[0]),
    right: Math.max(a[0], b[0]),
    low: Math.min(a[1], b[1]),
    high: Math.max(a[1], b[1]),
  }
})
const av = domeEquipment.map((p) => ({
  id: p.id,
  box: new T.Box3().setFromCenterAndSize(zero, new T.Vector3(...p.size)),
  matrix: new T.Matrix4()
    .makeRotationZ(p.angle)
    .setPosition(...p.at)
    .invert(),
  bounds: new T.Box3().setFromCenterAndSize(
    new T.Vector3(...p.at),
    new T.Vector3(Math.hypot(p.size[0], p.size[1]), Math.hypot(p.size[0], p.size[1]), p.size[2]),
  ),
}))

// Every garden part is outside the central disc. A triangle can meet the
// walk between vertices, so measure projected faces against all 96 edges.
// Also protect the full width of the E07 and opposing portal approaches.
function imageRays() {
  const segments = new Map<string, { name: string; from: XYZ; to: XYZ }>()
  for (const o of studyDomePresentation()) {
    for (const r of o.rays) {
      const name = r.sample.name
      const eye = o.layout + ' ' + o.id + ' / ' + name
      segments.set(eye, { name: eye, from: o.eye, to: r.sample.at })
      for (const b of r.beams)
        segments.set(b.id + name, { name: b.id + ' / ' + name, from: b.from, to: r.sample.at })
    }
  }
  return [...segments.values()].map(({ name, from, to }) => {
    const start = new T.Vector3(...from),
      end = new T.Vector3(...to)
    return {
      name,
      ray: new T.Ray(start, end.clone().sub(start).normalize()),
      length: start.distanceTo(end),
      bounds: new T.Box3().setFromPoints([start, end]),
    }
  })
}
function measure(node: T.Object3D, shell: number, segments: ReturnType<typeof imageRays>) {
  let walk = Infinity,
    approach = Infinity,
    outer = 0,
    height = 0,
    floor = Infinity
  let obstacle: Point = [0, 0],
    edge: Point = [0, 0]
  const equipment = new Set<string>()
  const bounds = new T.Box3(),
    local = new T.Triangle()
  const origin: Point = [0, 0]
  const paths = new Set<string>(),
    intersection = new T.Vector3()
  const partBounds = new T.Box3().setFromObject(node)
  const candidates = segments.filter(
    (s) => s.bounds.intersectsBox(partBounds) && s.ray.intersectsBox(partBounds),
  )
  // Each film facet stays within this angular step of its cell centre.
  // Use the inscribed radius, including the spherical cap's lower edge.
  const imageRadius = domeImage.shell * Math.cos(Math.PI / 96 + Math.acos(domeImage.spring) / 48)
  let support = 0
  faces(node, (tri) => {
    const points = [tri.a, tri.b, tri.c].map((v) => v.toArray())
    bounds.setFromPoints([tri.a, tri.b, tri.c])
    for (const [x, y, z] of points) {
      outer = Math.max(outer, Math.hypot(x, y, z))
      height = Math.max(height, z)
      const norm = Math.hypot(x, y, z),
        q = domeImage.spring
      support = Math.max(
        support,
        z >= q * norm ? norm : Math.hypot(x, y) * Math.sqrt(1 - q * q) + z * q,
      )
      approach = Math.min(approach, Math.abs(x) - domePlan.portal / 2)
    }
    const radial = nearest(origin, origin, points, floor)
    if (radial) floor = radial.distance
    for (const side of boundary) {
      if (
        bounds.min.x > side.right + walk ||
        bounds.max.x < side.left - walk ||
        bounds.min.y > side.high + walk ||
        bounds.max.y < side.low - walk
      )
        continue
      const hit = nearest(side.a, side.b, points, walk)
      if (hit) {
        walk = hit.distance
        obstacle = hit.obstacle
        edge = hit.at
      }
    }
    for (const s of candidates) {
      if (
        !paths.has(s.name) &&
        bounds.intersectsBox(s.bounds) &&
        s.ray.intersectTriangle(tri.a, tri.b, tri.c, false, intersection) &&
        intersection.distanceTo(s.ray.origin) <= s.length
      )
        paths.add(s.name)
    }
    if (bounds.max.z > 2.5)
      for (const part of av) {
        if (equipment.has(part.id) || !bounds.intersectsBox(part.bounds)) continue
        local.copy(tri)
        for (const v of [local.a, local.b, local.c]) v.applyMatrix4(part.matrix)
        if (part.box.intersectsTriangle(local)) equipment.add(part.id)
      }
  })
  // A component inside the polygon cannot be declared clear even if it
  // moved completely past an edge. Check the worst radial point as well.
  if (floor < domePlan.pathOuter * Math.cos(Math.PI / 96)) walk = 0
  return {
    walk,
    obstacle,
    edge,
    approach,
    height,
    shell: shell - outer,
    imageFloor: floor - domeImage.floor,
    imageShell: imageRadius - support,
    paths: [...paths],
    equipment: [...equipment],
  }
}

export function studyDomePlanting() {
  const shell = shellLimit()
  const segments = imageRays()
  return (['current', 'mature', 'maintained'] as const).flatMap((growth) => {
    const model = createDomePlanting(growth)
    try {
      model.root.updateMatrixWorld()
      return model.displays.map(({ bed, parts }) => {
        const rows = gardenComponents.map((component) => ({
          component,
          ...measure(parts[component], shell, segments),
        }))
        const limiting = rows.reduce((a, b) => (a.walk < b.walk ? a : b))
        return {
          growth,
          bed,
          rows,
          limiting,
          height: Math.max(rows[0].height, rows[1].height),
          shell,
        }
      })
    } finally {
      model.dispose()
    }
  })
}
export type PlantingReport = ReturnType<typeof studyDomePlanting>[number]
