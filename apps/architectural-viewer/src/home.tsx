import { Link } from 'react-router'
import { siteIdentity } from '@aesircodeworks/eco-campus/core'
import { ViewLink } from '@/components/ViewLink'
import { Button } from '@/components/ui/button'
import { type ReactNode } from 'react'
import { Control, type Controls } from '@/components/Controls'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { OrthographicCamera, Spherical } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  ArrowRight,
  Building2,
  ChevronRight,
  Globe,
  Map,
  Layers,
  Mountain,
  Orbit,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react'
import { campusScene } from './rendering/studio'

const glyph = (Icon: LucideIcon) => <Icon />

function destination(view: string, icon: LucideIcon, title: string, text: string) {
  return (
    <Button asChild variant="control" size="control">
      <ViewLink view={view}>
        {glyph(icon)}
        <span>
          <strong>{title}</strong>
          <small>{text}</small>
        </span>
        <ChevronRight />
      </ViewLink>
    </Button>
  )
}

export function Overview({ children }: { children: ReactNode; view: string }) {
  return (
    <>
      <section
        className="home-index flex min-w-0 overflow-auto overscroll-contain"
        aria-labelledby="home-title"
      >
        <div>
          <h2 id="home-title">Campus overview</h2>
          <p>A five-level tree building anchors this 30-hectare research campus in the Amazon.</p>
          <Button
            asChild
            variant="control"
            size="control"
            className="flex min-h-12 items-center justify-between rounded-xl bg-primary px-5 text-primary-foreground hover:bg-foreground"
          >
            <ViewLink className="home-open" view="campus">
              Explore central campus <ArrowRight />
            </ViewLink>
          </Button>
          <nav className="home-places grid" aria-label="Explore places">
            <Link className="home-pages" to={'/e/' + siteIdentity.referenceCode}>
              <Layers />
              <span>
                <strong>Explore all Pages</strong>
                <small>Browse the Site, Zones and Facilities</small>
              </span>
              <ChevronRight />
            </Link>
            {destination('interior', Building2, 'Tree building', 'Rooms, terraces and roof garden')}
            {destination('expansion', Map, 'Master plan', 'Eight zones and four journeys')}
            {destination('terrain', Mountain, 'Terrain', 'Forest walks and water levels')}
          </nav>
        </div>
      </section>
      <section className="home-model" aria-label="Central campus preview">
        {children}
        <div className="home-tools">
          <Control id="homeDome" aria-pressed="false">
            <Globe />
            Dome
          </Control>
          <Control id="homeReset" title="Reset view" aria-label="Reset view">
            <RotateCcw />
          </Control>
        </div>
        <span className="home-hint">
          <Orbit />
          Drag to orbit
        </span>
      </section>
    </>
  )
}
export function home(ui: Controls, canvas: HTMLCanvasElement, viewer: HTMLElement) {
  const preview = viewer.querySelector<HTMLElement>('.home-model')!

  const campus = campusScene(canvas)
  const { light, model } = campus
  const layers = { ...normalLayers, dome: false }
  model.sync('campus', layers, 0)
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 800)
  camera.position.set(90, 120, 188)
  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 6, 0)
  controls.enablePan = false
  controls.minZoom = 0.65
  controls.maxZoom = 3
  controls.maxPolarAngle = Math.PI * 0.48
  controls.rotateSpeed = 0.6
  controls.update()
  controls.saveState()

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const resetButton = document.getElementById('homeReset')!
  const orbit = () => new Spherical().setFromVector3(camera.position.clone().sub(controls.target))
  const initial = orbit()
  let reset: { start: number; from: Spherical; turn: number; zoom: number } | undefined
  function resetView() {
    if (reduced.matches) return controls.reset()
    if (reset) return
    resetButton.querySelector('svg')!.animate(
      { rotate: ['0deg', '-360deg'] },
      {
        duration: 640,
        easing: 'ease-in-out',
      },
    )
    if (
      camera.position.distanceToSquared(controls.position0) < 1e-8 &&
      camera.zoom === controls.zoom0
    )
      return
    const from = orbit()
    // Cross the azimuth seam by the shorter arc, even after multiple full orbits.
    const angle = initial.theta - from.theta
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
    reset = { start: performance.now(), from, turn, zoom: camera.zoom }
    draw()
  }
  function interrupt() {
    reset = undefined
  }
  function animateReset(now: number) {
    if (!reset) return
    const { start, from, turn, zoom } = reset
    const t = Math.max(0, (now - start) / 640)
    if (t >= 1 || reduced.matches) {
      reset = undefined
      controls.reset()
      return
    }
    const ease = t * t * (3 - 2 * t)
    const angle = from.clone()
    angle.theta += turn * ease
    angle.phi += (initial.phi - from.phi) * ease
    camera.position.setFromSpherical(angle).add(controls.target)
    camera.zoom = zoom * (controls.zoom0 / zoom) ** ease
    camera.updateProjectionMatrix()
    controls.update()
  }

  // Redraw only when the visitor interacts with the model or its viewport changes.
  let pending = 0
  function render(now: number) {
    animateReset(now)
    light.draw(camera, true)
    canvas.dataset.ready = 'true'
    ui.show('loading', false)
    pending = 0
    if (reset) draw()
  }
  function draw() {
    if (!pending) pending = requestAnimationFrame(render)
  }
  controls.addEventListener('start', interrupt)
  controls.addEventListener('change', draw)
  function resize() {
    const w = preview.clientWidth
    const h = preview.clientHeight
    if (!w || !h || (camera.view?.fullWidth === w && camera.view.fullHeight === h)) return
    const half = Math.max(64, (78 * h) / w)
    const side = (half * w) / h
    Object.assign(camera, { left: -side, right: side, top: half, bottom: -half })
    // Shift the model up on wide screens to keep the south gate clear of the orbit hint.
    const shift = Math.max(0, Math.min(0.09, (w / h - 0.86) * 0.32))
    camera.setViewOffset(w, h, 0, shift * h, w, h)
    light.resize(w, h)
    // The browser pauses animation frames while capturing a view transition.
    // The first capture must already contain the model, including on Back.
    if (canvas.dataset.ready) draw()
    else render(performance.now())
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(preview)
  ui.click('homeDome', () => {
    layers.dome = !layers.dome
    ui.pressed('homeDome', layers.dome)
    model.sync('campus', layers, 0)
    light.relight()
    draw()
  })
  ui.click('homeReset', resetView)
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Home') {
      e.preventDefault()
      return resetView()
    }
    const angle = orbit()
    if (e.key === 'ArrowLeft') angle.theta -= 0.15
    else if (e.key === 'ArrowRight') angle.theta += 0.15
    else if (e.key === 'ArrowUp') angle.phi -= 0.1
    else if (e.key === 'ArrowDown') angle.phi += 0.1
    else return
    e.preventDefault()
    interrupt()
    camera.position.setFromSpherical(angle.makeSafe()).add(controls.target)
    controls.update()
  }
  canvas.addEventListener('keydown', onKey)

  return () => {
    cancelAnimationFrame(pending)
    observer.disconnect()
    canvas.removeEventListener('keydown', onKey)
    controls.dispose()
    model.dispose()
    light.dispose()
  }
}
