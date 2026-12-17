import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createCampus } from '@aesircodeworks/eco-campus'
import { plates, type Point, type XYZ } from '@aesircodeworks/eco-campus/core'
import { labelLayout, type Bounds } from './labels'
import { studio } from './studio'
import { floorTransition } from '../camera/floorTransition'

export type Projection = {
  w: number
  h: number
  plan: boolean
  heading: number
  camera: T.OrthographicCamera
  project: (p: Readonly<XYZ>) => Point
  placeLabel: ReturnType<typeof labelLayout>
}

// Both building studies use the same cutaway, floor transition and orbit pivot.
export function studyModel(canvas: HTMLCanvasElement) {
  const scene = new T.Scene(),
    light = studio(scene, canvas)
  const model = createCampus(
    {},
    { safetyStudy: true, omit: ['dome', 'pavilions', 'groves', 'people'] },
  )
  scene.add(model.root)
  const studioFloor = model.root.getObjectByName('Studio floor')!
  const tower = model.levels.map((level, i) => {
    const group = level.getObjectByName('West egress')!
    model.root.add(group)
    group.position.z = plates[i].z
    return group
  })
  for (const d of model.doors.values()) d.open()
  model.update(2)

  return { model, light, studioFloor, tower }
}
export function studyCamera(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  hud: HTMLElement,
  { light, model }: Pick<ReturnType<typeof studyModel>, 'light' | 'model'>,
  draw: (view: Projection) => void,
  width = 58,
  height = 61,
  distance = 1,
) {
  const camera = new T.OrthographicCamera(-30, 30, 30, -30, 0.1, 400 * distance)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = false
  controls.minZoom = 0.66
  controls.maxZoom = 13
  controls.maxPolarAngle = 1.33
  controls.screenSpacePanning = false
  const transition = floorTransition(canvas, hud)
  let w = 0,
    h = 0,
    dirty = true,
    plan = false,
    floor: number | undefined
  const position = (p: Point, z = 0) => new T.Vector3(p[0], z, -p[1])
  function center(p: Point = [0, 0], zoom = 1) {
    const offset = camera.position.clone().sub(controls.target)
    controls.target.copy(position(p, plates[floor ?? 0].z))
    camera.position.copy(controls.target).add(offset)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    controls.update()
    dirty = true
  }
  function orient(top: boolean) {
    plan = top
    controls.enableRotate = !top
    camera.position
      .copy(controls.target)
      .add(
        (top ? new T.Vector3(0, 85, 0.001) : new T.Vector3(-21, 58, 55)).multiplyScalar(distance),
      )
    controls.update()
    dirty = true
  }
  canvas.tabIndex = 0
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'Home') {
      center()
      return
    }
    if (e.key === '+' || e.key === '-') {
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * (e.key === '+' ? 1.25 : 0.8),
        controls.minZoom,
        controls.maxZoom,
      )
      camera.updateProjectionMatrix()
      dirty = true
      return
    }
    if (plan || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const offset = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    offset.theta += e.key === 'ArrowLeft' ? -0.15 : e.key === 'ArrowRight' ? 0.15 : 0
    offset.phi = T.MathUtils.clamp(
      offset.phi + (e.key === 'ArrowUp' ? -0.1 : e.key === 'ArrowDown' ? 0.1 : 0),
      0.02,
      controls.maxPolarAngle,
    )
    camera.position.setFromSpherical(offset).add(controls.target)
    controls.update()
  })
  orient(false)
  function resize() {
    w = stage.clientWidth
    h = stage.clientHeight
    if (!w || !h) return
    light.resize(w, h)
    const scale = Math.min(w / width, h / height)
    camera.left = -(camera.right = w / (2 * scale))
    camera.bottom = -(camera.top = h / (2 * scale))
    camera.updateProjectionMatrix()
    dirty = true
  }
  // Read the React toolbars on layout changes, outside the animation loop.
  const tools = stage.querySelectorAll<HTMLElement>('.sp-float, .sp-caption, #spLegend')
  let bounds: Bounds[] = []
  const toolObserver = new ResizeObserver(() => {
    const origin = stage.getBoundingClientRect()
    bounds = Array.from(tools)
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height)
      .map((rect) => ({
        left: rect.left - origin.left,
        right: rect.right - origin.left,
        top: rect.top - origin.top,
        bottom: rect.bottom - origin.top,
      }))
    dirty = true
  })
  toolObserver.observe(stage)
  tools.forEach((element) => toolObserver.observe(element))
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  resize()
  controls.addEventListener('change', () => {
    dirty = true
  })

  function render() {
    if (floor === undefined || !dirty || !w || !h) return
    dirty = false
    const project = ([x, y, z]: Readonly<XYZ>): Point => {
      const q = position([x, y], z).project(camera)
      return [((1 + q.x) * w) / 2, ((1 - q.y) * h) / 2]
    }
    draw({
      camera,
      plan,
      heading: controls.getAzimuthalAngle(),
      project,
      w,
      h,
      placeLabel: labelLayout(w, h, bounds),
    })
    transition.play()
    canvas.dataset.ready = 'true'
  }
  function frame() {
    render()
    pending = requestAnimationFrame(frame)
  }
  let pending = requestAnimationFrame(frame)

  function show(next: number, focus?: Point, zoom = 1, shift = 0) {
    const last = floor
    if (last !== undefined && last !== next) transition.prepare(next - last)
    floor = next
    if (focus) center(focus, zoom)
    const dy = shift + (focus || last === undefined ? 0 : plates[next].z - plates[last].z)
    if (dy) {
      camera.position.y += dy
      controls.target.y += dy
      controls.update()
    }
    dirty = true
    render()
  }
  return {
    dispose() {
      cancelAnimationFrame(pending)
      observer.disconnect()
      toolObserver.disconnect()
      transition.dispose()
      controls.dispose()
      model.dispose()
      light.dispose()
    },
    fitSpan(x: number, y: number) {
      width = x
      height = y
      resize()
    },
    show,
    orient,
    center,
    zoom: (factor: number) => {
      camera.zoom = T.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom)
      camera.updateProjectionMatrix()
      dirty = true
    },
  }
}
