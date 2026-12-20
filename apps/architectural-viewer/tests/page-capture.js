import { spatialIdentities, resolveSpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { architecture } from '../src/pages/geometry'
import { selectView } from '../src/pages/select'
import { startWalk, viewingVisit, walkBuilding } from '../src/pages/walk'
import { createIsometricStage } from '../src/pages/render'

// One assembled model and one WebGL context for the entire offline audit.
export function start(width, height) {
  const canvas = document.createElement('canvas')
  document.body.style.margin = '0'
  document.body.appendChild(canvas)
  const image = document.createElement('canvas')
  const ctx = image.getContext('2d', { willReadFrequently: true })
  const stage = createIsometricStage(canvas)
  const model = architecture()
  const dome = resolveSpatialIdentity('ECO-SUB-000049').spatialAddress
  const ids = [...dome, ...Object.keys(spatialIdentities).filter((id) => !dome.includes(id))]
  let selected
  let building
  function draw(view, w = width, h = height) {
    const id = view.entityIdentifier
    const parts = model.select(id)
    selected?.dispose()
    const r = view.representation
    let walk
    if (r.kind === 'walkthrough') {
      building ??= walkBuilding()
      walk = startWalk(building.model, building.mesh, r, viewingVisit())
      if (!walk) throw Error('Unavailable arrival ' + spatialIdentities[id].referenceCode)
    }
    selected = selectView(stage, parts, view, walk)
    const camera = selected.draw(w, h)
    if (!camera) throw Error('WebGL unavailable for ' + id)
    image.width = w
    image.height = h
    ctx.drawImage(canvas, 0, 0, w, h)
    const pixels = ctx.getImageData(0, 0, w, h).data
    // Compare against the studio background, never a potentially shaded edge.
    let changed = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (
        Math.max(
          Math.abs(pixels[i] - 232),
          Math.abs(pixels[i + 1] - 236),
          Math.abs(pixels[i + 2] - 234),
        ) > 5
      )
        changed++
    }
    return {
      code: spatialIdentities[id].referenceCode, changed, parts: selected.parts.length,
      colors: new Set(new Uint32Array(pixels.buffer)).size,
      perspective: !!camera.isPerspectiveCamera,
    }
  }
  return {
    ids,
    draw,
    dispose() {
      selected?.dispose()
      building?.model.dispose()
      model.dispose()
      stage.dispose()
    },
  }
}
