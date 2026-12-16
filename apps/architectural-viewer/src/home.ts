import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { OrthographicCamera, Spherical } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  ArrowRight,
  Building2,
  ChevronRight,
  createElement,
  Globe,
  Map,
  Mountain,
  Orbit,
  RotateCcw,
  type IconNode,
} from 'lucide'
import { campusScene } from './rendering/studio'
import './styles/home.css'

const glyph = (icon: IconNode) => createElement(icon, { 'aria-hidden': 'true' }).outerHTML

function destination(hash: string, icon: IconNode, title: string, text: string) {
  return `<a href="#${hash}">
    ${glyph(icon)}<span><strong>${title}</strong><small>${text}</small></span>${glyph(ChevronRight)}
  </a>`
}

export function home(canvas: HTMLCanvasElement, viewer: HTMLElement, loading: HTMLElement) {
  const label = canvas.getAttribute('aria-label')!
  document.title = 'Eco Campus · Home'
  document.body.classList.add('home')
  viewer.dataset.mode = 'home'
  viewer.setAttribute('aria-label', 'Campus overview')
  document.querySelector('header .identity')!.setAttribute('aria-current', 'page')
  document.getElementById('capture')!.hidden = true
  document.querySelector('.guide-tip')!.textContent =
    'Drag to orbit the campus. Scroll or pinch to zoom. Choose a place or open Studies, then select Eco Campus to return home.'
  // Use real links here so Back returns to the overview and links can open in new tabs.
  const menu = document.getElementById('studyMenu')!
  for (const button of menu.querySelectorAll('button')) {
    const link = document.createElement('a')
    link.href = '#' + (button.id === 'treeStudy' ? 'tree' : button.id)
    link.append(...button.childNodes)
    button.replaceWith(link)
  }
  menu.querySelector('a[href="#home"]')!.remove()
  menu.querySelectorAll('a[href="#expansion"], a[href="#terrain"]').forEach((link) => link.remove())

  const toast = document.getElementById('toast')!
  viewer.innerHTML = `
    <section class="home-index" aria-labelledby="home-title">
      <div>
        <h2 id="home-title">Campus overview</h2>
        <p>A five-level tree building anchors this 30-hectare research campus in the Amazon.</p>
        <a class="home-open" href="#campus">Explore central campus ${glyph(ArrowRight)}</a>
        <nav class="home-places" aria-label="Explore places">
          ${destination('interior', Building2, 'Tree building', 'Rooms, terraces and roof garden')}
          ${destination('expansion', Map, 'Master plan', 'Eight zones and four journeys')}
          ${destination('terrain', Mountain, 'Terrain', 'Forest walks and water levels')}
        </nav>
      </div>
    </section>
    <section class="home-model" aria-label="Central campus preview">
      <div class="home-tools">
        <button id="homeDome" aria-pressed="false">${glyph(Globe)}Dome</button>
        <button id="homeReset" title="Reset view" aria-label="Reset view">${glyph(RotateCcw)}</button>
      </div>
      <span class="home-hint">${glyph(Orbit)}Drag to orbit</span>
    </section>`
  const preview = viewer.querySelector<HTMLElement>('.home-model')!
  preview.prepend(canvas)
  preview.append(loading)
  viewer.append(toast)
  canvas.setAttribute(
    'aria-label',
    'Central campus in 3D. Drag or use arrow keys to orbit. Scroll or pinch to zoom.',
  )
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
    loading.hidden = true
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
  const dome = document.getElementById('homeDome')!
  dome.onclick = () => {
    layers.dome = !layers.dome
    dome.setAttribute('aria-pressed', String(layers.dome))
    model.sync('campus', layers, 0)
    light.relight()
    draw()
  }
  resetButton.onclick = resetView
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

  return (reuseCampus: boolean) => {
    cancelAnimationFrame(pending)
    observer.disconnect()
    canvas.removeEventListener('keydown', onKey)
    controls.dispose()
    // The central views can keep the already uploaded geometry and shaders.
    if (reuseCampus) {
      canvas.setAttribute('aria-label', label)
      delete canvas.dataset.ready
      light.relight()
      return campus
    }
    model.dispose()
    light.dispose()
  }
}
