import type { Pose } from './camera'
import type { Walk } from './walk'

type Point = { x: number; y: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// No pointer lock. Only an active gesture, held key or held walk button
// schedules frames. Pointer capture keeps a drag inside the model controls.
export function controls(
  canvas: HTMLCanvasElement, pose: Pose, walk: Walk | undefined,
  paint: () => void, commit: () => void, reset: () => void,
) {
  const held = new Set<string>()
  const pointers = new Map<number, Point>()
  let frame = 0
  let last = 0
  let orbiting = false
  let multiTouch = false
  const abort = new AbortController()
  const signal = abort.signal

  function pan(dx: number, dy: number) {
    const scale = 2 / (canvas.clientHeight * pose.zoom)
    pose.panX = clamp(pose.panX - dx * scale, -4, 4)
    pose.panY = clamp(pose.panY + dy * scale, -4, 4)
  }
  function turn(dx: number, dy: number) {
    if (walk) walk.look(dx * 0.006, -dy * 0.006)
    else if (pose.angles) {
      const a = pose.angles
      a.observerAzimuthDeg = ((a.observerAzimuthDeg + dx * 0.35) % 360 + 360) % 360
      a.observerInclinationDeg = clamp(a.observerInclinationDeg + dy * 0.28, 1, 89)
      orbiting = true
    } else pan(dx, dy)
  }
  function zoom(factor: number) {
    if (walk || !Number.isFinite(factor)) return
    pose.zoom = clamp(pose.zoom * factor, 0.25, 12)
    paint()
  }
  function finish() {
    multiTouch = false
    if (orbiting) commit()
    orbiting = false
  }
  function tick(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.06)
    last = now
    const key = (k: string) => Number(held.has(k))
    const dx = key('ArrowRight') - key('ArrowLeft')
    const dy = key('ArrowDown') - key('ArrowUp')
    if (dx || dy) turn(dx * 210 * dt, dy * 210 * dt)
    const x = key('KeyD') - key('KeyA')
    const y = key('KeyW') - key('KeyS')
    if (walk) {
      const step = 2.5 * dt / Math.max(1, Math.hypot(x, y))
      walk.move(x * step, y * step)
    } else pan(-x * 230 * dt, y * 230 * dt)
    paint()
    if (held.size) frame = requestAnimationFrame(tick)
  }
  function hold(code: string, down: boolean) {
    if (down) {
      held.add(code)
      if (!frame) {
        // A tap may begin and end before the first animation frame.
        const now = performance.now()
        last = now - 1000 / 60
        tick(now)
      }
      return
    }
    held.delete(code)
    if (!held.size) {
      cancelAnimationFrame(frame)
      frame = 0
      if (!pointers.size) finish()
    }
  }
  function stop() {
    pointers.clear()
    held.clear()
    cancelAnimationFrame(frame)
    frame = 0
    finish()
  }
  canvas.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.code))
      hold(event.code, true)
    else if (event.key === '+' || event.key === '=') zoom(1.25)
    else if (event.key === '-') zoom(0.8)
    else if (event.key === 'Home') reset()
    else return
    event.preventDefault()
  }, { signal })
  canvas.addEventListener('keyup', (e) => {
    if (held.has(e.code)) hold(e.code, false)
  }, { signal })
  canvas.addEventListener('blur', stop, { signal })
  window.addEventListener('blur', stop, { signal })
  document.addEventListener('visibilitychange', stop, { signal })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  canvas.addEventListener('wheel', (e) => {
    if (walk) return
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -300, 300) * 0.002))
  }, { signal, passive: false })
  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size > 1) multiTouch = true
  }, { signal })
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const q = { x: e.clientX, y: e.clientY }
    const dx = q.x - p.x, dy = q.y - p.y
    pointers.set(e.pointerId, q)
    if (pointers.size === 2 && !walk) {
      const other = [...pointers.values()].find((v) => v !== q)!
      pan(dx / 2, dy / 2)
      if (distance(p, other) > 2) zoom(distance(q, other) / distance(p, other))
    } else if (pointers.size === 1) {
      // Lifting one finger after a pinch must not start an orbit or change the URL.
      if (multiTouch && pose.angles) return
      if (!walk && (e.shiftKey || e.buttons & 6)) pan(dx, dy)
      else turn(dx, dy)
    }
    paint()
  }, { signal })
  function up(event: PointerEvent) {
    pointers.delete(event.pointerId)
    if (!pointers.size) finish()
  }
  canvas.addEventListener('pointerup', up, { signal })
  canvas.addEventListener('lostpointercapture', up, { signal })
  canvas.addEventListener('pointercancel', up, { signal })
  return {
    hold, zoom, reset,
    dispose() {
      abort.abort()
      cancelAnimationFrame(frame)
    },
  }
}
