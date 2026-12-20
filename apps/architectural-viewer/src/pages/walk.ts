import { PerspectiveCamera, Vector3 } from 'three'
import { createCampus, type Campus } from '@aesircodeworks/eco-campus'
import { levelIdentities } from '@aesircodeworks/eco-campus/core'
import {
  interiorContext, interiorGraph, resolveNavigationEndpoint,
  type NavigationMesh, type NavigationPoint, type Transition,
} from '@aesircodeworks/eco-campus/navigation'
import { pedestrian } from '@aesircodeworks/eco-campus/physics'
import { normalLayers, type Position } from '@aesircodeworks/eco-campus/spatial'
import type { Walkthrough } from '@aesircodeworks/eco-campus/view'
import { scenePoint } from './camera'

type Policy = NavigationPoint['policy']
export type WalkRequest = {
  role: Policy['allowedRoles'][number]
  grants: ReadonlySet<string>
  blocked: ReadonlySet<string>
  stepFree: boolean
  wet: boolean
}

export function viewingVisit(): WalkRequest {
  return { role: 'hosted', grants: new Set(), blocked: new Set(), stepFree: false, wet: false }
}

export function walkBuilding() {
  const model = createCampus({ people: false }, {
    safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'],
  })
  try {
    model.sync('walk', { ...normalLayers, people: false, dome: false }, 0)
    return { model, mesh: model.navigation.build({ body: pedestrian }) }
  } catch (error) {
    model.dispose()
    throw error
  }
}

// A Level endpoint selects eligible arrival Regions, never a camera fallback.
// The viewer hosts a dry architectural visit. Nothing here is part of the URL.
export function startWalk(
  model: Campus, mesh: NavigationMesh, r: Walkthrough, request: WalkRequest,
) {
  const endpoint = resolveNavigationEndpoint(r.navigationContext, r.start)
  if (endpoint?.kind !== 'level' || r.movementMethod !== 'free' ||
    r.navigationContext.graph !== 'interior' ||
    r.navigationContext.facilityIdentifier !== interiorContext.facilityIdentifier) return
  const level = levelIdentities[endpoint.levelIdentifier]
  if (!level || request.blocked.has(level.identifier) || (request.wet && level.legacyKey === 'RF')) return
  const allowed = (policy: Policy, id: string) =>
    policy.allowedRoles.some((role) => role === request.role) &&
    (!policy.requiresIndividualGrant || request.grants.has(id)) && !request.blocked.has(id)
  const activities = new Map(interiorGraph.points.map((p) => [p.reference.subjectIdentifier, p.policy]))
  const eligible = (p: Position) => {
    const id = model.spatial.locate(p).spaceIdentifier
    const policy = id && activities.get(id)
    return !id || (!request.blocked.has(id) && (!policy || allowed(policy, id)))
  }

  const available = mesh.available({ stepFree: request.stepFree, allowClosedDoors: true })
  const approaches: Position[] = []
  const doors: Transition[] = []
  for (const link of available) {
    const t = link.transition
    if (!t || !allowed(t.policy, link.id)) continue
    if (t.kind === 'door') {
      if (t.gate || t.sides.inner.levelIdentifier !== level.identifier) continue
      const portal = model.physics.portals.find((p) => p.id === link.id)
      if (!portal || !allowed(t.sides.inner.policy, portal.spaceIdentifier ?? link.id) ||
        !allowed(t.sides.outer.policy, link.id)) continue
      const key = model.entities.get(link.id)?.doorKey
      if (!key) continue
      // Only open permitted interior doors in this viewer-owned model.
      model.doors.get(key)?.open()
      doors.push(link)
      continue
    }
    const side = [t.sides.lower, t.sides.upper].find((s) => s.levelIdentifier === level.identifier)
    if (!side || !allowed(side.policy, level.identifier)) continue
    for (const p of [link.entry, link.exit]) {
      if (mesh.at(p)?.floor === level.legacyKey && eligible(p) && model.physics.clear(p, mesh.body))
        approaches.push(p)
    }
  }
  const start = approaches[0]
  if (!start) return
  model.update(1)
  const origin = mesh.at(start)!
  const regions = new Set([origin.region])
  const passages = doors.filter((d) => {
    const key = model.entities.get(d.id)?.doorKey
    return key && model.doors.get(key)?.state === 'Open'
  })
  const edges = [...passages, ...available.filter((d) => d.kind === 'step' && !request.blocked.has(d.id))]
  for (let previous = 0; previous !== regions.size;) {
    previous = regions.size
    for (const link of edges) {
      const a = mesh.polygons[link.from], b = mesh.polygons[link.to]
      if (a.floor !== origin.floor || b.floor !== origin.floor) continue
      if (regions.has(a.region)) regions.add(b.region)
      if (regions.has(b.region)) regions.add(a.region)
    }
  }
  function traversable(p: Position) {
    if (!eligible(p) || !model.physics.clear(p, mesh.body)) return false
    const poly = mesh.at(p)
    if (poly) return poly.floor === origin.floor && regions.has(poly.region)
    // Portal cells are deliberately absent from the raster. Only the open
    // transition's physical approach corridor may bridge that gap.
    return passages.some(({ entry: a, exit: b, id, from }) => {
      const key = model.entities.get(id)?.doorKey
      if (!key || model.doors.get(key)?.state !== 'Open' || !regions.has(mesh.polygons[from].region))
        return false
      const dx = b.x - a.x, dy = b.y - a.y
      const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)
      return u >= 0 && u <= 1 && Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy) <= 0.24
    })
  }
  let feet = start
  const initial = r.initialHeadingDeg === undefined
    ? Math.atan2(-feet.x, -feet.y) : r.initialHeadingDeg * Math.PI / 180
  let yaw = initial, pitch = (r.initialPitchDeg ?? 0) * Math.PI / 180
  const camera = new PerspectiveCamera(72, 1, 0.035, 300)
  return {
    get feet() { return feet },
    root: model.root,
    levels: model.levels,
    reset() {
      feet = start
      yaw = initial
      pitch = (r.initialPitchDeg ?? 0) * Math.PI / 180
    },
    look(dx: number, dy: number) {
      yaw += dx
      pitch = Math.min(1.4, Math.max(-1.4, pitch + dy))
    },
    move(right: number, forward: number) {
      const n = Math.ceil(Math.hypot(right, forward) / 0.04)
      if (!n) return
      const dx = (right * Math.cos(yaw) + forward * Math.sin(yaw)) / n
      const dy = (forward * Math.cos(yaw) - right * Math.sin(yaw)) / n
      for (let i = 0; i < n; i++) {
        const east = { ...feet, x: feet.x + dx }
        if (traversable(east)) feet = east
        const north = { ...feet, y: feet.y + dy }
        if (traversable(north)) feet = north
      }
    },
    camera(w: number, h: number) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      camera.position.copy(scenePoint(feet))
      camera.position.y += 1.62
      const ray = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
      camera.lookAt(ray.add(camera.position))
      camera.updateMatrixWorld()
      return camera
    },
  }
}

export type Walk = NonNullable<ReturnType<typeof startWalk>>
