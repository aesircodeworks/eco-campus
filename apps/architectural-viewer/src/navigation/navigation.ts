import { treeViews, type TreeView } from '../camera/treeViews'
import type { Entrance } from '@aesircodeworks/eco-campus/interactions'
import { lobbyX } from '@aesircodeworks/eco-campus/interactions'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { world } from '@aesircodeworks/eco-campus/three'
import { eyeHeight, plates, site, floorZ, domeY, type Mode } from '@aesircodeworks/eco-campus/core'
import {
  normalLayers,
  rise,
  stair,
  stairApproach,
  stairRadius,
  liftStops,
  type Layout,
  type Zone,
} from '@aesircodeworks/eco-campus/spatial'
import type { Entry } from '@aesircodeworks/eco-campus'

const rad = Math.PI / 180
// All cutaways share a projection. Only explicit framing commands fit a particular plate.
const referenceRadius = Math.max(...plates.map((p) => p.radius))
const [treeX, treeY] = site.tree.center
// Include the eccentric terraces even when orbiting on a narrow screen.
const treeReach = Math.max(
  ...plates.map((p) => p.radius + Math.hypot(p.center[0] - treeX, p.center[1] - treeY)),
)
const { clamp, lerp } = T.MathUtils
export function navigation(
  canvas: HTMLCanvasElement,
  redraw: () => void,
  layout: Layout,
  signal?: AbortSignal,
) {
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 720)
  const first = new T.PerspectiveCamera(65, 1, 0.08, 520)
  const controls = new OrbitControls(ortho, canvas)
  controls.maxPolarAngle = Math.PI * 0.48
  controls.minZoom = 0.42
  controls.maxZoom = 18
  controls.zoomToCursor = true
  controls.screenSpacePanning = true
  controls.rotateSpeed = 0.68
  controls.addEventListener('change', redraw)
  let mode: Mode = 'orbit'
  let level = 0
  const feet = { x: 0, y: -19, z: 0 }
  const flags = { ...normalLayers }
  let ratio = 1,
    floorRatio = 1,
    height = 1
  let margins: { left: number; right: number; structural?: boolean } = { left: 0, right: 0 }
  const keys = new Set<string>()
  const stick = new T.Vector2()
  let guided = false
  let yaw = 0,
    pitch = 0
  let drag: { x: number; y: number; id: number } | null = null
  let explosion = 0
  let explodeStart = 0,
    explodeFrom = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function baseHeight() {
    if (mode === 'orbit' || mode === 'plan') {
      const diameter = referenceRadius * 2
      const padding = mode === 'plan' ? (margins.structural ? 1.29 : 1.18) : 0.977
      return Math.max(diameter * padding, (2 * treeReach) / floorRatio)
    }
    if (mode === 'climate')
      return Math.max(
        72,
        76 / floorRatio,
        (49 * height) / Math.max(140, height - (margins.left ? 245 : 290)),
      )
    if (mode === 'energy') return Math.max(48, 62 / floorRatio)
    if (mode === 'water') return Math.max(66, 68 / floorRatio)
    if (mode === 'landscape') return Math.max(38, 38 / floorRatio)
    if (mode === 'tree') return Math.max(treeViews.whole.height, treeViews.whole.width / floorRatio)
    if (mode === 'envelope') return Math.max(51, 56 / floorRatio)
    if (mode === 'assembly') return Math.max(52, 58 / floorRatio)
    if (mode === 'exploded')
      return margins.structural ? Math.max(84, 60 / floorRatio) : Math.max(84, 106 / ratio)
    return Math.max(108, (ratio < 0.85 ? 133 : 166) / ratio)
  }
  function resize(w: number, h: number, insets = margins) {
    margins = insets
    height = h
    ratio = w / h
    const { left, right } = margins
    floorRatio = Math.max(1, w - left - right - 32) / h
    const size = baseHeight() / 2
    Object.assign(ortho, { top: size, bottom: -size, left: -size * ratio, right: size * ratio })
    // Shift the projection between the panels without moving the orbit pivot.
    if (
      (mode === 'orbit' ||
        mode === 'plan' ||
        mode === 'climate' ||
        mode === 'energy' ||
        mode === 'water' ||
        mode === 'landscape' ||
        mode === 'tree' ||
        mode === 'assembly' ||
        mode === 'envelope' ||
        (mode === 'exploded' && margins.structural)) &&
      (left !== right || mode === 'climate')
    )
      ortho.setViewOffset(w, h, (right - left) / 2, mode === 'climate' ? (left ? 43 : 15) : 0, w, h)
    else ortho.clearViewOffset()
    first.aspect = ratio
    first.updateProjectionMatrix()
    redraw()
  }
  function direction() {
    first.rotation.order = 'YXZ'
    first.rotation.set(pitch, -yaw, 0)
  }
  function walkHome(zone?: Zone, byLift = false) {
    const atRoof = !liftStops[level]
    const angle = stair.end + stairApproach
    const [x, y] = zone
      ? zone.eye
      : atRoof
        ? [stairRadius * Math.cos(angle), stairRadius * Math.sin(angle)]
        : byLift
          ? [lobbyX, 0]
          : level === 0
            ? [0, -19.4]
            : [0, -10.15]
    feet.x = x
    feet.y = y
    feet.z = plates[level].z
    first.position.copy(world(x, y, feet.z + eyeHeight))
    yaw = zone
      ? Math.atan2((zone.aim?.[0] ?? zone.x) - x, (zone.aim?.[1] ?? zone.y) - y)
      : atRoof
        ? Math.PI - angle
        : byLift
          ? Math.PI / 2
          : level === 0
            ? 0.09
            : 1.73
    pitch = zone?.support ? -0.26 : atRoof && !zone ? -0.51 : -0.055
    direction()
    redraw()
  }
  function guide(
    p: { x: number; y: number; z: number; yaw: number; pitch: number },
    floor: number,
    fov: number,
    follow = false,
  ) {
    guided = true
    level = floor
    feet.x = p.x
    feet.y = p.y
    feet.z = p.z
    first.position.x = feet.x
    first.position.z = -feet.y
    if (!follow) first.position.y = feet.z + eyeHeight
    yaw = p.yaw
    pitch = p.pitch
    if (first.fov !== fov) {
      first.fov = fov
      first.updateProjectionMatrix()
    }
    direction()
    redraw()
  }
  function release() {
    guided = false
    clear()
    first.fov = 65
    first.updateProjectionMatrix()
    redraw()
  }
  function studyView(
    at: [number, number, number],
    phi: number,
    theta: number,
    h: number,
    w: number,
    smooth = true,
  ) {
    fly(
      {
        at: world(...at),
        phi: phi * rad,
        theta: theta * rad,
        zoom: baseHeight() / Math.max(h, w / floorRatio),
      },
      smooth,
    )
  }
  function deckView(
    plan: boolean,
    focus?: { x: number; y: number; angle: number; size: number },
    smooth = true,
  ) {
    const p = plates[level]
    const angle = focus?.angle ?? (level === 1 ? 0 : level === 2 ? 224 * rad : -60 * rad)
    const size = focus?.size ?? p.radius * 2
    const height = Math.max(size * (plan ? 1.21 : focus ? 0.86 : 0.974), (size * 1.12) / floorRatio)
    controls.enableRotate = !plan
    controls.mouseButtons.LEFT = plan ? T.MOUSE.PAN : T.MOUSE.ROTATE
    controls.touches.ONE = plan ? T.TOUCH.PAN : T.TOUCH.ROTATE
    fly(
      {
        at: world(focus?.x ?? p.center[0], focus?.y ?? p.center[1], p.z + (focus ? 0.65 : 0.22)),
        phi: plan ? 0.00001 : (focus ? 58 : 44) * rad,
        theta: plan ? 0 : angle + Math.PI / 2 + (focus ? 0.29 : 0),
        zoom: baseHeight() / height,
      },
      smooth,
    )
  }
  function treeView(view: TreeView, smooth = true) {
    const { z, phi, theta, height, width } = treeViews[view]
    fly(
      {
        at: world(treeX, treeY, z),
        phi: phi * rad,
        theta: theta * rad,
        zoom: baseHeight() / Math.max(height, width / floorRatio),
      },
      smooth,
    )
  }
  function walkGarden() {
    guide({ x: 0, y: -9.35, z: 0, yaw: 0, pitch: -0.04 }, 0, 65)
    release()
  }
  function doorView(d: Entrance, smooth = true) {
    const h = Math.max(d.floor ? 6.85 : 8.15, (d.width + 4.2) / floorRatio)
    fly(
      {
        at: world(d.x, d.y, plates[d.floor].z + (d.floor ? 1.65 : 1.9)),
        theta: d.angle + 0.13,
        phi: 83 * rad,
        zoom: baseHeight() / h,
      },
      smooth,
    )
  }
  function walkAtDoor(d: Entrance) {
    const [x, y] = d.at(0, d.floor ? 1.84 : -5.2)
    guide(
      { x, y, z: plates[d.floor].z, yaw: (d.floor ? Math.PI : 0) - d.angle, pitch: -0.045 },
      d.floor,
      65,
    )
    release()
  }
  function stairDetail(smooth = true) {
    const size = Math.max(11.2, 15.4 / floorRatio)
    fly(
      {
        at: world(8.9, 0, plates[level].z + (level === 4 ? 0.4 : 2.46)),
        phi: (level === 4 ? 32 : 59) * rad,
        theta: 69 * rad,
        zoom: baseHeight() / size,
      },
      smooth,
    )
  }
  function lookAtZone(zone: Zone) {
    if (mode === 'walk') {
      walkHome(zone)
      return
    }
    const plan = mode === 'plan'
    const zoom =
      baseHeight() /
      Math.max(zone.support ? 6.5 : 12, zone.radius * 2.26, (zone.radius * 2.8) / ratio)
    fly({
      at: world(zone.x, zone.y, zone.z + 0.8),
      phi: plan ? 0.00001 : (zone.support ? 30 : 47) * rad,
      theta: plan ? 0 : zone.angle - Math.PI / 2,
      zoom,
    })
  }
  function choose(i: number) {
    const dz = plates[i].z - plates[level].z
    level = i
    if (mode === 'walk') walkHome(undefined, true)
    else if (dz && (mode === 'orbit' || mode === 'plan')) {
      // Elevation is Three.js Y. Transfer the current view, including any manual pan,
      // along the common tree axis rather than following the offset plate centers.
      // A quick second choice during a view change must still finish the
      // requested framing, especially the north-up projection in Plan.
      if (flight && flight.to.at.x === treeX && flight.to.at.z === -treeY) {
        flight.from.at.y += dz
        flight.to.at.y += dz
      } else flight = null
      controls.target.y += dz
      ortho.position.y += dz
      ortho.updateMatrixWorld()
      redraw()
    }
  }
  function state() {
    const s = new T.Spherical().setFromVector3(ortho.position.clone().sub(controls.target))
    return { phi: s.phi, theta: s.theta, zoom: ortho.zoom, at: controls.target.clone() }
  }
  type Pose = ReturnType<typeof state>
  let flight: null | { start: number; from: Pose; to: Pose } = null
  function apply(s: Pose) {
    controls.target.copy(s.at)
    ortho.position.setFromSphericalCoords(289, s.phi, s.theta).add(s.at)
    ortho.zoom = s.zoom
    ortho.updateProjectionMatrix()
    controls.update()
    redraw()
  }
  function fly(pose: Pose, smooth = true) {
    if (!smooth || reduced) {
      flight = null
      apply(pose)
      return
    }
    const from = state()
    const delta = pose.theta - from.theta
    pose.theta = from.theta + Math.atan2(Math.sin(delta), Math.cos(delta))
    flight = { from, to: pose, start: performance.now() }
    redraw()
  }
  function interrupt() {
    if (flight && mode === 'plan' && controls.getPolarAngle() > 0.001) apply(flight.to)
    flight = null
  }
  controls.addEventListener('start', interrupt)
  function floorFrame() {
    const plate = plates[level]
    return { at: world(treeX, treeY, plate.z), zoom: referenceRadius / plate.radius }
  }
  function home(smooth = true) {
    if (mode === 'walk') {
      walkHome()
      redraw()
      return
    }
    if (mode === 'climate')
      return fly({ at: world(0, 0, 15), phi: 69 * rad, theta: 29 * rad, zoom: 1 }, smooth)
    if (mode === 'energy') return studyView([0, 0, 14.6], 76, 10, 48, 62, smooth)
    if (mode === 'water') return studyView([0, 4, 9], 63, 157, 66, 68, smooth)
    if (mode === 'landscape') return deckView(false, undefined, smooth)
    if (mode === 'tree') return treeView('whole', smooth)
    if (mode === 'envelope') {
      fly({ at: world(0, 0, 15.3), phi: 72 * rad, theta: 22 * rad, zoom: 1 }, smooth)
      return
    }
    if (mode === 'assembly') {
      fly({ at: world(treeX, treeY, 9.3), phi: 64 * rad, theta: 33 * rad, zoom: 1 }, smooth)
      return
    }
    const plan = mode === 'plan',
      split = mode === 'exploded'
    if (plan || mode === 'orbit') {
      fly(
        {
          phi: plan ? 0.00001 : 42 * rad,
          theta: plan ? 0 : 15 * rad,
          ...floorFrame(),
        },
        smooth,
      )
      return
    }
    const phi = plan ? 0.00001 : (split ? 68 : ratio < 0.85 ? 43 : 55) * rad
    const theta = plan ? 0 : (split ? 34 : ratio < 0.85 ? 13 : 26) * rad
    fly({ phi, theta, zoom: 1, at: world(0, split ? 0 : domeY, plan ? 0 : split ? 25 : 5) }, smooth)
  }
  function set(next: Mode) {
    keys.clear()
    stick.set(0, 0)
    drag = null
    flight = null
    const previous = mode
    mode = next
    explodeStart = performance.now()
    explodeFrom = explosion
    controls.enabled = mode !== 'walk'
    controls.enableRotate = mode !== 'plan'
    controls.mouseButtons.LEFT = mode === 'plan' ? T.MOUSE.PAN : T.MOUSE.ROTATE
    controls.touches.ONE = mode === 'plan' ? T.TOUCH.PAN : T.TOUCH.ROTATE
    // Preserve the apparent scale across orthographic mode transitions.
    const old = ortho.top
    resize(canvas.clientWidth, canvas.clientHeight)
    ortho.zoom *= ortho.top / old
    home(
      previous !== 'walk' &&
        mode !== 'walk' &&
        ![previous, mode].some((m) => m === 'campus' || m === 'exploded'),
    )
  }
  function zoom(multiple: number) {
    if (mode === 'walk') return
    interrupt()
    ortho.zoom = clamp(ortho.zoom * multiple, controls.minZoom, controls.maxZoom)
    ortho.updateProjectionMatrix()
    controls.update()
    redraw()
  }
  function focus(item: Entry) {
    if (mode === 'walk') return
    const plan = mode === 'plan'
    const index = plates.findIndex((p) => p.id === item.id)
    if (index >= 0 && mode !== 'exploded') {
      home()
      return
    }
    const vertical = index >= 0 ? 4 : item.top - item.z
    const size = Math.max(
      (item.r * 2 + vertical * 0.74) * 1.35,
      (item.r * 2 + 6) / (ratio * (ratio > 1.1 ? 0.61 : 0.86)),
      22,
    )
    const target = world(item.x, item.y, (index >= 0 ? floorZ(index, 1) : item.z) + vertical * 0.5)
    if (ratio < 0.82) target.y -= size * 0.12
    const s = state()
    fly({
      at: target,
      phi: plan ? 0.00001 : index >= 0 ? 65 * rad : 55 * rad,
      theta: s.theta,
      zoom: clamp(baseHeight() / size, 0.52, 17),
    })
  }
  function faceNorth() {
    if (mode === 'walk') {
      yaw = 0
      pitch = 0
      direction()
      redraw()
    } else fly({ ...state(), theta: 0 })
  }
  function iso() {
    if (mode !== 'orbit') set('orbit')
    fly({
      phi: Math.acos(1 / Math.sqrt(3)),
      theta: Math.PI / 4,
      ...floorFrame(),
    })
  }
  const northAngle = () => (mode === 'walk' ? yaw : state().theta)
  function syncWalkLevel() {
    level = Math.max(0, Math.min(4, Math.round(feet.z / rise)))
  }
  function tick(dt: number) {
    let moving = false
    if (flight) {
      const { from, to, start } = flight
      const u = clamp((performance.now() - start) / 650, 0, 1)
      const t = u * u * (3 - 2 * u)
      apply({
        at: from.at.clone().lerp(to.at, t),
        phi: lerp(from.phi, to.phi, t),
        theta: lerp(from.theta, to.theta, t),
        zoom: lerp(from.zoom, to.zoom, t),
      })
      if (u >= 1) flight = null
      moving = true
    }
    const target = mode === 'exploded' ? 1 : 0
    if (explosion !== target) {
      const u = clamp((performance.now() - explodeStart) / 650, 0, 1)
      explosion =
        reduced || mode !== 'exploded' || u === 1
          ? target
          : lerp(explodeFrom, target, u * u * (3 - 2 * u))
      moving = true
    }
    if (!guided && mode === 'walk' && (keys.size || stick.lengthSq())) {
      const on = (k: string) => Number(keys.has(k))
      yaw += dt * (on('ArrowRight') - on('ArrowLeft')) * 1.5
      pitch = clamp(pitch + dt * (on('ArrowUp') - on('ArrowDown')), -1.35, 1.35)
      direction()
      const move = new T.Vector2(
        on('KeyD') - on('KeyA') + stick.x,
        on('KeyW') - on('KeyS') + stick.y,
      ).clampLength(0, 1)
      move.rotateAround(new T.Vector2(), -yaw)
      move.multiplyScalar(dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7.5 : 3.15))
      layout.advance(feet, move.x, move.y, flags)
      first.position.x = feet.x
      first.position.z = -feet.y
      syncWalkLevel()
      moving = true
    }
    if (mode === 'walk') {
      const p = first.position
      const desired = eyeHeight + feet.z
      if (Math.abs(desired - p.y) > 0.001) {
        p.y = lerp(p.y, desired, 1 - Math.exp(-18 * dt))
        moving = true
      }
    }
    return moving
  }
  const clear = () => {
    keys.clear()
    stick.set(0, 0)
    drag = null
  }
  window.addEventListener('blur', clear, { signal })
  function walkKey(e: KeyboardEvent) {
    if (
      mode !== 'walk' ||
      guided ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLInputElement ||
      document.querySelector('[data-slot="sheet-content"]') ||
      e.metaKey ||
      e.ctrlKey
    )
      return
    if (
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'ShiftLeft',
        'ShiftRight',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
      ].includes(e.code)
    ) {
      e.preventDefault()
      keys.add(e.code)
      redraw()
    }
  }
  window.addEventListener('keydown', walkKey, { signal })
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })
  canvas.addEventListener('pointerdown', (e) => {
    if (!guided && mode === 'walk') {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
      canvas.setPointerCapture(e.pointerId)
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (guided || mode !== 'walk' || !drag || drag.id !== e.pointerId) return
    yaw += (e.clientX - drag.x) * 0.004
    pitch = clamp(pitch - (e.clientY - drag.y) * 0.004, -1.35, 1.35)
    drag.x = e.clientX
    drag.y = e.clientY
    direction()
    redraw()
  })
  canvas.addEventListener('lostpointercapture', () => {
    drag = null
  })
  return {
    ortho,
    state,
    interrupt,
    restore(pose: Pose) {
      fly(pose, false)
    },
    first,
    controls,
    resize,
    home,
    set,
    zoom,
    iso,
    focus,
    tick,
    faceNorth,
    northAngle,
    stick,
    flags,
    feet,
    lookAtZone,
    choose,
    walkHome,
    guide,
    release,
    studyView,
    deckView,
    treeView,
    walkGarden,
    doorView,
    walkAtDoor,
    stairDetail,
    syncWalkLevel,
    get level() {
      return level
    },
    clear,
    get mode() {
      return mode
    },
    get camera() {
      return mode === 'walk' ? first : ortho
    },
    get explosion() {
      return explosion
    },
    get pixelsPerMeter() {
      return (height * ortho.zoom) / baseHeight()
    },
  }
}
