import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, Vector3,
} from 'three'
import { explodedLevels, viewDistanceToleranceM, type View } from '@aesircodeworks/eco-campus/view'
import type { Part } from './geometry'

// Match Three.js draw ranges and material groups before generating any
// section lines. Invisible picking planes have geometry but no visible surface.
function* visibleSurfaces(parts: readonly Part[]) {
  for (const part of parts) {
    const { geometry, material } = part.mesh
    const { start, count } = geometry.drawRange
    const end = Math.min(geometry.index?.count ?? geometry.getAttribute('position').count, start + count)
    if (!Array.isArray(material)) {
      if (material.visible) yield { part, material, start, end }
      continue
    }
    for (const group of geometry.groups) {
      const source = material[group.materialIndex ?? 0]
      if (!source?.visible) continue
      yield {
        part, material: source,
        start: Math.max(start, group.start),
        end: Math.min(end, group.start + group.count),
      }
    }
  }
}

// Intersect the actual drawable triangles, including replicated furniture.
// Clipping here also keeps the discarded geometry out of bounds and shadows.
function cut(parts: readonly Part[], z: number) {
  const clay = new MeshStandardMaterial({ color: 0xf8f9f6, side: DoubleSide })
  const lines: number[] = []
  const result: Part[] = []
  const world = new Matrix4()
  const tolerance = viewDistanceToleranceM
  for (const { part, material, start, end } of visibleSurfaces(parts)) {
    const { mesh } = part
    const g = mesh.geometry
    const attr = g.getAttribute('position')
    const faces: number[] = []
    const vertex = (index: number) => {
      const v = new Vector3().fromBufferAttribute(attr, g.index?.getX(index) ?? index).applyMatrix4(world)
      if (Math.abs(v.y - z) <= tolerance) v.y = z
      return v
    }
    const count = mesh instanceof InstancedMesh ? mesh.count : 1
    for (let i = 0; i < count; i++) {
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(i, world)
        world.premultiply(mesh.matrixWorld)
      } else world.copy(mesh.matrixWorld)
      for (let k = start; k + 2 < end; k += 3) {
        const triangle = [vertex(k), vertex(k + 1), vertex(k + 2)]
        const polygon: Vector3[] = []
        const intersections: Vector3[] = []
        for (let j = 0; j < 3; j++) {
          const a = triangle[j], b = triangle[(j + 1) % 3]
          if (a.y <= z) polygon.push(a)
          if (a.y === z) intersections.push(a)
          if ((a.y - z) * (b.y - z) < 0) {
            const cross = a.clone().lerp(b, (z - a.y) / (b.y - a.y))
            cross.y = z
            polygon.push(cross)
            intersections.push(cross)
          }
        }
        if (intersections.length === 2 && triangle.some((p) => p.y < z)) {
          for (const p of intersections) lines.push(p.x, z, p.z)
        }
        for (let j = 2; j < polygon.length; j++) {
          for (const p of [polygon[0], polygon[j - 1], polygon[j]]) faces.push(p.x, p.y, p.z)
        }
      }
    }
    if (!faces.length) continue
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(faces, 3))
    geometry.computeVertexNormals()
    // Borrow glazing from the model. Only the cut geometry and clay belong to this View.
    const clipped = new Mesh(geometry, material.transparent ? material : clay)
    clipped.castShadow = mesh.castShadow
    clipped.receiveShadow = mesh.receiveShadow
    result.push({ ...part, mesh: clipped })
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(lines, 3))
  const edges = new LineSegments(geometry, new LineBasicMaterial({ color: 0x344d43, depthTest: false }))
  edges.renderOrder = 100
  return {
    parts: result,
    edges,
    dispose() {
      for (const { mesh } of result) mesh.geometry.dispose()
      clay.dispose()
      geometry.dispose()
      edges.material.dispose()
    },
  }
}

export function presentation(parts: readonly Part[], view: View) {
  const r = view.representation
  if (r.kind === 'plan' && r.form === 'cut') return cut(parts, r.cutElevationM)
  if (r.kind !== 'exploded') return { parts, edges: undefined, dispose() {} }
  const offsets = new Map(explodedLevels(view.entityIdentifier, r.separationM)
    .map((l) => [l.identifier, l.displayOffsetM]))
  const displayed: Part[] = []
  const levels = new Set<string>()
  for (const part of parts) {
    // On a spanning stair the physical plate determines the display offset.
    const level = part.plate ?? part.owner.spatialAddress[3]
    const dy = offsets.get(level)
    if (dy === undefined) continue
    const copy = part.mesh.clone(false)
    copy.matrixWorld.copy(part.mesh.matrixWorld)
    copy.matrixWorld.elements[13] += dy
    displayed.push({ ...part, mesh: copy })
    levels.add(level)
  }
  if (levels.size !== offsets.size) throw Error('Missing independent Level geometry')
  return {
    parts: displayed,
    edges: undefined,
    dispose() {
      for (const { mesh } of displayed) if (mesh instanceof InstancedMesh) mesh.dispose()
    },
  }
}
