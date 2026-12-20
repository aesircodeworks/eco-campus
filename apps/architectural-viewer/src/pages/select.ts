import { Box3, Vector3 } from 'three'
import type { View } from '@aesircodeworks/eco-campus/view'
import { orientation, poseFor, viewCamera } from './camera'
import { measure } from './isometric'
import { presentation } from './presentation'
import type { Part } from './geometry'
import type { createIsometricStage } from './render'
import type { Walk } from './walk'

export function selectView(
  stage: ReturnType<typeof createIsometricStage>, parts: readonly Part[], view: View, walk?: Walk,
) {
  const r = view.representation
  if ((r.kind === 'walkthrough') !== !!walk) throw Error('Missing or unexpected movement runtime')
  const display = presentation(parts, view)
  const pose = poseFor(r)
  function fit() {
    if (walk) {
      const bounds = new Box3()
      walk.root.updateMatrixWorld(true)
      for (const level of walk.levels) bounds.expandByObject(level)
      if (bounds.isEmpty()) throw Error('Empty building')
      return { size: bounds.getSize(new Vector3()), focus: bounds.getCenter(new Vector3()), bounds }
    }
    const extent = measure(display.parts, orientation(r, pose.angles))
    if (!extent) throw Error('Missing drawable geometry for ' + view.entityIdentifier)
    if (display.edges && !display.edges.geometry.getAttribute('position').count)
      throw Error('Empty cut')
    return extent
  }
  let extent = fit()
  stage.select(display.parts, extent, walk?.root ?? display.edges)
  return {
    pose,
    parts: display.parts,
    edges: display.edges,
    // Refit precisely on release. During a drag only camera matrices change.
    fit() { extent = fit() },
    draw(width: number, height: number) {
      if (!width || !height) return
      const camera = walk?.camera(width, height) ?? viewCamera(r, extent, pose, width, height)
      return stage.draw(width, height, camera)
    },
    dispose: display.dispose,
  }
}
