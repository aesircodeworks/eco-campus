import { tagSite } from '../three/facility.js'
import * as T from 'three'
import { campus, type Campus } from '../campus.js'
import { normalLayers } from '../spatial/collision/layout.js'
import { destinationSession, type DestinationSession } from './session.js'
import { createTerrainSite } from '../terrain/index.js'
import { retainResources } from '../three/resources.js'
import { sceneCost } from '../three/rendering.js'
import { facilities } from './places.js'
import { placeModel, type ModelOptions } from './model.js'
import { site, polar, TAU, type XYZ } from '../core/site.js'
import { kit } from '../expansion/architecture.js'
import { surfaces } from './network.js'
export { sceneCost }

function validFocus(at: Readonly<XYZ>, radius: number) {
  return (
    Array.isArray(at) &&
    at.length === 3 &&
    [...at].every(Number.isFinite) &&
    Number.isFinite(radius) &&
    radius >= 0
  )
}

/** A sibling for the original campus root. Detail is loaded per building. */
export function destinationSite() {
  const terrain = createTerrainSite()
  terrain.buildings.visible = false
  const root = terrain.root
  root.name = 'EC-P11'
  const landscape = new T.Group()
  landscape.name = 'Edges and service aprons'
  const batch = kit()(landscape)
  for (const basin of [site.allocations.W01, site.allocations.W02]) {
    for (let i = 0; i < 48; i++) {
      const a = (TAU * i) / 48
      batch.box(0xe2e6de, ...polar(basin.x, basin.y, 3.61, a), 0.04, 0.21, 0.48, 0.16, a)
      if (i % 4 === 0)
        batch.add('crown', 0xadc3ac, ...polar(basin.x, basin.y, 3.96, a), 0.29, 0.24, 0.32, 0.43, a)
    }
  }
  batch.box(0xe7e8e0, 167, 91, 0.29, 10, 8, 0.2)
  batch.box(0xe7e8e0, 199, 91, 0.29, 7, 8, 0.2)
  batch.box(0xe7e8e0, 24, -189, 1.41, 3.5, 6, 0.2)
  for (const n of surfaces.filter((n) => n.id === 'north-link')) {
    batch.box(
      0xe7e8e0,
      (n.a[0] + n.b[0]) / 2,
      (n.a[1] + n.b[1]) / 2,
      0.012,
      n.length + 0.35,
      n.width,
      0.05,
      Math.atan2(n.b[1] - n.a[1], n.b[0] - n.a[0]),
    )
  }
  batch.finish()
  // Each MP-X02 canopy has one leader and four satellite crowns. Reuse
  // the seeded leader transform and color when the entire site is in view.
  const source = terrain.forest.tall.children.find((o) =>
    o.name.endsWith('/ crown'),
  ) as T.InstancedMesh
  const number = terrain.forest.counts.canopy
  if (!source || source.count !== number * 5) throw Error('Unexpected canopy grouping')
  const silhouette = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshPhongMaterial({ color: 0xffffff, flatShading: true }),
    number,
  )
  const tint = new T.Color(),
    matrix = new T.Matrix4(),
    scale = new T.Vector3(1.28, 1.38, 1.2)
  for (let i = 0; i < number; i++) {
    source.getMatrixAt(i * 5, matrix)
    source.getColorAt(i * 5, tint)
    silhouette.setMatrixAt(i, matrix.scale(scale))
    silhouette.setColorAt(i, tint)
  }
  silhouette.name = 'Far canopy'
  silhouette.castShadow = silhouette.receiveShadow = true
  landscape.add(silhouette)
  const release = retainResources(landscape)
  root.add(landscape)
  const loaded = new Map<string, { key: string; model: ReturnType<typeof placeModel> }>()
  let disposed = false
  function focus(
    at: Readonly<XYZ> = [0, 0, 0],
    radius = 70,
    { roof = true, wet = false, vent = !wet }: ModelOptions = {},
  ) {
    if (disposed || !validFocus(at, radius)) throw RangeError('Invalid focus')
    terrain.terrain.season(wet)
    silhouette.visible = radius <= 60
    terrain.trees.visible = !silhouette.visible
    for (const p of Object.values(facilities)) {
      if (p.legacyKey === 'B01') continue
      const detail = Math.hypot(p.center[0] - at[0], p.center[1] - at[1]) <= radius
      const key = [detail, roof, wet, vent].join('/')
      const old = loaded.get(p.identifier)
      if (old?.key === key) continue
      const model = placeModel(p.identifier, { roof, wet, detail, vent })
      old?.model.dispose()
      root.add(model.root)
      loaded.set(p.identifier, { key, model })
    }
  }
  function grades() {
    return surfaces
      .filter((q) => q.length >= 2 && !q.stairs && !q.id.endsWith('.inside'))
      .map((n) => {
        let min = Infinity,
          max = -Infinity
        for (let i = 0; i <= Math.ceil(n.length / 2); i++) {
          const t = i / Math.ceil(n.length / 2),
            [x, y, z] = n.a.map((a, j) => a + (n.b[j] - a) * t)
          if (x >= -90 && x <= 90 && y >= -90 && y <= 90) continue
          const gap = z - terrain.terrain.heightAt(x, y)
          min = Math.min(gap, min)
          max = Math.max(max, gap)
        }
        return { id: n.id, min, max, grade: (n.b[2] - n.a[2]) / n.length }
      })
      .filter((v) => Number.isFinite(v.min))
  }
  focus()
  return {
    root,
    terrain,
    focus,
    grades,
    cost: () => sceneCost(root),
    dispose() {
      if (disposed) return
      disposed = true
      for (const v of loaded.values()) v.model.dispose()
      loaded.clear()
      release()
      terrain.dispose()
    },
  }
}

