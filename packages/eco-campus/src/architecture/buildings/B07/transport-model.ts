import { Group, InstancedMesh, Matrix4, Vector3 } from 'three'
import { kit } from '../../../expansion/architecture.js'
import { retainResources } from '../../../three/resources.js'
import { carrier, domePlan, domeSeats, placeChairs } from './index.js'
import { transferFrame, type TransferFrame } from './transport.js'

// Reposition existing resources during playback. Each chair carries its own
// underframe and brake so no plate, peg or track is left on the floor.
export function createDomeTransport() {
  const root = new Group()
  root.name = 'B07 / Manual chair transfer'
  const parts = new Map(
    domeSeats.map(({ id }) => {
      const chair = placeChairs(root, [{ id, at: [-carrier.postOffset, 0], angle: 0 }], true, false)
      chair.name = 'B07 / Carrier ' + id
      const feet: Group[] = []
      const balls: InstancedMesh[] = []
      chair.traverse((node) => {
        if (node.name === 'B07 / Foot lock' && node instanceof Group) feet.push(node)
        if (node.parent?.name === 'B07 / Ball rollers' && node instanceof InstancedMesh)
          balls.push(node)
      })
      return [id, { chair, feet, balls }] as const
    }),
  )
  // A floor marker gives the handler's working area without adding an agent.
  const marker = new Group()
  marker.name = 'B07 / Handling envelope'
  const { box, finish } = kit()(marker)
  const { handlerDepth: d, handlerWidth: w } = carrier
  for (const s of [-1, 1]) {
    box(0x377160, (s * (d - 0.025)) / 2, 0, 0.025, 0.025, w, 0.012)
    box(0x377160, 0, (s * (w - 0.025)) / 2, 0.025, d, 0.025, 0.012)
    box(0x377160, 0.015, s * 0.113, 0.025, 0.27, 0.103, 0.012, 0.08 * s)
  }
  finish()
  root.add(marker)
  const matrix = new Matrix4()
  const contact = new Vector3()
  function setFrame(frame: TransferFrame, isolate = false) {
    for (const { id, center, angle } of frame.chairs) {
      const { chair, feet, balls } = parts.get(id)!
      chair.visible = !isolate || id === frame.active.id
      chair.position.set(...center, 0)
      chair.rotation.z = angle
      chair.updateMatrix()
      const lift = id === frame.active.id ? frame.lift : 0
      for (const part of feet) part.position.z = lift * carrier.footTravel
      for (const mesh of balls) {
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix)
          contact.setFromMatrixPosition(matrix).applyMatrix4(chair.matrix)
          // The rollers ride over the 8 mm disc independently. Nominal contact
          // is illustrative. Rolling force and compliance need a physical test.
          const dz = Math.max(
            0,
            Math.min(0.008, (domePlan.stage - Math.hypot(contact.x, contact.y) + 0.02) * 0.2),
          )
          matrix.elements[14] = 0.05 + dz
          mesh.setMatrixAt(i, matrix)
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    marker.position.set(...frame.handler, 0)
    marker.rotation.z = frame.active.angle
    marker.visible = !isolate && frame.moving === 1
  }
  setFrame(transferFrame(0))
  return { root, setFrame, dispose: retainResources(root) }
}
