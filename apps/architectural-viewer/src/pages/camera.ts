import { Matrix4, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { bearing, type Position, type Representation } from '@aesircodeworks/eco-campus/view'
import type { Extent } from './isometric'

export type Angles = { observerAzimuthDeg: number; observerInclinationDeg: number }
export type Pose = {
  angles?: Angles
  zoom: number
  panX: number
  panY: number
}

export function poseFor(r: Representation): Pose {
  return {
    angles: r.kind === 'axonometric' || r.kind === 'exploded'
      ? { observerAzimuthDeg: r.observerAzimuthDeg, observerInclinationDeg: r.observerInclinationDeg }
      : undefined,
    zoom: 1, panX: 0, panY: 0,
  }
}

export function orientation(r: Representation, angles?: Angles) {
  const zero = new Vector3()
  const vertical = new Vector3(0, 1, 0)
  if (r.kind === 'plan') {
    const [east, north] = bearing(r.upAzimuthDeg)
    return new Matrix4().lookAt(vertical, zero, new Vector3(east, 0, -north))
  }
  if (angles) {
    const [east, north] = bearing(angles.observerAzimuthDeg)
    const pitch = angles.observerInclinationDeg * Math.PI / 180
    const direction = new Vector3(east * Math.cos(pitch), Math.sin(pitch), -north * Math.cos(pitch))
    return new Matrix4().lookAt(direction, zero, vertical)
  }
  return new Matrix4()
}

export const scenePoint = (p: Pick<Position, 'x' | 'y' | 'z'>) => new Vector3(p.x, p.z, -p.y)

export function viewCamera(
  r: Representation, extent: Extent, pose: Pose, w: number, h: number,
) {
  if (r.kind === 'perspective') {
    const camera = new PerspectiveCamera(r.verticalFieldOfViewDeg, w / h, 0.025, 200)
    camera.position.copy(scenePoint(r.viewpoint))
    camera.lookAt(scenePoint(r.focus))
    camera.updateMatrixWorld()
    return camera
  }
  const rotation = orientation(r, pose.angles)
  const { size, focus } = extent
  const aspect = w / h
  const half = Math.max(size.x / aspect, size.y) * 0.56
  const distance = size.length()
  const camera = new OrthographicCamera(-half * aspect, half * aspect, half, -half,
    distance * 0.1, distance * 2)
  camera.zoom = pose.zoom
  camera.updateProjectionMatrix()
  camera.position.set(pose.panX * half, pose.panY * half, distance)
    .applyMatrix4(rotation).add(focus)
  camera.setRotationFromMatrix(rotation)
  camera.updateMatrixWorld()
  return camera
}
