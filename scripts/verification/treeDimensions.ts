import * as T from 'three'
import { site } from '@aesircodeworks/eco-campus/core'

// Extrema of the as-modelled surfaces in EC-LOCAL, before the scene's Y-up
// rotation. Include every instance of gravel and stone in the bed check.
export function measureBotany(tree: T.Group, island: T.Object3D) {
  return [...tree.children, ...island.children.filter((c) => c.name)].map((part) => {
    let low = Infinity,
      high = -Infinity,
      radius = 0
    const point = new T.Vector3(),
      instance = new T.Matrix4()
    function visit(obj: T.Object3D, matrix: T.Matrix4) {
      obj.updateMatrix()
      const transform = matrix.clone().multiply(obj.matrix)
      if (obj instanceof T.Mesh) {
        const positions = obj.geometry.getAttribute('position')
        const count = obj instanceof T.InstancedMesh ? obj.count : 1
        for (let i = 0; i < count; i++) {
          if (obj instanceof T.InstancedMesh) obj.getMatrixAt(i, instance)
          else instance.identity()
          for (let j = 0; j < positions.count; j++) {
            point.fromBufferAttribute(positions, j).applyMatrix4(instance).applyMatrix4(transform)
            radius = Math.max(radius, Math.hypot(point.x, point.y))
            low = Math.min(low, point.z)
            high = Math.max(high, point.z)
          }
        }
      }
      for (const child of obj.children) visit(child, transform)
    }
    visit(part, new T.Matrix4())
    const crown = part.name === 'Crown branches' || part.name === 'Foliage'
    const limit = crown ? site.tree.crown_envelope_radius : site.tree.open_radius
    return {
      name: part.name === 'greenery' ? 'Understory and ferns' : part.name,
      low,
      high,
      radius,
      crown,
      limit,
    }
  })
}
