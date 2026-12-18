import { requireFacilityIdentity } from '@aesircodeworks/eco-campus'
import type { ReactNode } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Box, Eye, Leaf, Map, Orbit, Pause, Play, Projector, RotateCcw } from 'lucide-react'
import { createPresentationDome, domePlan } from '@aesircodeworks/eco-campus/destination'
import { StudyBoard, StudyStage } from '@/components/Study'
import { Panel, Readout, type Controls } from '@/components/Controls'
import { ViewLink } from '@/components/ViewLink'
import { button, pair, rows, eyebrow } from '../coordination/ui'
import { studio } from '../rendering/studio'
import { projection } from './projection'
import './dome.css'

const facility = requireFacilityIdentity('B07')

export function DomeStudy({ children }: { children: ReactNode }) {
  return (
    <>
      <StudyBoard
        title={facility.name}
        icon={Orbit}
        action={button('reset', '', undefined, 'Reset dome', RotateCcw)}
        tabs={
          <>
            {button('garden', 'Garden', true, undefined, Leaf)}
            {button('show', 'Presentation', false, undefined, Projector)}
          </>
        }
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
        <Panel id="lookHint" className="sp-sub" hidden>
          Drag to look around or focus the view and use the arrow keys.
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
            {button('inside', 'Inside', false, undefined, Eye)}
          </>
        }
      >
        <div className="sp-float dome-rail">
          <Readout name="domeRail" />
        </div>
      </StudyStage>
    </>
  )
}

type View = 'orbit' | 'plan' | 'inside'
type Position = 'entry' | 'seat' | 'path'
const stations = {
  entry: [0, 1.62, 8.85, 0, 0.14],
  seat: [
    domePlan.seatRadius * Math.cos(domePlan.seatPitch / 2),
    1.24,
    -domePlan.seatRadius * Math.sin(domePlan.seatPitch / 2),
    -Math.PI / 2,
    0.34,
  ],
  path: [-5.98, 1.62, 0, -Math.PI / 2, 0.03],
} satisfies Record<Position, number[]>

