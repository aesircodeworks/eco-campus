import { Mesh, type Group, type Object3D } from 'three'
import { explodedLevels } from '../../src/view/index.js'

// Exercise the actual model nodes independently, then apply ordered offsets.
// The ramp, railings and shared stair remain in the Facility frame.
export function probeForum(root: Group, separationM = 8) {
  root.updateMatrixWorld(true)
  const order = explodedLevels(root.userData.facilityIdentifier, separationM)
  const groups = order.map(({ identifier, elevationM }) => {
    const candidates = root.children.filter((n) => n.userData.spatialAddress?.at(-1) === identifier)
    const node = candidates[0]
    if (candidates.length !== 1 || !node.isObject3D || node.matrixWorld.elements[14] !== elevationM)
      throw Error('Forum Level origin does not match its physical Elevation')
    return node
  })
  const meshes: { node: Mesh; owner: number; before: number[] }[] = []
  function visit(node: Object3D, owner: number) {
    const k = groups.indexOf(node)
    if (k >= 0) owner = k
    const level = node.userData.spatialAddress?.[3]
    if (level && level !== order[owner]?.identifier) throw Error('Forum geometry under wrong Level')
    if (node instanceof Mesh) meshes.push({ node, owner, before: [...node.matrixWorld.elements] })
    node.children.forEach((c) => visit(c, owner))
  }
  visit(root, -1)
  const counts = groups.map((_, i) => meshes.filter((m) => m.owner === i).length)
  const fixed = meshes.filter((m) => m.owner < 0).length
  if (counts.some((n) => !n) || !fixed) throw Error('Missing Forum geometry')
  const base = groups.map((n) => n.position.z)
  function verify(offsets: number[]) {
    groups.forEach((g, i) => {
      g.position.z = base[i] + offsets[i]
    })
    root.updateMatrixWorld(true)
    for (const { node, owner, before } of meshes) {
      const dz = owner < 0 ? 0 : offsets[owner]
      if (
        before.some(
          (n, i) => Math.abs(node.matrixWorld.elements[i] - n - (i === 14 ? dz : 0)) > 1e-10,
        )
      )
        throw Error('Unexpected Forum displacement: ' + node.name)
    }
  }
  try {
    for (let i = 0; i < groups.length; i++)
      verify(groups.map((_, j) => (j === i ? separationM : 0)))
    verify(order.map((l) => l.displayOffsetM))
    return {
      separationM,
      fixedMeshes: fixed,
      levels: order.map((l, i) => ({
        ...l,
        meshes: counts[i],
        displayZ: groups[i].matrixWorld.elements[14],
      })),
    }
  } finally {
    verify(base.map(() => 0))
  }
}
