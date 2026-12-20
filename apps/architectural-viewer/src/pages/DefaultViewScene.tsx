import { useLayoutEffect, useRef, useState } from 'react'
import type { SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { labelAnchors, ModelLabels, type LabelOptions, type Projection } from './ModelLabels'
import { architecture } from './geometry'
import { measure } from './isometric'
import { createIsometricStage } from './render'

export function DefaultViewScene({
  entity,
  onUnavailable,
  ...labels
}: LabelOptions & {
  entity: SpatialIdentity
  onUnavailable: (lost: boolean) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [projection, setProjection] = useState<Projection>()
  const [failed, setFailed] = useState(false)
  useLayoutEffect(() => {
    const canvas = ref.current!
    let model: ReturnType<typeof architecture> | undefined
    let stage: ReturnType<typeof createIsometricStage> | undefined
    let anchors: ReturnType<typeof labelAnchors>
    let disposed = false
    let frame = 0
    const fail = (error: unknown) => {
      if (disposed) return
      console.error(error)
      dispose()
      onUnavailable(true)
      setFailed(true)
    }
    function render() {
      if (disposed || !stage) return
      try {
        const camera = stage.draw(canvas.clientWidth, canvas.clientHeight)
        if (camera) {
          const points = new Map<string, import('three').Vector3>()
          for (const [id, position] of anchors) points.set(id, position.clone().project(camera))
          setProjection({ width: canvas.clientWidth, height: canvas.clientHeight, points })
          canvas.dataset.ready = 'true'
          onUnavailable(false)
        }
      } catch (error) {
        fail(error)
      }
    }
    function lost(event: Event) {
      event.preventDefault()
      setProjection(undefined)
      delete canvas.dataset.ready
      onUnavailable(true)
    }
    function restored() {
      stage?.relight()
      render()
    }
    const resize = new ResizeObserver(() => render())
    function dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      model?.dispose()
      stage?.dispose()
    }
    frame = requestAnimationFrame(() => {
      try {
        model = architecture(entity)
        const parts = model.select(entity.identifier)
        const extent = measure(parts)
        if (!extent) throw Error('Missing Page geometry for ' + entity.referenceCode)
        anchors = labelAnchors(entity, parts)
        stage = createIsometricStage(canvas)
        stage.select(parts, extent)
        canvas.addEventListener('webglcontextlost', lost)
        canvas.addEventListener('webglcontextrestored', restored)
        resize.observe(canvas)
      } catch (error) {
        fail(error)
      }
    })
    return () => {
      if (!disposed) dispose()
    }
  }, [entity, onUnavailable])
  if (failed)
    return (
      <div role="alert" className="m-auto p-5">
        Unable to draw this View. Check WebGL 2 and reload the Page.
      </div>
    )
  return (
    <div className="page-model">
      <canvas
        ref={ref}
        id="scene"
        aria-label={entity.name + ' · Isometric SE'}
        style={{ cursor: 'default' }}
      />
      {projection && <ModelLabels entity={entity} projection={projection} {...labels} />}
    </div>
  )
}
