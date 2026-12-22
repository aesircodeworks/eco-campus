import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  familyIds,
  frameSchedule,
  slabDepth,
  traceBay,
  reserveRadius,
  width,
  type Member,
  type Family,
} from './members.js'
import { lift } from '../../spatial/collision/layout.js'
import { group, matte, mesh, porcelain } from '../../three/primitives.js'
import { floorZ, plates, polar, TAU, type Mode } from '../../core/site.js'
import { singleLevel } from '../../core/view.js'

const contextMat = new T.MeshBasicMaterial({
  color: 0x9ca9a4,
  transparent: true,
  opacity: 0.105,
  depthWrite: false,
})
const columnInk = new T.MeshBasicMaterial({ color: 0x345b4f })
const tracedMat = matte(0x33725c)
const selectedMat = matte(0x6b9f8c)
const transparentSlab = new T.MeshBasicMaterial({
  color: 0xf9fdfc,
  transparent: true,
  opacity: 0.24,
  depthWrite: false,
  side: T.FrontSide,
})
const palette: Record<Family, T.Material> = {
  slabs: transparentSlab,
  columns: porcelain,
  rings: matte(0xe5e7e4),
  beams: matte(0xf9f9f6),
  tips: matte(0xd3dbd7),
  core: matte(0xe1dfd8),
  pads: matte(0xd3d5d0),
  reserve: matte(0xc7d5c9),
}
const drawing = {
  ...palette,
  beams: matte(0xb8c0be),
  rings: matte(0x98a8a3),
  tips: matte(0x7c918b),
  pads: matte(0xa7aeab),
  core: matte(0xa5a79e),
  columns: matte(0x637771),
}
// These finishes can be swapped in after the initial scene traversal.
export const studyMaterials = [contextMat, selectedMat, tracedMat, ...Object.values(drawing)]
const outline = new T.LineBasicMaterial({ color: 0x70857e, transparent: true, opacity: 0.52 })
const ink = new T.LineBasicMaterial({ color: 0x56766b })
function geometry(m: Member, levels: T.Group[]) {
  const s = m.shape
  if (s.kind === 'deck') return (levels[m.i].children[0] as T.Mesh).geometry
  const h = m.top - m.base
  if (s.kind === 'band') {
    const left: T.Vector2[] = [],
      right: T.Vector2[] = []
    const path = s.path
    const last = path.length - 1
    const closed = Math.hypot(path[0][0] - path[last][0], path[0][1] - path[last][1]) < 1e-5
    for (let i = 0; i < path.length; i++) {
      const a = path[i - 1] ?? path[closed ? last - 1 : 0],
        b = path[i + 1] ?? path[closed ? 1 : last]
      const n = new T.Vector2(a[1] - b[1], b[0] - a[0]).setLength(s.thickness / 2)
      left.push(new T.Vector2(...path[i]).add(n))
      right.push(new T.Vector2(...path[i]).sub(n))
    }
    const shape = new T.Shape(closed ? right : [...right, ...left.reverse()])
    if (closed) shape.holes.push(new T.Path(left.reverse()))
    return new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false })
  }
  if (s.kind === 'root')
    return new T.CylinderGeometry(reserveRadius, reserveRadius, h, 128)
      .rotateX(Math.PI / 2)
      .translate(0, 0, h / 2)
  const pieces: T.BufferGeometry[] = []
  function box(x: number, y: number, z: number, w: number, d: number, t: number) {
    pieces.push(new T.BoxGeometry(w, d, t).translate(x, y, z + t / 2))
  }
  function drum(z: number, top: number, bottom: number, t: number) {
    pieces.push(
      new T.CylinderGeometry(top, bottom, t, 24).rotateX(Math.PI / 2).translate(0, 0, z + t / 2),
    )
  }
  switch (s.kind) {
    case 'post':
      drum(0, s.radius + 0.065, s.radius + 0.065, 0.13)
      drum(0.13, s.radius, s.radius, h - 0.47)
      drum(h - 0.34, s.radius + 0.13, s.radius, 0.26)
      drum(h - 0.08, s.radius + 0.155, s.radius + 0.155, 0.08)
      return mergeGeometries(pieces).translate(...s.at, 0)
    case 'rib': {
      const length = s.end - s.start,
        mid = (s.end + s.start) / 2
      box(mid, 0, 0, length, width, 0.055)
      box(mid, 0, 0.055, length, 0.11, h - 0.11)
      box(mid, 0, h - 0.055, length, width, 0.055)
      return mergeGeometries(pieces).rotateZ(s.a)
    }
    case 'pad':
      box(0, 0, 0, s.w, s.d, h - 0.18)
      box(0, 0, h - 0.18, s.w - 0.19, s.d - 0.19, 0.18)
      return mergeGeometries(pieces)
        .rotateZ(s.angle)
        .translate(...s.at, 0)
    case 'walls': {
      const { x, w, d } = lift,
        t = 0.22
      box(x - w / 2 + t / 2, 0, 0, t, d, h)
      for (const sign of [-1, 1]) {
        box(x, (sign * (d - t)) / 2, 0, w - 2 * t, t, h)
        box(x + w / 2 - t / 2, sign * (d / 2 - 0.15), 0, t, 0.3, h)
      }
      box(x + w / 2 - t / 2, 0, 2.48, t, d - 0.6, h - 2.48)
      return mergeGeometries(pieces)
    }
  }
}

