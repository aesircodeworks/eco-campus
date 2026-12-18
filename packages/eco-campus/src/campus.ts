import { requireLevelIdentity, type LevelIdentity } from './core/levels.js'
import { tagTreeLevel, tagSite, tagZone } from './three/facility.js'
import { resolveFacilityIdentity, requireFacilityIdentity } from './core/facilities.js'
import { eastBay } from './safety/escape.js'
import { navigation } from './navigation/index.js'
import { rendering, type RenderOptions } from './three/rendering.js'
import { persistence } from './state/index.js'
import { commands } from './interactions/commands.js'
import { collisionData } from './physics/index.js'
import { worldMetadata } from './spatial/world.js'
import { retainResources } from './three/resources.js'
import { assertStep } from './core/validation.js'
import { singleLevel } from './core/view.js'
import type { Slide } from './interactions/doors/entrances.js'
import { outdoorStudy } from './landscape/gardens/terraces.js'
import { buildEnvelope } from './architecture/envelope/facade.js'
import { openingView } from './architecture/structure/openings.js'
import { liftModel } from './interactions/elevators/car.js'
import { buildStudy, studyMaterials } from './architecture/structure/frame.js'
import { buildServices } from './systems/plumbing/services.js'
import * as T from 'three'
import { buildingsModel } from './architecture/buildings/index.js'
import { shell } from './architecture/dome/shell.js'
import { makeGround, peopleModel, landscape } from './landscape/terrain/site.js'
import {
  plates,
  floorZ,
  domeX,
  domeY,
  site,
  buildings,
  type LayerState,
  type Mode,
} from './core/site.js'
import { atrium } from './architecture/buildings/B01/atrium.js'
import { centralTree } from './landscape/vegetation/tree.js'
import { buildFrame } from './architecture/buildings/B01/structure.js'
import { collisionMap, floors, normalLayers } from './spatial/collision/layout.js'
import { drawTreePlans } from './architecture/buildings/B01/plan.js'
import { furnish } from './architecture/interiors/furnish.js'
import { matte, mesh, group } from './three/primitives.js'

