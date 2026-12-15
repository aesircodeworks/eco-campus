import { Group, Mesh, InstancedMesh, CylinderGeometry, Matrix4, type Object3D } from 'three'
import { buildings, plates } from '../core/site.js'
import { clay } from '../materials/white/index.js'
import type { Position } from '../spatial/world.js'

export type RenderOptions = {
  /** P03.12 design option. The P03.11 model remains the default. */
  safetyStudy?: boolean
  omit?: readonly ('pavilions' | 'groves' | 'people' | 'dome')[]
  distantMassing?: boolean
  /** Leave both D01 base rings open between the existing portal jambs for MP-X02. */
  openDomeSills?: boolean
}
export type FocusOptions = { detailDistance?: number; farDistance?: number; floorRadius?: number }

/** Counts geometry submissions before renderer frustum, material passes and shadows. */
export function sceneCost(root: Group, visibleOnly = true) {
  const buffers = new Set<ArrayBufferLike>()
  const materials = new Set()
  let meshes = 0,
    instances = 0,
    triangles = 0
  function add(object: Object3D) {
    if (!(object instanceof Mesh)) return
    const g = object.geometry
    const count = object instanceof InstancedMesh ? object.count : 1
    if (!count) return
    meshes++
    instances += count
    triangles += (count * (g.index?.count ?? g.attributes.position.count)) / 3
    if (object instanceof InstancedMesh) buffers.add(object.instanceMatrix.array.buffer)
    if (g.index) buffers.add(g.index.array.buffer)
    for (const key of Object.keys(g.attributes)) buffers.add(g.getAttribute(key).array.buffer)
    for (const mat of Array.isArray(object.material) ? object.material : [object.material])
      materials.add(mat)
  }
  if (visibleOnly) root.traverseVisible(add)
  else root.traverse(add)
  return {
    meshes,
    instances,
    triangles: Math.round(triangles),
    materials: materials.size,
    bufferBytes: [...buffers].reduce((n, b) => n + b.byteLength, 0),
  }
}

export function rendering(root: Group, exterior: Group, levels: Group[], options: RenderOptions) {
  const targets = buildings
    .filter((b) => b.id !== 'B01' && b.id !== 'B06' && b.id.startsWith('B'))
    .flatMap((b) => {
      const node = exterior.children.find((x) => x.name === b.id)
      return node ? [{ node, b }] : []
    })
  // One optional instance batch shared by the distant buildings.
  const proxies =
    options.distantMassing && targets.length
      ? new InstancedMesh(
          new CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2),
          clay,
          targets.length,
        )
      : null
  if (proxies) {
    proxies.name = 'Distant massing'
    proxies.castShadow = proxies.receiveShadow = true
    proxies.visible = false
    proxies.count = 0
    exterior.add(proxies)
  }
  // Focus compacts the instance buffer on every call. Keep the same order
  // for hit resolution instead of using the original building indices.
  const proxyIds: string[] = []
  const matrix = new Matrix4()
  let hidden = new Set<Object3D>()
  // Compare the final selection. Identical focus calls should not invalidate
  // shadow maps, even though a pavilion can switch from proxy to fully culled.
  function apply(next: Set<Object3D>, massing: typeof targets) {
    let changed = false
    for (const node of hidden) {
      if (next.has(node)) continue
      node.visible = true
      changed = true
    }
    for (const node of next) {
      if (!node.visible) continue
      node.visible = false
      changed = true
    }
    hidden = next
    if (
      proxies &&
      (massing.length !== proxyIds.length || massing.some(({ b }, i) => b.id !== proxyIds[i]))
    ) {
      changed = true
      proxyIds.length = 0
      for (const { b } of massing) {
        matrix.makeScale(b.radius, b.radius, b.top_z - b.base_z)
        matrix.setPosition(b.x, b.y, (b.top_z + b.base_z) / 2)
        proxies.setMatrixAt(proxyIds.length, matrix)
        proxyIds.push(b.id)
      }
      proxies.count = proxyIds.length
      proxies.visible = proxies.count > 0
      proxies.instanceMatrix.needsUpdate = true
      proxies.computeBoundingSphere()
    }
    return changed
  }
  function reset() {
    if (!hidden.size && !proxyIds.length) return false
    return apply(new Set(), [])
  }
  function focus(
    at: Position,
    { detailDistance = 35, farDistance = Infinity, floorRadius = Infinity }: FocusOptions = {},
  ) {
    if (
      ![at.x, at.y, at.z].every(Number.isFinite) ||
      ![detailDistance, farDistance, floorRadius].every((n) => typeof n === 'number' && n >= 0)
    )
      throw new RangeError('Invalid visibility bounds')
    // Isolated and study modes own their selection. Only campus and walk
    // show the exterior context and support distance culling.
    if (!exterior.visible) return reset()
    const next = new Set<Object3D>()
    const massing: typeof targets = []
    for (const target of targets) {
      const { node, b } = target
      if (!node.visible && !hidden.has(node)) continue
      const distance = Math.hypot(at.x - b.x, at.y - b.y) - b.radius
      if (distance > farDistance) next.add(node)
      else if (proxies && distance > detailDistance && b.top_z > 0) {
        next.add(node)
        massing.push(target)
      }
    }
    if (floorRadius !== Infinity) {
      const nearest = plates.reduce(
        (best, p, i) => (Math.abs(p.z - at.z) < Math.abs(plates[best].z - at.z) ? i : best),
        0,
      )
      const { center, radius, opening_center, opening_radius } = plates[nearest]
      if (
        Math.hypot(at.x - center[0], at.y - center[1]) <= radius &&
        Math.hypot(at.x - opening_center[0], at.y - opening_center[1]) >= opening_radius
      ) {
        levels.forEach((node, i) => {
          if ((node.visible || hidden.has(node)) && Math.abs(i - nearest) > floorRadius)
            next.add(node)
        })
      }
    }
    return apply(next, massing)
  }
  return {
    api: { focus, reset, stats: (visibleOnly = true) => sceneCost(root, visibleOnly) },
    proxies,
    proxyIds,
  }
}
