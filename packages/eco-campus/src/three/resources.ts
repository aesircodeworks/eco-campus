import { InstancedMesh, Line, Mesh, Points, Texture, type Group, type Material } from 'three'

type Resource = { dispose(): void }
const references = new WeakMap<Resource, number>()

// The white palette and primitive geometries are reused by concurrent campuses.
// Capture only resources created with this model, never children attached later by a host.
export function retainResources(root: Group, alternateMaterials: readonly Material[] = []) {
  const owned = new Set<Resource>()
  function retainMaterial(material: Material) {
    if (owned.has(material)) return
    owned.add(material)
    for (const value of Object.values(material)) if (value instanceof Texture) owned.add(value)
  }
  for (const material of alternateMaterials) retainMaterial(material)
  root.traverse((node) => {
    if (!(node instanceof Mesh || node instanceof Line || node instanceof Points)) return
    if (node instanceof InstancedMesh) owned.add(node)
    owned.add(node.geometry)
    if (Array.isArray(node.material)) node.material.forEach(retainMaterial)
    else retainMaterial(node.material)
  })
  for (const item of owned) references.set(item, (references.get(item) ?? 0) + 1)
  return () => {
    root.removeFromParent()
    for (const item of owned) {
      const count = references.get(item)!
      if (count > 1) references.set(item, count - 1)
      else {
        references.delete(item)
        item.dispose()
      }
    }
    owned.clear()
  }
}