const simplified = new WeakMap<ReturnType<typeof campus>, T.Object3D[]>()
export function restoreDetail(core: ReturnType<typeof campus>) {
  for (const obj of simplified.get(core) ?? []) obj.visible = true
  simplified.delete(core)
}
/** Apply before each site draw. Standalone building views keep their original detail. */
export function syncDestination(core: ReturnType<typeof campus>, distant = false) {
  restoreDetail(core)
  core.root.visible = true
  core.sync('campus', { ...normalLayers, people: false, furniture: !distant }, 0)
  const old = core.root.getObjectByName('B06')
  const hidden: T.Object3D[] = []
  simplified.set(core, hidden)
  if (old?.visible) {
    hidden.push(old)
    old.visible = false
  }
  if (!distant) return
  // The campus overview retains the actual plate outlines, stem and facade.
  // Indoor equipment and lower canopy layers remain available in the full view.
  for (const level of core.levels)
    for (const child of level.children) {
      if (!child.visible || /^(Plate |curtain|sill|structure|overhead)/.test(child.name)) continue
      hidden.push(child)
    }
  for (const obj of [
    core.root.getObjectByName('atrium'),
    core.tree.getObjectByName('Buttress roots'),
  ])
    if (obj?.visible) hidden.push(obj)
  for (const obj of hidden) obj.visible = false
}
/** The integrated Site returned by `createDestination`. */
export interface Destination {
  /**
   * Unrotated Three.js Y-up container holding the already-rotated `core.root` and `layer.root`
   * groups. Convert EC-LOCAL overlays once with `world()` before attaching them directly here.
   */
  root: T.Group
  /** Terrain, paths and the Facilities outside the Tree Building. */
  layer: ReturnType<typeof destinationSite>
  /** Weather, equipment, reservations, transfers and routes. */
  session: DestinationSession
  /** Tree Building model, built with the revised access layout. */
  core: Campus
  /** Counts visible meshes, instances, triangles, materials and buffer bytes. */
  cost(): ReturnType<typeof sceneCost>
  /**
   * Selects which Facilities show full detail. Invalid values throw a `RangeError`.
   *
   * @param point - Observer position in EC-LOCAL metres.
   * @param distance - Detail radius in metres. Defaults to 70. The canopy is simplified at 60 or
   * less.
   * @param covered - Shows roofs. Defaults to `true`.
   */
  focus(point: Readonly<XYZ>, distance?: number, covered?: boolean): void
  /** Ends the session and releases every model it created. Safe to call twice. */
  dispose(): void
}

/** One disposable Three.js group and a state adapter. No renderer or simulation loop. */
export function createDestination(): Destination {
  const core = campus(
    { people: false, labels: false },
    { safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'] },
  )
  const layer = destinationSite()
  const session = destinationSession(core)
  const root = new T.Group()
  root.name = 'Eco Campus / P11'
  tagSite(root)
  root.add(layer.root, core.root)
  syncDestination(core)
  const stop = session.on((e) => {
    if (
      e.action === 'weather' ||
      (e.action === 'control' && e.id === 'D01.vents' && !session.snapshot().wet) ||
      e.action === 'restore'
    )
      refresh()
  })
  let at: XYZ = [0, 0, 0],
    radius = 70,
    roof = true
  function refresh() {
    const state = session.snapshot()
    layer.focus(at, radius, { roof, wet: state.wet, vent: state.devices['D01.vents'] })
    syncDestination(core, radius <= 60 && Math.hypot(at[0], at[1]) > Math.max(radius, 22))
  }
  let disposed = false
  return {
    root,
    layer,
    session,
    core,
    cost: () => sceneCost(root),
    focus(point: Readonly<XYZ>, distance = 70, covered = true) {
      if (disposed || !validFocus(point, distance)) throw RangeError('Invalid destination focus')
      at = [...point]
      radius = distance
      roof = covered
      refresh()
    },
    dispose() {
      if (disposed) return
      disposed = true
      stop()
      session.dispose()
      layer.dispose()
      core.dispose()
      root.removeFromParent()
    },
  }
}
