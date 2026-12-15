import * as T from 'three'
import type { Frame } from '@aesircodeworks/eco-campus/systems/climate'
import { plates, seeded, TAU } from '@aesircodeworks/eco-campus/core'
import { dayBounds, solar, type Season } from '@aesircodeworks/eco-campus/systems/lighting'
import type { energyModel } from '../energy/model'
import type { waterModel } from '../water/model'
import { group } from '@aesircodeworks/eco-campus/three'

export type Lens = 'building' | 'air' | 'facade' | 'pv' | 'water'
// Geometry in EC-LOCAL metres. The dotted solar path uses the same direction as the sun light.
function orbit(root: T.Group) {
  const orbit = group(root, 'Sun track')
  const point = (h: number, s: Season) =>
    new T.Vector3(...solar(h, s).direction).multiplyScalar(34).add(new T.Vector3(0, 0, 4))
  const line = new T.Line(
    new T.BufferGeometry(),
    new T.LineDashedMaterial({
      color: 0xc18b39,
      dashSize: 0.38,
      gapSize: 0.22,
      transparent: true,
      opacity: 0.75,
    }),
  )
  const core = new T.Mesh(
    new T.SphereGeometry(1.03, 28, 20),
    new T.MeshBasicMaterial({ color: 0xf4a22a }),
  )
  for (const [size, opacity] of [
    [1.38, 0.29],
    [1.85, 0.13],
  ])
    core.add(
      new T.Mesh(
        new T.SphereGeometry(size, 24, 16),
        new T.MeshBasicMaterial({ color: 0xffbc47, transparent: true, opacity, depthWrite: false }),
      ),
    )
  const dots = new T.InstancedMesh(
    new T.SphereGeometry(0.112, 10, 8),
    new T.MeshBasicMaterial({ color: 0xc68c31 }),
    24,
  )
  orbit.add(line, core, dots)
  let current: Season | undefined
  return (f: Frame, on: boolean) => {
    orbit.visible = on && f.h.sun.altitude > 0
    if (!orbit.visible) return
    const season = f.settings.season
    if (current !== season) {
      current = season
      const { sunrise, sunset } = dayBounds(season)
      line.geometry.dispose()
      line.geometry = new T.BufferGeometry().setFromPoints(
        Array.from({ length: 121 }, (_, i) =>
          point(sunrise + ((sunset - sunrise) * i) / 120, season),
        ),
      )
      line.computeLineDistances()
      dots.count = 0
      for (let h = Math.ceil(sunrise); h <= sunset; h++)
        dots.setMatrixAt(dots.count++, new T.Matrix4().setPosition(point(h, season)))
      dots.instanceMatrix.needsUpdate = true
      dots.computeBoundingSphere()
    }
    core.position.copy(point(f.w.h, season))
    core.visible = f.w.cloud < 0.7
    line.material.opacity = 0.8 * (1 - f.w.cloud)
    dots.visible = core.visible
  }
}
// Drops fall along the wind onto the highest exposed deck, or the outside of D01.
// Start the trace at its impact point and integrate backwards to keep the ends on the roof.
function rainField(root: T.Group) {
  const count = 3200
  const random = seeded(3129)
  const pos = new Float32Array(count * 6)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage))
  const rain = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: 0x5485a7,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  )
  rain.frustumCulled = false
  root.add(rain)
  const drops = Array.from({ length: count }, () => {
    const a = random() * TAU,
      r = Math.sqrt(random()),
      x = 27 * r * Math.cos(a),
      y = 27 * r * Math.sin(a)
    let z = 0
    for (const plate of plates)
      if (
        Math.hypot(x - plate.center[0], y - plate.center[1]) <= plate.radius &&
        Math.hypot(x, y) >= plate.opening_radius
      )
        z = plate.z
    return { x, y, z, r, a, v: 8 + random() * 4, phase: random() }
  })
  return (f: Frame, view: Lens, time: number) => {
    const shell = view === 'pv',
      closed = f.settings.closed
    rain.visible = f.w.rate > 0 && view !== 'water' && (!closed || shell)
    if (!rain.visible) return
    const dir = (f.w.bearing * Math.PI) / 180
    const gust = f.w.speed * 0.37
    const n = Math.round((shell ? 3000 : 2050) * Math.min(1.45, f.w.rate / 42))
    geo.setDrawRange(0, n * 2)
    for (let i = 0; i < n; i++) {
      const d = drops[i],
        x = shell ? 69 * d.r * Math.cos(d.a) : d.x,
        y = shell ? 69 * d.r * Math.sin(d.a) - 10 : d.y
      const end = shell
        ? closed
          ? 48 * Math.sqrt(1 - ((d.r * 69) / 70) ** 2)
          : Math.hypot(x, y) < 27
            ? 21
            : 0
        : d.z
      const distance = shell ? 70 - end : 42 - end
      const above = (time * d.v + d.phase * distance) % distance
      for (let k = 0; k < 2; k++) {
        const dz = distance - above + k * (shell ? 1.6 : 0.74)
        const at = i * 6 + k * 3
        pos[at] = x + (dz / d.v) * gust * Math.sin(dir)
        pos[at + 1] = y + (dz / d.v) * gust * Math.cos(dir)
        pos[at + 2] = end + dz
      }
    }
    geo.attributes.position.needsUpdate = true
  }
}
export function climateScene(
  scene: T.Scene,
  energy: ReturnType<typeof energyModel>,
  water: ReturnType<typeof waterModel>,
) {
  const root = group(scene, 'Climate')
  root.visible = false
  root.rotation.x = -Math.PI / 2
  const track = orbit(root),
    drops = rainField(root)
  let elapsed = 0
  function update(f: Frame, view: Lens) {
    root.visible = true
    energy.root.visible = view !== 'water'
    water.root.visible = view === 'water'
    if (view === 'water') water.storage(f.water)
    else
      energy.update(
        view === 'building' ? 'facade' : view,
        1,
        f.settings,
        { now: { ...f.h, ...f.power, demand: f.demand } },
        f.w,
      )
    track(f, view === 'building')
    drops(f, view, elapsed)
  }
  function tick(dt: number, f: Frame, view: Lens) {
    elapsed += dt
    if (view === 'air' && energy.moving) energy.tick(dt)
    if (view === 'water' && water.moving) water.tick(dt)
    if (f.w.rate) drops(f, view, elapsed)
    return view === 'water'
      ? water.moving
      : (view === 'air' && energy.moving) || (!!f.w.rate && (!f.settings.closed || view === 'pv'))
  }
  return { root, update, tick }
}
