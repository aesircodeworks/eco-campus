import * as T from 'three'
import { plates } from '../../core/site.js'
import { group, mesh, porcelain, ring } from '../../three/primitives.js'
import { curveSegments, plateOpenings } from '../buildings/B01/structure.js'
import { slabDepth } from './members.js'
import { stair } from '../../spatial/collision/layout.js'

// Reuse just the features that continue through the cut. The selected floor
// still owns every visible room, the picking surface and the cast shadows.
export function openingView(
  root: T.Group,
  levels: T.Group[],
  garden: T.Group,
  trunk: T.Group,
  backdrop: T.Mesh<T.BufferGeometry, T.Material>,
) {
  const view = group(root, 'Opening depth')
  const flight = levels[0].getObjectByName('stair')!.clone()
  flight.getObjectByName('Upper landing section')!.removeFromParent()
  const tree = trunk.clone()
  for (const section of tree.children) section.getObjectByName('End grain')!.removeFromParent()
  view.add(flight, garden.clone(), tree)
  const rims = plates.slice(0, -1).map((plate, i) => {
    const rim = levels[i].getObjectByName('Atrium rim')!.clone()
    // Reuse the atrium posts with their capitals, and only the inner face of the slab.
    rim.add(levels[i].getObjectByName('structure')!.clone())
    const radius = stair.inner
    ring(rim, porcelain, 0, 0, 0, radius, radius - plate.opening_radius, slabDepth(i))
    rim.position.z = plate.z
    view.add(rim)
    return rim
  })

  // Clip to the projected openings even at grazing angles. Moving the studio
  // plane down would expose the whole assembly around the outside of the plate.
  const materials = new Map<T.Material, T.Material>()
  view.traverse((object) => {
    if (!(object instanceof T.Mesh)) return
    object.castShadow = false
    const source = object.material
    if (!materials.has(source)) {
      const copy = source.clone()
      copy.stencilWrite = true
      copy.stencilRef = 1
      copy.stencilFunc = T.EqualStencilFunc
      materials.set(source, copy)
    }
    object.material = materials.get(source)!
  })
  const mask = mesh(
    view,
    new T.ShapeGeometry(plateOpenings(1), curveSegments),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: T.AlwaysStencilFunc,
      stencilZPass: T.ReplaceStencilOp,
    }),
    false,
  )
  mask.name = 'Atrium and stair openings'
  mask.renderOrder = -100
  backdrop.material.stencilRef = 1
  backdrop.material.stencilFunc = T.NotEqualStencilFunc

  function sync(enabled: boolean, index: number, trees: boolean) {
    let changed = false
    const vis = (obj: T.Object3D, next: boolean) => {
      if (obj.visible !== next) {
        obj.visible = next
        changed = true
      }
    }
    // Lighting can install a per-campus material after this view is constructed.
    vis(view, enabled)
    backdrop.material.stencilWrite = enabled
    if (!enabled) return changed
    mask.position.z = plates[index].z
    flight.position.z = plates[index - 1].z
    vis(tree, trees)
    tree.children.forEach((segment, i) => vis(segment, i < index))
    rims.forEach((rim, i) => vis(rim, i < index))
    return changed
  }
  return { sync }
}
