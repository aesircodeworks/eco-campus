import * as T from 'three'
import { createElement, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, X } from 'lucide'
import {
  deckLevel,
  terrainJourneys,
  walkNetwork,
  nearest,
  stepOnDeck,
  type JourneyKey,
} from '@aesircodeworks/eco-campus/terrain'

export function fieldWalk(
  viewer: HTMLElement,
  canvas: HTMLCanvasElement,
  draw: () => void,
  exit: () => void,
  signal: AbortSignal,
) {
  const camera = new T.PerspectiveCamera(66, 1, 0.08, 1200)
  const keys = new Set<string>()
  let heading = 0,
    offset = 0,
    pitch = 0.015,
    enabled = false,
    free = false
  let pose = { x: 0, y: 0, z: 0, index: 0 }
  let drag: { x: number; y: number; id: number } | undefined
  viewer.insertAdjacentHTML(
    'beforeend',
    `<div id="tx-walkbar" hidden>
    <div id="tx-motion"><button id="tx-free">Explore freely</button>
      <span id="tx-hint">Drag to look around</span><span id="tx-elevation"></span>
      <button id="tx-exit" aria-label="Exit ground view">${createElement(X).outerHTML}</button></div>
    <div id="tx-step" hidden></div></div>`,
  )
  const bar = viewer.querySelector<HTMLElement>('#tx-walkbar')!
  const action = viewer.querySelector<HTMLButtonElement>('#tx-free')!
  const pad = viewer.querySelector<HTMLElement>('#tx-step')!
  const hint = viewer.querySelector<HTMLElement>('#tx-hint')!
  const elevation = viewer.querySelector<HTMLElement>('#tx-elevation')!
  viewer.querySelector<HTMLButtonElement>('#tx-exit')!.onclick = exit
  const axes = ['KeyA', 'KeyW', 'KeyS', 'KeyD']
  for (const [i, icon] of [ArrowLeft, ArrowUp, ArrowDown, ArrowRight].entries()) {
    const btn = document.createElement('button')
    btn.setAttribute('aria-label', ['Step left', 'Forward', 'Backward', 'Step right'][i])
    btn.append(createElement(icon))
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId)
      keys.add(axes[i])
    }
    btn.onlostpointercapture = () => keys.delete(axes[i])
    pad.append(btn)
  }
  window.addEventListener('blur', () => keys.clear(), { signal })
  document.addEventListener('visibilitychange', () => keys.clear(), { signal })
  function walkKey(e: KeyboardEvent) {
    if (enabled && free && !e.altKey && !e.ctrlKey && !e.metaKey && axes.includes(e.code)) {
      e.preventDefault()
      keys.add(e.code)
    }
  }
  window.addEventListener('keydown', walkKey, { signal })
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })
  function update() {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    camera.position.set(pose.x, pose.z + 1.64, -pose.y)
    camera.rotation.set(pitch, -(heading + offset), 0, 'YXZ')
    camera.updateMatrixWorld()
    elevation.textContent = walkNetwork[pose.index].id + '   /   Z ' + pose.z.toFixed(2) + ' m'
    draw()
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled || !e.isPrimary) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!enabled || drag?.id !== e.pointerId) return
    offset -= (e.clientX - drag.x) * 0.005
    pitch = T.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.004, -1.16, 1.16)
    drag.x = e.clientX
    drag.y = e.clientY
    update()
  })
  canvas.addEventListener('lostpointercapture', () => {
    drag = undefined
  })
  function sample(key: JourneyKey, metres: number) {
    if (!enabled || free) return
    const route = terrainJourneys[key]
    // Leave room for the eye at both ends and soften turns without cutting corners.
    const d = T.MathUtils.clamp(metres, 0.9, route.length - 1.05)
    const [x, y] = route.at(d),
      [u, v] = route.at(d + 2.5),
      [a, b] = route.at(d - 2.5)
    heading = Math.atan2(u - a, v - b)
    const z = deckLevel(key, y, x)
    const index = walkNetwork.findIndex((p) => nearest(p, x, y).distance < 0.01)
    if (index < 0) throw new Error('Missing walk surface on ' + key)
    pose = { x, y, z, index }
    update()
  }
  function setFree(on: boolean) {
    free = on
    keys.clear()
    viewer.classList.toggle('tx-free', on)
    action.textContent = on ? 'Back to route' : 'Explore freely'
    hint.textContent = on ? 'WASD to walk · Drag to look' : 'Drag to look around'
    pad.hidden = !on
  }
  function enable(on: boolean) {
    enabled = on
    drag = undefined
    offset = 0
    pitch = 0.015
    setFree(false)
    viewer.classList.toggle('tx-walking', on)
    bar.hidden = !on
    if (on) canvas.focus({ preventScroll: true })
  }
  function step(dt: number) {
    if (!free || !keys.size) return
    const forward = +keys.has('KeyW') - +keys.has('KeyS')
    const across = +keys.has('KeyD') - +keys.has('KeyA')
    const s = Math.sin(heading + offset),
      c = Math.cos(heading + offset)
    const speed = (2.4 * Math.min(dt, 0.15)) / Math.max(1, Math.hypot(forward, across))
    pose = stepOnDeck(
      pose.index,
      pose.x,
      pose.y,
      (s * forward + c * across) * speed,
      (c * forward - s * across) * speed,
    )
    update()
  }
  return {
    camera,
    enable,
    sample,
    step,
    action,
    setFree,
    get active() {
      return enabled
    },
    get free() {
      return free
    },
  }
}