export function campus(options: Partial<LayerState> = {}, renderOptions: RenderOptions = {}) {
  const root = new T.Group()
  root.name = 'Eco Campus'
  tagSite(root)
  root.rotation.x = -Math.PI / 2
  const exterior = group(root, 'Campus')
  tagZone(exterior, 'C')
  const omit = new Set(renderOptions.omit)
  const ground = makeGround(exterior, !omit.has('dome'), renderOptions.openDomeSills)
  buildingsModel(exterior, !omit.has('pavilions'))
  const { tree, slice, caps, leaves, buttresses, sectionRoots } = centralTree(root)
  const botany = { section: false, foliage: true, roots: true, planting: true }
  const trees = omit.has('groves') ? group(exterior, 'groves (omitted)') : landscape(exterior)
  const people = omit.has('people') ? group(exterior, 'people (omitted)') : peopleModel(exterior)
  const dome = omit.has('dome')
    ? group(exterior, 'dome (omitted)')
    : shell(exterior, renderOptions.openDomeSills)
  const layout = collisionMap(renderOptions.safetyStudy)
  const levels = buildFrame(root, layout)
  levels.forEach((level, i) => tagTreeLevel(level, plates[i].id))
  const landingCuts = levels.slice(0, -1).map((l) => l.getObjectByName('Upper landing section')!)
  const envelope = buildEnvelope(levels, layout)
  const shaft = liftModel(root, levels)
  const roomDoors = furnish(levels, layout)
  drawTreePlans(levels, layout.zones)
  if (layout.safetyStudy)
    for (let i = 1; i < plates.length; i++) {
      const [x, y] = eastBay(i)
      // Reserve the occupied waiting footprint and the call pedestal in every route test.
      layout.add(i, x, y + 0.06, 1.24, 0.92, 0, 'fixed', 'East assistance bay')
    }
  const outdoor = outdoorStudy(levels, layout)
  const services = buildServices(levels, layout)
  const frame = buildStudy(root, levels)
  const { island, planting } = atrium(root)
  const studio = mesh(root, new T.PlaneGeometry(2400, 2400), matte(0xe9ebe9), false)
  studio.name = 'Studio floor'
  const openings = openingView(root, levels, island, slice, studio)
  const parts: T.Group[] = []
  const selectable = new Map<string, T.Group>()
  root.traverse((obj) => {
    if (obj.userData.pick && !obj.name.startsWith('zone-')) selectable.set(obj.name, obj as T.Group)
    if (['overhead', 'greenery', 'furniture', 'figures'].includes(obj.name))
      parts.push(obj as T.Group)
  })
  const contour = new T.Mesh(
    new T.RingGeometry(0.981, 1, 160),
    new T.MeshBasicMaterial({
      color: 0x146852,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  )
  contour.visible = false
  root.add(contour)
  let garden = false,
    split = false,
    isolated = false,
    active = 0,
    selectedPlate = -1,
    showShaft = true
  function syncCar() {
    shaft.sync(showShaft && (!isolated || shaft.elevator.stop === active))
  }
  const { api: visibility, proxies, proxyIds } = rendering(root, exterior, levels, renderOptions)
  const activeLayers = { ...normalLayers, ...options }
  function sync(
    mode: Mode,
    layers: LayerState,
    amount: number,
    index = 0,
    heading = 0,
    { stairStudy = false, seeBelow = false }: { stairStudy?: boolean; seeBelow?: boolean } = {},
  ) {
    const single = singleLevel(mode, index, amount, heading)
    const visibilityChanged = visibility.reset()
    Object.assign(activeLayers, layers)
    active = index
    split = mode === 'exploded'
    garden = mode === 'landscape'
    isolated = single
    const botanical = mode === 'tree'
    const baseStudy = botanical && botany.section
    const study = mode === 'envelope'
    const context = mode === 'walk' || mode === 'campus'
    const through =
      (garden || seeBelow) &&
      index > 0 &&
      isolated &&
      !frame.state.active &&
      services.filter === 'off'
    openings.sync(through, index, garden || layers.trees)
    landingCuts.forEach(
      (cut, i) =>
        (cut.visible = i === index && stairStudy && mode === 'orbit' && !frame.state.active),
    )
    frame.sync(mode, index, amount)
    showShaft = !botanical && !frame.state.active && !split
    syncCar()
    if (frame.state.active) {
      exterior.visible =
        tree.visible =
        dome.visible =
        slice.visible =
        island.visible =
        contour.visible =
          false
      levels.forEach((l) => (l.visible = false))
      studio.visible = true
      studio.position.z = isolated && index > 0 ? plates[index - 1].z - 0.06 : -1.46
      return visibilityChanged
    }
    exterior.visible = context
    studio.visible = !context
    studio.position.z = botanical ? -0.33 : isolated ? plates[index].z - 0.83 : -1
    tree.visible =
      (botanical && !baseStudy) || (study ? envelope.state.tree : layers.trees && context)
    leaves.visible = !botanical || botany.foliage
    buttresses.visible = !botanical || botany.roots
    sectionRoots.visible = buttresses.visible
    slice.visible = baseStudy || ((garden || layers.trees) && isolated)
    // Reuse the world-space stem below each section. The opaque studio floor
    // masks the depth unless the opening stencil is active.
    slice.children.forEach((g, i) => {
      g.visible = baseStudy ? i === 0 : i === index || (!through && i === index - 1)
      caps[i].visible = baseStudy ? i === 0 : i === index
    })
    island.visible = botanical || study || context || (isolated && index === 0)
    dome.visible = layers.dome && context
    trees.visible = layers.trees
    people.visible = layers.people
    levels.forEach((l, i) => {
      l.visible = !botanical && (!isolated || index === i)
      l.position.z = floorZ(i, amount)
      if (selectedPlate === i) contour.position.z = l.position.z + 0.12
    })
    services.sync(split, amount)
    const schematic = split && services.filter !== 'off'
    outdoor.sync(mode, layers, schematic)
    let changed = envelope.sync(
      garden && outdoor.state.plan ? 'plan' : mode,
      heading,
      garden || layers.facade,
      schematic,
    )
    for (const p of parts) {
      const old = p.visible
      switch (p.name) {
        case 'figures':
          p.visible = layers.people
          break
        case 'greenery':
          p.visible =
            p === planting && botanical
              ? botany.planting
              : (p === planting && study) || layers.trees
          break
        case 'furniture':
          p.visible = layers.furniture
          break
        case 'overhead':
          p.visible = context || study
          break
      }
      if (garden && p.name === 'furniture')
        p.visible = !!p.parent?.userData.outdoor && outdoor.state.furniture
      if (garden && p.name === 'greenery') p.visible = !!p.parent && p.parent.name === 'atrium'
      if (garden && p.name === 'figures') p.visible = !!p.parent?.userData.outdoor
      if (split && services.filter !== 'off') p.visible = false
      if (old !== p.visible) changed = true
    }
    return changed || visibilityChanged
  }
  function highlight(item?: Entry) {
    selectedPlate = plates.findIndex((p) => p.id === item?.id)
    contour.visible = !!item && item.kind !== 'Interior'
    if (!item) return
    contour.position.set(
      item.x,
      item.y,
      item.id === 'T01' ? item.top + 0.08 : Math.max(0, item.z) + 0.08,
    )
    contour.scale.setScalar(item.r + Math.min(0.55, 0.05 * item.r))
  }
  const targets: T.Object3D[] = [...selectable.values()]
  if (proxies) targets.push(proxies)
  const ray = new T.Raycaster()
  function pick(camera: T.Camera, coords: T.Vector2) {
    if (frame.state.active) return frame.pick(camera, coords)
    ray.setFromCamera(coords, camera)
    const hits = ray.intersectObjects(
      isolated ? [levels[active]] : split ? levels : targets.filter((o) => o.visible),
      true,
    )
    for (const h of hits) {
      let p: T.Object3D | null = h.object,
        id = h.object === proxies && h.instanceId !== undefined ? proxyIds[h.instanceId] : ''
      while (p && p.visible) {
        if (garden && p.userData.bed) id ||= p.userData.bed
        if (p.userData.pick && (!p.name.startsWith('zone-') || isolated)) id ||= p.name
        if ((split || isolated) && levels.includes(p as T.Group)) id ||= p.name
        p = p.parent
      }
      if (!p && id && id !== 'D01') return id
    }
    return hits.some((h) => h.object.userData.envelope && h.object.parent?.name === 'D01')
      ? 'D01'
      : null
  }
  sync('campus', { ...normalLayers, ...options }, 0)
  root.updateMatrixWorld(true)
  const doors = new Map<string, Slide>()
  for (const { door } of envelope.doors) doors.set(door.spec.id, door)
  for (const { slide, zone } of roomDoors) doors.set(zone.id, slide)

  // The architectural viewer owns its guided elevator timeline and ticks only the doors here.
  function updateDoors(seconds: number, mode: Mode, feet?: { x: number; y: number; z: number }) {
    assertStep(seconds)
    let changed = envelope.tick(seconds, mode, feet)
    for (const room of roomDoors) {
      if (room.tick(seconds, mode === 'walk' ? feet : undefined)) changed = true
    }
    interactions.observe()
    return changed
  }

  /** Advance manually requested door and lift movement using the host clock, in seconds. */
  function update(seconds: number) {
    const doorsChanged = updateDoors(seconds, 'envelope')
    const carChanged = shaft.elevator.tick(seconds)
    if (carChanged) syncCar()
    return doorsChanged || carChanged
  }

  const metadata = worldMetadata(layout, activeLayers)
  const interactions = commands(metadata, doors, shaft.elevator)
  const release = retainResources(root, studyMaterials)
  const dispose = () => {
    interactions.dispose()
    release()
  }
  const physics = collisionData(layout, activeLayers, doors, shaft.elevator)
  return {
    rendering: visibility,
    physics,
    navigation: navigation(metadata, physics, layout),
    ...persistence(doors, shaft.elevator, interactions, () => {
      for (const entry of envelope.doors) entry.position()
      for (const room of roomDoors) room.position()
      syncCar()
    }),
    ...metadata,
    ...interactions.api,
    doors,
    elevator: shaft.elevator,
    update,
    updateDoors,
    dispose,
    frame,
    outdoor,
    envelope,
    roomDoors,
    shaft,
    services,
    layout,
    root,
    ground,
    levels,
    dome,
    tree,
    botany,
    trees,
    people,
    sync,
    pick,
    selectable,
    highlight,
  }
}
export const entries = [
  ...buildings.map((b) => ({
    id: b.id,
    title: resolveFacilityIdentity(b.id)?.name ?? b.name,
    facility: resolveFacilityIdentity(b.id),
    x: b.x,
    y: b.y,
    r: b.radius,
    z: b.base_z,
    top: b.top_z,
    area: b.plan_area_m2,
    kind: b.type,
  })),
  {
    id: 'D01',
    title: requireFacilityIdentity('D01').name,
    facility: requireFacilityIdentity('D01'),
    x: domeX,
    y: domeY,
    r: site.dome.radius,
    z: 0,
    top: site.dome.height,
    area: Math.PI * site.dome.radius ** 2,
    kind: 'Upper half-ellipsoid',
  },
  {
    id: 'T01',
    title: 'Central tree',
    x: 0,
    y: 0,
    r: site.tree.crown_envelope_radius,
    z: site.tree.crown_base_z,
    top: site.tree.top,
    area: Math.PI * site.tree.crown_envelope_radius ** 2,
    kind: 'Crown envelope',
  },
]
export type Entry = (typeof entries)[number]
export const levelEntries: (Entry & { level: LevelIdentity })[] = plates.map((pl) => ({
  level: requireLevelIdentity(pl.id, 'B01'),
  id: pl.id,
  title: floors[plates.indexOf(pl)].name,
  x: pl.center[0],
  y: pl.center[1],
  z: pl.z,
  top: pl.z,
  r: pl.radius,
  area: Math.PI * (pl.radius ** 2 - pl.opening_radius ** 2),
  kind: 'Tree building plate',
}))
