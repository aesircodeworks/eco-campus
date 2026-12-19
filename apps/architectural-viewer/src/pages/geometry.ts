import { createCampus } from '@aesircodeworks/eco-campus'
import {
  facilityIdentities,
  siteIdentity,
  spatialIdentities,
  type SpatialIdentity,
} from '@aesircodeworks/eco-campus/core'
import { placeModel } from '@aesircodeworks/eco-campus/destination'
import { Group, Mesh, Object3D } from 'three'

export type Part = {
  mesh: Mesh
  owner: SpatialIdentity
  // The physical plate for a piece of a Space can differ from its parent Level.
  plate?: string
}

function ownerOf(node: Object3D, inherited: SpatialIdentity) {
  const address = node.userData.spatialAddress as string[] | undefined
  if (!address) return inherited
  const entity = spatialIdentities[address.at(-1)!]
  if (
    !entity ||
    entity.spatialAddress.join('/') !== address.join('/') ||
    entity.spatialAddress[2] !== inherited.spatialAddress[2]
  )
    throw Error('Invalid spatial tag on ' + node.name)
  return entity
}

// Build only the Facilities intersecting this branch of the spatial hierarchy.
// The Site index is also used for batch verification. Each model owns its
// resources until dispose(), including shared geometry and instanced buffers.
export function architecture(subject: SpatialIdentity = siteIdentity) {
  const index = new Map<string, Part[]>()
  const disposers: Array<() => void> = []
  function visit(node: Object3D, inherited: SpatialIdentity, plate?: string) {
    if (!node.visible) return
    const owner = ownerOf(node, inherited)
    if (node instanceof Mesh) {
      const part = { mesh: node, owner, plate }
      for (const id of owner.spatialAddress) {
        let list = index.get(id)
        if (!list) index.set(id, (list = []))
        list.push(part)
      }
    }
    for (const child of node.children) visit(child, owner, plate)
  }
  const root = new Group()
  root.rotation.x = -Math.PI / 2
  function dispose() {
    index.clear()
    for (const release of disposers.splice(0)) release()
    root.clear()
  }
  try {
    for (const facility of Object.values(facilityIdentities)) {
      const id = facility.identifier
      if (
        !subject.spatialAddress.includes(id) &&
        !facility.spatialAddress.includes(subject.identifier)
      )
        continue
      if (facility.legacyKey === 'B01') {
        const model = createCampus(
          { people: false },
          { safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'] },
        )
        disposers.push(model.dispose)
        // Already Y-up. Take the physical assemblies only, excluding the studio,
        // context massing, stencil copies, stair study and exploded overlays.
        model.root.updateMatrixWorld(true)
        for (const level of model.levels) visit(level, facility, level.userData.levelIdentifier)
        const island = model.root.getObjectByName('atrium')
        if (island) visit(island, facility)
        // The full T01 crown belongs in the assembled building silhouette.
        // It is not a plate or a substitute for the tagged atrium surfaces.
        visit(model.tree, facility)
      } else {
        const model = placeModel(id, { roof: true, detail: true, wet: false })
        disposers.push(model.dispose)
        // The individual models are authored in EC-LOCAL, including B07's yaw.
        root.add(model.root)
        model.root.updateWorldMatrix(true, true)
        visit(model.root, facility)
      }
    }
    return {
      select(identifier: string): readonly Part[] {
        const parts = index.get(identifier) ?? []
        const address = spatialIdentities[identifier]?.spatialAddress
        if (address?.length !== 4) return parts
        // Membership is checked first. A physical plate cannot confer parentage.
        return parts.filter((part) => !part.plate || part.plate === identifier)
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