export function domeViewer(ui: Controls, canvas: HTMLCanvasElement) {
  const stage = canvas.parentElement!
  const scene = new T.Scene()
  const light = studio(scene, canvas)
  const dome = createPresentationDome()
  // Isolated study frame: align the model's E07 axis with the bottom of the plan.
  dome.root.position.set(0, 0, 0)
  dome.root.rotation.set(-Math.PI / 2, 0, 0)
  scene.add(dome.root)
  const film = projection(dome)
  const ortho = new T.OrthographicCamera(-12, 12, 12, -12, 0.1, 140)
  const eyes = new T.PerspectiveCamera(76, 1, 0.04, 65)
  const orbit = new OrbitControls(ortho, canvas)
  orbit.minZoom = 0.72
  orbit.maxZoom = 6
  orbit.maxPolarAngle = 1.48
  orbit.enablePan = false
  const events = new AbortController()
  const { signal } = events
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let view: View = 'orbit',
    station: Position = 'entry',
    show = false,
    open = true,
    playing = false
  let yaw = 0,
    pitch = 0,
    frame = 0,
    previous = 0
  function render(time: number) {
    frame = 0
    if (signal.aborted) return
    if (playing && show && !document.hidden) {
      if (previous) film.seconds.value += Math.min(0.1, (time - previous) / 1000)
      previous = time
      redraw()
    } else previous = 0
    light.draw(view === 'inside' ? eyes : ortho, true, 14)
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
    eyes.aspect = aspect
    eyes.updateProjectionMatrix()
    light.resize(w, h)
    redraw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  orbit.addEventListener('change', redraw)
  function look() {
    pitch = T.MathUtils.clamp(pitch, -1.38, 1.48)
    eyes.rotation.set(pitch, -yaw, 0, 'YXZ')
    redraw()
  }
  function fit() {
    if (view === 'inside') {
      const [x, y, z, a, b] = stations[station]
      eyes.position.set(x, station === 'seat' && !dome.seating.visible ? 1.62 : y, z)
      eyes.fov = 76
      eyes.updateProjectionMatrix()
      yaw = a
      pitch = b
      look()
    } else {
      ortho.zoom = 1
      ortho.updateProjectionMatrix()
      orbit.target.set(0, view === 'plan' ? 0 : 2.4, 0)
      if (view === 'plan') ortho.position.set(0, 38, 0.001)
      else ortho.position.set(-14, 23, 30)
      orbit.update()
      redraw()
    }
  }
  function zoom(factor: number) {
    if (view === 'inside') {
      eyes.fov = T.MathUtils.clamp(eyes.fov / factor, 36, 100)
      eyes.updateProjectionMatrix()
    } else {
      ortho.zoom = T.MathUtils.clamp(ortho.zoom * factor, orbit.minZoom, orbit.maxZoom)
      ortho.updateProjectionMatrix()
    }
    redraw()
  }
  function update() {
    const seated = dome.seating.visible
    const inside = view === 'inside',
      plan = view === 'plan'
    orbit.enabled = !inside
    orbit.enableRotate = !plan
    dome.canopy.visible = !plan
    dome.front.visible = inside || !open
    film.show(show)
    light.fill.intensity = show ? 1.27 : 1.87
    light.sun.intensity = show ? 0.32 : 2.05
    light.relight()
    ui.content('spCode', facility.referenceCode + ' · P12')
    ui.content('spName', show ? 'Flying rivers' : 'Botanical ring')
    ui.content(
      'story',
      show ? (
        <>
          <h3>Flying rivers</h3>
          <p>
            Follow the streams of moisture above the forest canopy. The river on the floor continues
            the projected landscape.
          </p>
          <div className="dome-play">
            {button(
              'play',
              playing ? 'Pause' : 'Play',
              undefined,
              undefined,
              playing ? Pause : Play,
            )}
            {button('restart', 'Replay', undefined, undefined, RotateCcw)}
          </div>
        </>
      ) : (
        <>
          <h3>Botanical ring</h3>
          <p>
            A continuous walk links eight planted beds. The central floor stays clear for a host and
            a visiting group.
          </p>
          <div className="dome-play">
            {button(
              'visit',
              seated ? 'View from a seat' : 'View from the floor',
              undefined,
              undefined,
              Eye,
            )}
          </div>
        </>
      ),
    )
    ui.content(
      'domeRail',
      inside ? (
        <>
          {button('entry', 'Entry', station === 'entry')}
          {button('seat', seated ? 'Seat' : 'Floor', station === 'seat')}
          {button('path', 'Garden path', station === 'path')}
        </>
      ) : (
        button('enter', 'Look inside', undefined, undefined, Eye)
      ),
    )
    ui.pressed('garden', !show)
    ui.pressed('show', show)
    ui.pressed('orbit', view === 'orbit')
    ui.pressed('plan', plan)
    ui.pressed('inside', inside)
    ui.show('shellControls', view === 'orbit')
    ui.show('lookHint', inside)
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
      if (view === 'inside' && station === 'seat')
        eyes.position.y = dome.seating.visible ? stations.seat[1] : 1.62
    }
    if (key === 'garden' || key === 'show') {
      if (show === (key === 'show')) return
      show = key === 'show'
      if (show && view === 'orbit') {
        station = 'entry'
        view = 'inside'
        fit()
      }
      playing = show && !reduce.matches
    }
    if (key === 'play') playing = !playing
    if (key === 'restart') {
      film.seconds.value = 0
      playing = true
    }
    if (key === 'reset') {
      dome.seating.visible = true
      show = playing = false
      open = true
      station = 'entry'
      film.seconds.value = 0
      view = 'orbit'
      fit()
    }
    if (
      key === 'visit' ||
      key === 'enter' ||
      key === 'inside' ||
      key === 'plan' ||
      key === 'orbit' ||
      Object.hasOwn(stations, key)
    ) {
      view = key === 'orbit' || key === 'plan' ? key : 'inside'
      if (Object.hasOwn(stations, key)) station = key as Position
      if (key === 'visit' || (key === 'enter' && show)) station = 'seat'
      fit()
    }
    update()
  }
  let drag: number | undefined,
    x = 0,
    y = 0
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (view !== 'inside' || !e.isPrimary) return
      canvas.setPointerCapture(e.pointerId)
      drag = e.pointerId
      x = e.clientX
      y = e.clientY
    },
    { signal },
  )
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = undefined
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (view !== 'inside' || e.pointerId !== drag) return
      yaw -= (e.clientX - x) * 0.006
      pitch += (e.clientY - y) * 0.006
      x = e.clientX
      y = e.clientY
      look()
    },
    { signal },
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (view === 'inside') {
        e.preventDefault()
        zoom(e.deltaY > 0 ? 0.92 : 1.08)
      }
    },
    { signal, passive: false },
  )
  canvas.addEventListener(
    'keydown',
    (e) => {
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
      const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
      if (e.key === 'Home') fit()
      else if (e.key === '+' || e.key === '=' || e.key === '-') zoom(e.key === '-' ? 0.8 : 1.25)
      else if (dx || dy) {
        if (view === 'inside') {
          yaw += dx * 0.1
          pitch += dy * 0.1
          look()
        } else if (view === 'orbit') {
          const p = new T.Spherical().setFromVector3(ortho.position.clone().sub(orbit.target))
          p.theta += dx * 0.12
          p.phi = T.MathUtils.clamp(p.phi - dy * 0.1, 0.05, orbit.maxPolarAngle)
          ortho.position.setFromSpherical(p).add(orbit.target)
          orbit.update()
        }
      } else return
      e.preventDefault()
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      previous = 0
      redraw()
    },
    { signal },
  )
  reduce.addEventListener(
    'change',
    () => {
      if (reduce.matches) {
        playing = false
        update()
      }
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
    film.dispose()
    dome.dispose()
    light.dispose()
  }
}
