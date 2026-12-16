import { Panel, Control, type Controls, Readout } from '@/components/Controls'
import * as T from 'three'
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, X } from 'lucide-react'
import {
  deckLevel,
  terrainJourneys,
  walkNetwork,
  nearest,
  stepOnDeck,
  type JourneyKey,
} from '@aesircodeworks/eco-campus/terrain'

export function WalkPad() {
  return (
    <Panel id="tx-walkbar" hidden>
      <div id="tx-motion">
        <Control id="tx-free">Free walk</Control>
        <span id="tx-hint">
          <Readout name="tx-hint">Drag to look around</Readout>
        </span>
        <span id="tx-elevation">
          <Readout name="tx-elevation" />
        </span>
        <Control id="tx-exit" aria-label="Exit walk route">
          <X />
        </Control>
      </div>
      <Panel id="tx-step" hidden>
        <Readout name="tx-step" />
      </Panel>
    </Panel>
  )
}
export function fieldWalk(
  ui: Controls,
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

  ui.click('tx-exit', exit)
  const axes = ['KeyA', 'KeyW', 'KeyS', 'KeyD']
  ui.content(
    'tx-step',
    [ArrowLeft, ArrowUp, ArrowDown, ArrowRight].map((Icon, i) => (
      <Control
        key={axes[i]}
        aria-label={['Step left', 'Forward', 'Backward', 'Step right'][i]}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          keys.add(axes[i])
        }}
        onLostPointerCapture={() => keys.delete(axes[i])}
      >
        <Icon />
      </Control>
    )),
  )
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
    ui.content('tx-elevation', walkNetwork[pose.index].id + '   /   Z ' + pose.z.toFixed(2) + ' m')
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
    ui.content('tx-free', on ? 'Back to route' : 'Free walk')
    ui.content('tx-hint', on ? 'WASD to walk · Drag to look' : 'Drag to look around')
    ui.show('tx-step', on)
  }
  function enable(on: boolean) {
    enabled = on
    drag = undefined
    offset = 0
    pitch = 0.015
    setFree(false)
    viewer.classList.toggle('tx-walking', on)
    ui.show('tx-walkbar', on)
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
    setFree,
    get active() {
      return enabled
    },
    get free() {
      return free
    },
  }
}
