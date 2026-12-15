import { Group, Mesh, InstancedMesh, CylinderGeometry, Matrix4, type Object3D } from 'three'
import { buildings, plates } from '../core/site.js'
import { clay } from '../materials/white/index.js'
import type { Position } from '../spatial/world.js'

export type RenderOptions = {
  omit?: readonly ('pavilions' | 'groves' | 'people' | 'dome')[]
  distantMassing?: boolean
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
    .filter((b) => b.id !== 'B01' && b.id.startsWith('B'))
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
    proxies.visible = false
    proxies.count = 0
    exterior.add(proxies)
  }
  // Focus compacts the instance buffer on every call. Keep the same order
  // for hit resolution instead of using the original building indices.
  const proxyIds: string[] = []
  const matrix = new Matrix4()
  const hidden = new Set<Object3D>()
  function hide(o: Object3D) {
    if (o.visible) {
      hidden.add(o)
      o.visible = false
    }
  }
  function reset() {
    for (const obj of hidden) obj.visible = true
    hidden.clear()
    proxyIds.length = 0
    if (proxies) {
      proxies.visible = false
      proxies.count = 0
    }
  }
  function focus(
    at: Position,
    { detailDistance = 35, farDistance = Infinity, floorRadius = Infinity }: FocusOptions = {},
  ) {
    if (
      !Number.isFinite(at.x + at.y + at.z) ||
      ![detailDistance, farDistance, floorRadius].every((n) => n >= 0)
    )
      throw new RangeError('Invalid visibility bounds')
    reset()
    for (const { node, b } of targets) {
      if (!node.visible) continue
      const distance = Math.hypot(at.x - b.x, at.y - b.y) - b.radius
      if (distance > farDistance) {
        hide(node)
        continue
      }
      if (!proxies || distance <= detailDistance || b.top_z <= 0) continue
      hide(node)
      matrix.makeScale(b.radius, b.radius, b.top_z - b.base_z)
      matrix.setPosition(b.x, b.y, (b.top_z + b.base_z) / 2)
      proxies.setMatrixAt(proxies.count++, matrix)
      proxyIds.push(b.id)
    }
    if (proxies && proxies.count) {
      proxies.visible = true
      proxies.instanceMatrix.needsUpdate = true
      proxies.computeBoundingSphere()
    }
    const nearest = plates.reduce(
      (best, p, i) => (Math.abs(p.z - at.z) < Math.abs(plates[best].z - at.z) ? i : best),
      0,
    )
    levels.forEach((node, i) => {
      if (Math.abs(i - nearest) > floorRadius) hide(node)
    })
  }
  return {
    api: { focus, reset, stats: (visibleOnly = true) => sceneCost(root, visibleOnly) },
    proxies,
    proxyIds,
  }
}
