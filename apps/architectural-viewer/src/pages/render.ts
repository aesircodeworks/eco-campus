import {
  Mesh,
  type Object3D,
  type OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
  Group,
  ShapeGeometry,
  MeshBasicMaterial,
  LineBasicMaterial,
  EdgesGeometry,
  LineSegments,
  DoubleSide,
} from 'three'
import { studio } from '../rendering/studio'
import type { Part } from './geometry'
import { isometricCamera, type Extent } from './isometric'

// Fit, interaction and the offline audit share one white-model lighting pass.
export function createIsometricStage(canvas: HTMLCanvasElement) {
  const scene = new Scene()
  const light = studio(scene, canvas)
  const { sun } = light
  const subject = new Group()
  const floor = new Mesh(
    new PlaneGeometry(1, 1),
    new ShadowMaterial({ color: 0x50635b, opacity: 0.21, depthWrite: false }),
  )
  floor.receiveShadow = true
  floor.rotation.x = -Math.PI / 2
  scene.add(subject, floor, sun.target)
  const sunDirection = new Vector3(-0.52, 1, 0.42).normalize()
  let extent: Extent | undefined
  // An isolated flush finish has no side faces or cast shadow. Trace its
  // real perimeter, including holes, without inventing a slab thickness.
  const paper = new MeshBasicMaterial({ color: 0xfffefa, side: DoubleSide })
  const outline = new LineBasicMaterial({
    color: 0x82968d,
    transparent: true,
    opacity: 0.8,
    depthTest: false,
  })
  let releaseSurface: (() => void) | undefined

  function select(parts: readonly Part[], next: Extent, overlay?: Object3D) {
    releaseSurface?.()
    releaseSurface = undefined
    subject.clear()
    // Flatten only after the inheritance walk. A tagged child may be in
    // scope even if its Mesh parent is not. Retain the original world matrix.
    for (const { mesh } of parts) {
      mesh.matrix.copy(mesh.matrixWorld)
      mesh.matrixAutoUpdate = false
      subject.add(mesh)
    }
    if (parts.length === 1 && parts[0].mesh.geometry instanceof ShapeGeometry) {
      const { mesh } = parts[0]
      const original = mesh.material
      mesh.material = paper
      const line = new LineSegments(new EdgesGeometry(mesh.geometry), outline)
      line.matrixAutoUpdate = false
      line.matrix.copy(mesh.matrix)
      subject.add(line)
      releaseSurface = () => {
        mesh.material = original
        line.geometry.dispose()
      }
    }
    if (overlay) subject.add(overlay)
    extent = next
    const { focus, size, bounds } = extent
    const radius = size.length() * 0.58
    floor.scale.setScalar(radius * 6)
    floor.position.set(focus.x, bounds.min.y - radius * 0.001, focus.z)
    sun.position.copy(focus).addScaledVector(sunDirection, radius * 2)
    sun.target.position.copy(focus)
    Object.assign(sun.shadow.camera, { near: radius * 0.25, far: radius * 4 })
    sun.shadow.camera.updateProjectionMatrix()
    light.relight()
  }
  let previousWidth = 0, previousHeight = 0
  function draw(w: number, h: number, requested?: OrthographicCamera | PerspectiveCamera) {
    if (!extent || w <= 0 || h <= 0) return
    const camera = requested ?? isometricCamera(extent, w, h)
    const radius = extent.size.length() * 0.58
    if (previousWidth !== w || previousHeight !== h) {
      light.resize(w, h)
      previousWidth = w
      previousHeight = h
    }
    const resolution = Math.min(
      light.renderer.capabilities.maxTextureSize,
      Math.max(w, h) > 900 ? 2048 : 1024,
    )
    if (sun.shadow.mapSize.x !== resolution) {
      sun.shadow.mapSize.setScalar(resolution)
      sun.shadow.dispose()
      sun.shadow.map = null
      light.relight()
    }
    light.draw(camera, true, radius)
    if (light.renderer.getContext().isContextLost()) return
    return camera
  }
  return {
    select,
    draw,
    relight: light.relight,
    dispose() {
      releaseSurface?.()
      paper.dispose()
      outline.dispose()
      subject.clear()
      floor.geometry.dispose()
      floor.material.dispose()
      light.dispose()
    },
  }
}
