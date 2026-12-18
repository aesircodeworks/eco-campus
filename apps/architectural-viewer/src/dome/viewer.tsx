import { requireFacilityIdentity } from '@aesircodeworks/eco-campus'
import type { ReactNode } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Box, Map, Orbit, RotateCcw } from 'lucide-react'
import { createPresentationDome, domePlan } from '@aesircodeworks/eco-campus/destination'
import { StudyBoard, StudyStage } from '@/components/Study'
import { Panel, Readout, type Controls } from '@/components/Controls'
import { ViewLink } from '@/components/ViewLink'
import { button, pair, rows, eyebrow } from '../coordination/ui'
import { studio } from '../rendering/studio'
import './dome.css'

const facility = requireFacilityIdentity('B07')

export function DomeStudy({ children }: { children: ReactNode }) {
  return (
    <>
      <StudyBoard
        title={facility.name}
        icon={Orbit}
        action={button('reset', '', undefined, 'Reset dome', RotateCcw)}
        footer={
          <>
            <span>P12 · Concept study</span>
            <ViewLink view="campus-review">Campus review ↗</ViewLink>
          </>
        }
      >
        <div className="dome-story" aria-live="polite">
          <Readout name="story" />
        </div>
        <Panel id="shellControls" className="sp-gates" role="group" aria-label="Dome shell">
          {button('cut', 'Cutaway', true)}
          {button('roof', 'Full shell', false)}
        </Panel>
        <div className="sp-gates" role="group" aria-label="Floor layout">
          {button('seated', 'Seated', true)}
          {button('clear', 'Open floor', false)}
        </div>
        {pair('Diameter', domePlan.radius * 2 + ' m', 'Crown', domePlan.height + ' m')}
        <div>
          {eyebrow('Permanent garden')}
          {rows({
            'Curved beds': domePlan.garden.beds,
            'Bed width': (domePlan.garden.outer - domePlan.garden.inner).toFixed(2) + ' m',
            'Entry · E07': domePlan.portal + ' m',
          })}
        </div>
        <div>
          {eyebrow('Presentation floor')}
          {rows({
            'Stage diameter': domePlan.stage * 2 + ' m',
            'Guest limit': domePlan.seats,
            Hosts: domePlan.hosts,
          })}
        </div>
      </StudyBoard>
      <StudyStage
        canvas={children}
        review
        camera={
          <>
            {button('orbit', '3D', true, '3D orbit', Box)}
            {button('plan', 'Plan', false, undefined, Map)}
          </>
        }
      >
      </StudyStage>
    </>
  )
}

type View = 'orbit' | 'plan'

export function domeViewer(ui: Controls, canvas: HTMLCanvasElement) {
  const stage = canvas.parentElement!
  const scene = new T.Scene()
  const light = studio(scene, canvas)
  const dome = createPresentationDome()
  // Isolated study frame: align the model's E07 axis with the bottom of the plan.
  dome.root.position.set(0, 0, 0)
  dome.root.rotation.set(-Math.PI / 2, 0, 0)
  scene.add(dome.root)
  const ortho = new T.OrthographicCamera(-12, 12, 12, -12, 0.1, 140)
  const orbit = new OrbitControls(ortho, canvas)
  orbit.minZoom = 0.72
  orbit.maxZoom = 6
  orbit.maxPolarAngle = 1.48
  orbit.enablePan = false
  const events = new AbortController()
  const { signal } = events
  let view: View = 'orbit',
    open = true
  let frame = 0
  function render() {
    frame = 0
    if (signal.aborted) return
    light.draw(ortho, true, 14)
    canvas.dataset.ready = 'true'
  }
  function redraw() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(render)
  }
  function resize() {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    const aspect = w / h
    const size = Math.max(12.1 / aspect, 12.1, (10 * h) / Math.max(1, h - 144))
    Object.assign(ortho, { left: -size * aspect, right: size * aspect, top: size, bottom: -size })
    ortho.updateProjectionMatrix()
    light.resize(w, h)
    redraw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  orbit.addEventListener('change', redraw)
  function fit() {
      ortho.zoom = 1
      ortho.updateProjectionMatrix()
      orbit.target.set(0, view === 'plan' ? 0 : 2.4, 0)
      if (view === 'plan') ortho.position.set(0, 38, 0.001)
      else ortho.position.set(-14, 23, 30)
      orbit.update()
      redraw()
  }
  function zoom(factor: number) {
      ortho.zoom = T.MathUtils.clamp(ortho.zoom * factor, orbit.minZoom, orbit.maxZoom)
      ortho.updateProjectionMatrix()
    redraw()
  }
  function update() {
    const seated = dome.seating.visible
    const plan = view === 'plan'
    orbit.enableRotate = !plan
    dome.canopy.visible = !plan
    dome.front.visible = !open
    light.fill.intensity = 1.87
    light.sun.intensity = 2.05
    light.relight()
    ui.content('spCode', facility.referenceCode + ' · P12')
    ui.content('spName', 'Botanical ring')
    ui.content(
      'story',
        <>
          <h3>Botanical ring</h3>
          <p>
            A continuous walk links eight planted beds. The central floor stays clear for a host and
            a visiting group.
          </p>
        </>
    )
    ui.pressed('orbit', view === 'orbit')
    ui.pressed('plan', plan)
    ui.show('shellControls', view === 'orbit')
    ui.pressed('cut', open)
    ui.pressed('roof', !open)
    ui.pressed('seated', seated)
    ui.pressed('clear', !seated)
    redraw()
  }
  ui.actions.run = (key) => {
    if (key === 'plus' || key === 'minus') return zoom(key === 'plus' ? 1.25 : 0.8)
    if (key === 'fit') return fit()
    if (key === 'cut' || key === 'roof') open = key === 'cut'
    if (key === 'seated' || key === 'clear') {
      dome.seating.visible = key === 'seated'
    }
    if (key === 'reset') {
      dome.seating.visible = true
      open = true
      view = 'orbit'
      fit()
    }
    if (key === 'plan' || key === 'orbit') {
      view = key
      fit()
    }
    update()
  }
  canvas.addEventListener(
    'keydown',
    (e) => {
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
      const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
      if (e.key === 'Home') fit()
      else if (e.key === '+' || e.key === '=' || e.key === '-') zoom(e.key === '-' ? 0.8 : 1.25)
      else if ((dx || dy) && view === 'orbit') {
          const p = new T.Spherical().setFromVector3(ortho.position.clone().sub(orbit.target))
          p.theta += dx * 0.12
          p.phi = T.MathUtils.clamp(p.phi - dy * 0.1, 0.05, orbit.maxPolarAngle)
          ortho.position.setFromSpherical(p).add(orbit.target)
          orbit.update()
      } else return
      e.preventDefault()
    },
    { signal },
  )
  fit()
  resize()
  update()
  ui.show('loading', false)
  return () => {
    events.abort()
    cancelAnimationFrame(frame)
    observer.disconnect()
    orbit.dispose()
    dome.dispose()
    light.dispose()
  }
}
