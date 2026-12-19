import { useLayoutEffect, useRef, useState } from 'react'
import { spatialIdentities, type SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { rankOf } from './register'
import { architecture } from './geometry'
import { measure } from './isometric'
import { createIsometricStage } from './render'

export function DefaultViewScene({
  entity,
  onUnavailable,
}: {
  entity: SpatialIdentity
  onUnavailable: (lost: boolean) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  useLayoutEffect(() => {
    const canvas = ref.current!
    let model: ReturnType<typeof architecture> | undefined
    let stage: ReturnType<typeof createIsometricStage> | undefined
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
          canvas.dataset.ready = 'true'
          onUnavailable(false)
        }
      } catch (error) {
        fail(error)
      }
    }
    function lost(event: Event) {
      event.preventDefault()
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
  const parents = entity.spatialAddress.slice(0, -1).map((id) => spatialIdentities[id].name)
  return (
    <>
      <div className="shrink-0 px-[var(--edge)] pt-4 sm:pt-5">
        <p className="text-xs font-bold tracking-[0.12em] text-primary uppercase">
          {rankOf(entity)} · Isometric SE
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{entity.name}</h2>
        {parents.length > 0 && (
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{parents.join(' / ')}</p>
        )}
      </div>
      {failed ? (
        <div id="loading" role="alert">
          Unable to draw this View. Check WebGL 2 and reload the Page.
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <canvas
            ref={ref}
            id="scene"
            aria-label={entity.name + ' · Isometric SE'}
            style={{ cursor: 'default' }}
          />
        </div>
      )}
    </>
  )
}
