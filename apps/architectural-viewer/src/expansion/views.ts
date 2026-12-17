import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { dimensions } from '@aesircodeworks/eco-campus/expansion'

const radius = 1150
const angle = 0.34,
  altitude = 0.82
const northUp = Math.PI / 2 - 0.0001

export function siteViews(canvas: HTMLCanvasElement, draw: () => void) {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 2300)
  const orbit = new OrbitControls(camera, canvas)
  orbit.screenSpacePanning = false
  orbit.minPolarAngle = 0.0001
  orbit.maxPolarAngle = 1.32
  orbit.enableDamping = false
  orbit.addEventListener('change', draw)
  let width = 1,
    height = 1,
    freeW = 1,
    freeH = 1,
    plan = false
  let moving: ((time: number) => boolean) | undefined
  function set(position: T.Vector3, heading: number, alt: number, zoom: number) {
    const horizontal = radius * Math.cos(alt)
    camera.zoom = T.MathUtils.clamp(zoom, orbit.minZoom, orbit.maxZoom)
    camera.position
      .set(horizontal * Math.sin(heading), radius * Math.sin(alt), horizontal * Math.cos(heading))
      .add(position)
    orbit.target.copy(position)
    camera.updateProjectionMatrix()
    orbit.update()
    camera.updateMatrixWorld()
    draw()
  }
  function resize(w: number, h: number, left: number, top: number, bottom: number) {
    width = w
    height = h
    freeW = Math.max(120, w - left - (w <= 520 ? 12 : 38))
    freeH = Math.max(120, h - top - bottom)
    orbit.minZoom = Math.min(freeW / 1150, freeH / 1060)
    orbit.maxZoom = Math.min(45, Math.max(12, freeW / 18))
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    camera.setViewOffset(w, h, -left / 2, (bottom - top) / 2, w, h)
    camera.updateProjectionMatrix()
    draw()
  }
  function focus(rect: readonly number[], immediate = false, reset = false) {
    const d = dimensions(rect)
    const dest = new T.Vector3(d.x, 0, -d.y)
    const start = orbit.target.clone(),
      startZoom = camera.zoom
    const startHeading = orbit.getAzimuthalAngle(),
      startAlt = Math.PI / 2 - orbit.getPolarAngle()
    const heading = plan
      ? 0
      : reset || startAlt > 1.54
        ? width <= 520 && d.width > 400
          ? 0.61
          : angle
        : startHeading
    const endAlt = plan ? northUp : reset || startAlt > 1.54 ? altitude : Math.max(0.63, startAlt)
    const c = Math.abs(Math.cos(heading)),
      s = Math.abs(Math.sin(heading))
    const close = d.width < 70
    const spanW = d.width * c + d.depth * s
    const spanH =
      (d.depth * c + d.width * s) * Math.sin(endAlt) +
      (plan ? 0 : close ? 10 : 34) * Math.cos(endAlt)
    const zoom =
      Math.min(freeW / Math.max(spanW, 32), freeH / Math.max(spanH, 28)) *
      (close ? 0.75 : d.width > 400 ? 0.96 : 0.83)
    if (close && !plan) dest.y = 2.5
    const startTime = performance.now()
    const delta = Math.atan2(Math.sin(heading - startHeading), Math.cos(heading - startHeading))
    moving = (time) => {
      const t =
        immediate || matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 1
          : T.MathUtils.clamp((time - startTime) / 740, 0, 1)
      const u = t * t * (3 - 2 * t)
      set(
        start.clone().lerp(dest, u),
        startHeading + delta * u,
        startAlt + (endAlt - startAlt) * u,
        startZoom * Math.pow(zoom / startZoom, u),
      )
      return t < 1
    }
    if (!moving(startTime)) moving = undefined
  }
  function cancel() {
    moving = undefined
  }
  orbit.addEventListener('start', cancel)
  function project(x: number, y: number, z = 0) {
    const p = new T.Vector3(x, z, -y).project(camera)
    return { x: ((p.x + 1) * width) / 2, y: ((1 - p.y) * height) / 2 }
  }
  return {
    camera,
    orbit,
    project,
    resize,
    focus,
    cancel,
    get plan() {
      return plan
    },
    setPlan(on: boolean) {
      plan = on
      orbit.enableRotate = !on
      orbit.mouseButtons.LEFT = on ? T.MOUSE.PAN : T.MOUSE.ROTATE
      orbit.touches.ONE = on ? T.TOUCH.PAN : T.TOUCH.ROTATE
    },
    follow([x, y]: number[]) {
      cancel()
      set(
        new T.Vector3(x, 0, -y),
        orbit.getAzimuthalAngle(),
        plan ? northUp : Math.max(0.66, Math.PI / 2 - orbit.getPolarAngle()),
        Math.min(freeW, freeH) / 105,
      )
    },
    zoom(by: number) {
      cancel()
      camera.zoom = T.MathUtils.clamp(camera.zoom * by, orbit.minZoom, orbit.maxZoom)
      camera.updateProjectionMatrix()
      draw()
    },
    tick(now: number) {
      if (moving && !moving(now)) cancel()
    },
  }
}