export function buildStudy(root: T.Group, levels: T.Group[]) {
  const study = group(root, 'Structural study')
  study.visible = false
  const decks = plates.map((p) => group(study, 'Supporting ' + p.id))
  const members = frameSchedule()
  const index = new Map(members.map((m) => [m.id, m]))
  const slabs: T.Mesh[] = []
  const items = members.map((m) => {
    const body = mesh(decks[m.i], geometry(m, levels), palette[m.family])
    body.position.z = m.base - plates[m.i].z
    body.name = m.id
    if (m.family === 'slabs') {
      slabs[m.i] = body
      body.add(new T.LineSegments(new T.EdgesGeometry(body.geometry, 32), outline))
    }
    if (m.family === 'reserve') {
      const points: T.Vector3[] = []
      const z = m.top - m.base + 0.014
      for (const r of [2, 4, 6, reserveRadius - 0.055]) {
        for (let j = 0; j < 144; j++) {
          if (r < 7 && j % 2) continue
          for (const k of [j, j + 1])
            points.push(new T.Vector3(...polar(0, 0, r, (k * TAU) / 144), z))
        }
      }
      for (const a of [0, Math.PI / 2])
        for (const r of [-0.7, 0.7]) points.push(new T.Vector3(...polar(0, 0, r, a), z))
      body.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(points), ink))
    }
    // A dark section mark keeps posts legible through the beam directly above.
    const mark =
      m.shape.kind === 'post'
        ? mesh(body, new T.CircleGeometry(m.shape.radius + 0.085, 24), columnInk, false)
        : null
    if (mark && m.shape.kind === 'post') mark.position.set(...m.shape.at, m.top - m.base + 0.35)
    return { body, m, mark }
  })
  const enabled = new Set<Family>(familyIds)
  const traces = [traceBay(members, 1), traceBay(members, 2)]
  // Tint the thickness of the existing floors beneath traced columns.
  // These display marks are kept out of the structural member register.
  const bearings = traces.map((trace) => {
    const highlights: T.Mesh[] = []
    for (const m of members) {
      if (!trace.ids.has(m.id) || m.shape.kind !== 'post') continue
      const depth = slabDepth(m.i - 1)
      const disk = mesh(
        slabs[m.i - 1],
        new T.CylinderGeometry(0.24, 0.24, depth, 24).rotateX(Math.PI / 2),
        tracedMat,
        false,
      )
      disk.name = 'Slab bearing highlights'
      disk.position.set(...m.shape.at, depth / 2)
      highlights.push(disk)
    }
    return highlights
  })
  const state = {
    trace: null as (typeof traces)[number] | null,
    active: false,
    solid: false,
    selected: '',
    isolate: null as Family | null,
  }
  const ray = new T.Raycaster()
  let visible: T.Mesh[] = []
  function sync(mode: Mode, i: number, explosion: number) {
    let changed = false
    const vis = (obj: T.Object3D, next: boolean) => {
      if (obj.visible !== next) {
        obj.visible = next
        changed = true
      }
    }
    const single = singleLevel(mode, i, explosion)
    vis(study, state.active)
    if (!state.active) return changed
    bearings.forEach((marks, j) => {
      for (const disk of marks) vis(disk, state.trace === traces[j])
    })
    decks.forEach((level, k) => {
      vis(level, !single || k === i)
      level.position.z = floorZ(k, explosion)
    })
    visible = []
    const plan = mode === 'plan'
    const finish = plan ? drawing : palette
    for (const { body, m, mark } of items) {
      vis(body, state.isolate ? state.isolate === m.family : enabled.has(m.family))
      if (!body.visible || !decks[m.i].visible) continue
      if (state.trace) {
        const traced = state.trace.ids.has(m.id)
        body.material = traced ? tracedMat : contextMat
        body.castShadow = traced
        if (mark) vis(mark, false)
        if (traced) visible.push(body)
        continue
      }
      const solid = m.family === 'slabs' && (state.solid || state.isolate === 'slabs')
      if (mark) vis(mark, plan && !state.isolate && enabled.has('rings'))
      body.material = state.selected === m.id ? selectedMat : solid ? porcelain : finish[m.family]
      body.castShadow = !body.material.transparent
      visible.push(body)
      if (mark?.visible) {
        mark.name = m.id
        visible.push(mark)
      }
    }
    return changed
  }
  function pick(camera: T.Camera, ndc: T.Vector2) {
    ray.setFromCamera(ndc, camera)
    const hits = ray.intersectObjects(visible, false)
    const best = hits.find((h) => (h.object as T.Mesh).material !== transparentSlab) ?? hits[0]
    return best?.object.name ?? null
  }
  return { study, decks, traces, members, index, state, enabled, sync, pick }
}
