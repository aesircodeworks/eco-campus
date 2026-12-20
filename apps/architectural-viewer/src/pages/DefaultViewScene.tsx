import { useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import type { View } from '@aesircodeworks/eco-campus/view'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus, RotateCcw } from 'lucide-react'
import { labelAnchors, ModelLabels, type LabelOptions, type Projection } from './ModelLabels'
import { architecture } from './geometry'
import { createIsometricStage } from './render'
import { controls } from './controls'
import { poseFor } from './camera'
import { selectView } from './select'
import { selectedChoice, viewURL } from './views'
import { pageURL } from './navigation'
import type { Walk } from './walk'

export function DefaultViewScene({
  entity, view, walk, panelOpen, onUnavailable, ...labels
}: LabelOptions & {
  entity: SpatialIdentity
  view: View
  walk?: Walk
  panelOpen: boolean
  onUnavailable: (lost: boolean) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const input = useRef<ReturnType<typeof controls> | undefined>(undefined)
  const [projection, setProjection] = useState<Projection>()
  const [failed, setFailed] = useState(false)
  const navigate = useNavigate()
  const preset = selectedChoice(view)!
  const r = view.representation
  const fixed = r.kind === 'perspective'
  // Angle changes replace the current URL. Keep the model alive across that
  // replacement, but respond to Back and Forward between different bearings.
  const current = useRef(view)
  const sync = useRef<(() => void) | undefined>(undefined)
  useLayoutEffect(() => {
    current.current = view
    sync.current?.()
  }, [view])

  useLayoutEffect(() => {
    const canvas = ref.current!
    let model: ReturnType<typeof architecture> | undefined
    let stage: ReturnType<typeof createIsometricStage> | undefined
    let selection: ReturnType<typeof selectView> | undefined
    let anchors: ReturnType<typeof labelAnchors>
    let disposed = false
    let first = 0, frame = 0
    const fail = (error: unknown) => {
      if (disposed) return
      console.error(error)
      dispose()
      onUnavailable(true)
      setFailed(true)
    }
    function draw() {
      frame = 0
      if (disposed || !selection || !stage || stageLost) return
      try {
        const w = canvas.clientWidth, h = canvas.clientHeight
        const camera = selection.draw(w, h)
        if (!camera) return
        if (!walk && !fixed) {
          const points = new Map<string, import('three').Vector3>()
          for (const [id, position] of anchors) {
            const point = position.clone().project(camera)
            if (Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && Math.abs(point.z) <= 1)
              points.set(id, point)
          }
          setProjection({ width: w, height: h, points })
        }
        canvas.dataset.ready = 'true'
        onUnavailable(false)
      } catch (error) { fail(error) }
    }
    function paint() {
      if (!disposed && !frame) frame = requestAnimationFrame(draw)
    }
    let stageLost = false
    function lost(event: Event) {
      event.preventDefault()
      stageLost = true
      setProjection(undefined)
      delete canvas.dataset.ready
      onUnavailable(true)
    }
    function restored() {
      stageLost = false
      stage?.relight()
      paint()
    }
    const resize = new ResizeObserver(paint)
    function dispose() {
      disposed = true
      cancelAnimationFrame(first)
      cancelAnimationFrame(frame)
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      sync.current = undefined
      input.current?.dispose()
      input.current = undefined
      selection?.dispose()
      stage?.dispose()
      model?.dispose()
    }
    first = requestAnimationFrame(() => {
      try {
        if (!walk) model = architecture(entity)
        const parts = model?.select(entity.identifier) ?? []
        stage = createIsometricStage(canvas)
        const selected = selection = selectView(stage, parts, current.current, walk)
        anchors = labelAnchors(entity, selected.parts)
        const { pose } = selected
        const reset = () => {
          Object.assign(pose, poseFor(preset.view.representation))
          walk?.reset()
          selected.fit()
          if (pose.angles) {
            const url = preset.view.representation.kind === 'axonometric'
              ? pageURL(entity) : viewURL(preset.view)
            void navigate(url, { replace: true })
          }
          paint()
        }
        const commit = () => {
          const representation = current.current.representation
          if (representation.kind !== 'axonometric' && representation.kind !== 'exploded') return
          selected.fit()
          paint()
          void navigate(viewURL({
            ...current.current,
            representation: { ...representation, ...pose.angles },
          }), { replace: true })
        }
        sync.current = () => {
          const next = poseFor(current.current.representation)
          if (next.angles?.observerAzimuthDeg === pose.angles?.observerAzimuthDeg &&
              next.angles?.observerInclinationDeg === pose.angles?.observerInclinationDeg) return
          Object.assign(pose, next)
          selected.fit()
          paint()
        }
        if (!fixed) input.current = controls(canvas, pose, walk, paint, commit, reset)
        canvas.addEventListener('webglcontextlost', lost)
        canvas.addEventListener('webglcontextrestored', restored)
        resize.observe(canvas)
      } catch (error) { fail(error) }
    })
    return () => {
      if (!disposed) dispose()
    }
  }, [entity, onUnavailable, navigate, preset, fixed, walk])

  if (failed)
    return <div role="alert" className="m-auto p-5">Unable to draw this View. Check WebGL 2 and reload the Page.</div>
  const help = walk ? 'Drag to look. Use WASD or the direction buttons to move.'
    : r.kind === 'plan' ? 'Drag to pan. Pinch or scroll to zoom.'
    : 'Drag to orbit. Pinch or scroll to zoom. Shift-drag or use two fingers to pan.'
  return (
    <div className="page-model" data-walking={!!walk} inert={panelOpen}>
      <canvas
        ref={ref}
        id="scene"
        tabIndex={fixed ? undefined : 0}
        aria-label={entity.name + ' · ' + preset.name}
        aria-description={fixed ? undefined : help}
        title={fixed ? preset.name : help}
        style={{ cursor: fixed ? 'default' : undefined }}
      />
      {projection && <ModelLabels entity={entity} projection={projection} {...labels} />}
      {!fixed && (
        <div className="view-actions" role="group" aria-label="Camera">
          {!walk && <>
            <button aria-label="Zoom out" title="Zoom out" onClick={() => input.current?.zoom(0.8)}><Minus /></button>
            <button aria-label="Zoom in" title="Zoom in" onClick={() => input.current?.zoom(1.25)}><Plus /></button>
          </>}
          <button aria-label="Reset view" title="Reset view" onClick={() => input.current?.reset()}><RotateCcw /></button>
        </div>
      )}
      {walk && (
        <div className="walk-pad" role="group" aria-label="Move">
          {([
            ['KeyA', 'Move left', ArrowLeft], ['KeyW', 'Move forward', ArrowUp],
            ['KeyS', 'Move backward', ArrowDown], ['KeyD', 'Move right', ArrowRight],
          ] as const).map(([code, name, Icon]) => (
            <button
              key={code} aria-label={name} title={name}
              onPointerDown={(e) => {
                // Keep focus on the canvas so its blur handler cannot cancel
                // movement as soon as a directional button is pressed.
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
                input.current?.hold(code, true)
              }}
              onPointerUp={() => input.current?.hold(code, false)}
              onPointerCancel={() => input.current?.hold(code, false)}
              onLostPointerCapture={() => input.current?.hold(code, false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') input.current?.hold(code, true)
              }}
              onKeyUp={() => input.current?.hold(code, false)}
              onBlur={() => input.current?.hold(code, false)}
            ><Icon /></button>
          ))}
        </div>
      )}
    </div>
  )
}
