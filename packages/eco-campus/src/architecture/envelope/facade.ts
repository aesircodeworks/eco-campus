import * as T from 'three'
import {
  bayCount,
  bayPoint,
  Door,
  entrances,
  openingBay,
  type Entrance,
} from '../../interactions/doors/entrances.js'
import {
  Batch,
  clay,
  group,
  matte,
  mesh,
  nameplate,
  porcelain,
  steel,
  stone,
} from '../../three/primitives.js'
import { westDoor } from '../../safety/escape.js'
import { TAU, type Mode } from '../../core/site.js'
import type { Layout } from '../../spatial/collision/layout.js'
import { slabDepth } from '../structure/members.js'
import { rise } from '../../spatial/collision/layout.js'

const glass = new T.MeshPhongMaterial({
  color: 0xa6c1c1,
  specular: 0xd6e9e4,
  shininess: 55,
  transparent: true,
  opacity: 0.39,
  depthWrite: false,
})
const clear = glass.clone()
clear.opacity = 0.23
const channel = matte(0x848f8c)
const frit = matte(0xf1f4ef)
const height = rise - slabDepth(1)
const groups = ['glass', 'frames', 'shades'] as const
export type Part = (typeof groups)[number]
type Batches = Record<Part, Batch>
function batches(parent: T.Group): Batches {
  return {
    glass: new Batch(group(parent, 'glass')),
    frames: new Batch(group(parent, 'frames')),
    shades: new Batch(group(parent, 'shades')),
  }
}
function finish(b: Batches) {
  for (const k of groups) b[k].finish()
}

// Glazed chords follow the overlapping plate edges. Each batch can be hidden
// independently in Envelope, or cut away as one sector in an isolated interior.
function curtain(level: T.Group, i: number, layout: Layout) {
  const sill = new Batch(group(level, 'sill'))
  const sectors = Array.from({ length: 12 }, (_, s) => {
    const node = group(level, 'curtain')
    const angle = ((s + 0.5) * TAU) / 12
    const b = batches(node)
    for (let k = (s * bayCount) / 12; k < ((s + 1) * bayCount) / 12; k++) {
      // Replace the two chords north of the west column with a framed bridge opening.
      if (layout.safetyStudy && westDoor(i, k)) continue
      if (openingBay(i, k)) continue
      const [sx, sy] = bayPoint(i, k),
        [ex, ey] = bayPoint(i, k + 1)
      const x = (sx + ex) / 2,
        y = (sy + ey) / 2
      const w = Math.hypot(ex - sx, ey - sy),
        a = Math.atan2(ey - sy, ex - sx)
      const c = Math.cos(a),
        sn = Math.sin(a)
      // Positive offset is outward from the glass.
      function strip(
        batch: Batch,
        m: T.Material,
        offset: number,
        z: number,
        depth: number,
        h: number,
        extra = 0,
      ) {
        batch.box(m, x + sn * offset, y - c * offset, z, w + extra, depth, h, a)
      }
      layout.add(i, x, y, w, 0.13, a, 'fixed', undefined, height)
      strip(sill, stone, 0, 0.078, 0.19, 0.156, 0.01)
      strip(b.glass, glass, 0, 1.69, 0.033, 3.04, -0.05)
      strip(b.glass, clear, 0, 3.82, 0.033, 1.1, -0.05)
      strip(b.frames, clay, 0, height - 0.1, 0.25, 0.2, 0.025)
      strip(b.frames, steel, 0, 0.193, 0.13, 0.07)
      strip(b.frames, stone, 0, 3.24, 0.15, 0.076)
      strip(b.frames, channel, 0.055, 4.34, 0.06, 0.045)
      b.frames.box(porcelain, sx, sy, height / 2, 0.076, 0.154, height, a)
      b.frames.box(stone, sx + 0.11 * sn, sy - 0.11 * c, height / 2, 0.048, 0.071, height - 0.08, a)
      if (k % 6 === 0 && Math.abs(sx) > 2.6) {
        b.frames.post(clay, sx, sy, 0, 0.203, height)
        layout.add(i, sx, sy, 0.4, 0.4, 0, 'fixed', undefined, height)
      }
      // Two slim horizontal blades with a deeper projection east and west.
      const d = 0.32 + 0.26 * Math.abs(sn)
      for (const [z, reach] of [
        [3.21, d],
        [3.53, d * 0.73],
      ]) {
        strip(b.shades, clay, reach / 2 + 0.06, z, reach, 0.052, 0.055)
        strip(b.shades, stone, reach + 0.06, z - 0.018, 0.025, 0.07, 0.055)
      }
      b.shades.rod(
        steel,
        [sx + sn * d, sy - c * d, 3.18],
        [sx + sn * 0.1, sy - c * 0.1, 2.92],
        0.018,
      )
    }
    finish(b)
    return { node, angle }
  })
  sill.finish()
  return { sectors, sill: sill.parent }
}

function portal(level: T.Group, d: Entrance, layout: Layout) {
  const { angle, clear: width, height: h, width: w, pairs } = d
  const door = new Door(d)
  const node = group(level, d.id)
  node.position.set(d.x, d.y, 0)
  node.rotation.z = angle
  const { glass: panes, frames: f, shades } = batches(node)
  const base = new Batch(group(node, 'threshold'))
  const sideWidth = (w - width) / 2
  // Continuous flush track with short jamb returns, transom and glazed fanlight.
  base.box(steel, 0, 0, 0.007, w, 0.32, 0.014)
  for (const y of [-0.064, 0.01]) base.box(channel, 0, y, 0.015, w, 0.011, 0.004)
  f.box(clay, 0, 0, height - 0.11, w, 0.3, 0.22)
  f.box(porcelain, 0, 0, h + 0.135, w, 0.34, 0.27)
  panes.box(glass, 0, 0, (h + 0.27 + height - 0.22) / 2, w, 0.04, height - h - 0.49)
  f.box(stone, 0, 0, (h + 0.27 + height - 0.22) / 2, 0.06, 0.11, height - h - 0.49)
  for (const sign of [-1, 1]) {
    if (d.recess) {
      const u = sign * (w / 2 - 0.02)
      const v = -d.recess / 2
      layout.add(d.floor, ...d.at(u, v), 0.13, d.recess, angle, 'fixed', undefined, height)
      panes.box(glass, u, v, height / 2, 0.035, d.recess, height)
      f.box(porcelain, u, -d.recess, height / 2, 0.08, 0.08, height)
      for (const z of [0.12, 3.24, height - 0.12]) f.box(stone, u, v, z, 0.13, d.recess, 0.1)
    }
    const x = (sign * (width + sideWidth)) / 2
    layout.add(d.floor, ...d.at(x, 0), sideWidth, 0.19, angle, 'fixed', undefined, height)
    panes.box(glass, x, 0.09, h / 2, sideWidth, 0.026, h)
    f.box(clay, sign * (w / 2 - 0.02), 0, height / 2, 0.04, 0.24, height)
    f.box(stone, sign * (width / 2 + 0.02), 0.09, h / 2, 0.04, 0.064, h)
    f.box(steel, x, 0.09, 0.067, sideWidth, 0.075, 0.134)
    for (const z of [0.93, 1.38]) panes.box(frit, x, 0.074, z, sideWidth, 0.007, 0.026)
  }
  const ground = d.floor === 0
  if (ground) {
    // The entrance hood is suspended from the head, keeping both approach axes clear.
    const reach = d.id === 'E01' ? 2.45 : 1.86
    const span = w + 0.44
    shades.box(clear, 0, -reach / 2, 3.28, span, reach, 0.045)
    shades.box(porcelain, 0, -reach, 3.24, span, 0.09, 0.22)
    nameplate(shades.parent, d.name, d.id, [0, -reach - 0.048, 3.24], 0, 1.14)
    shades.box(steel, 0, -reach, 3.129, span - 0.04, 0.11, 0.012)
    for (let j = -8; j <= 8; j++)
      shades.box(
        clay,
        (j * (span - 0.09)) / 16,
        -reach / 2,
        3.194,
        j % 4 === 0 ? 0.08 : 0.038,
        reach,
        0.11,
      )
    for (const side of [-1, 1]) {
      const u = side * (span / 2 - 0.12)
      shades.rod(steel, [u, -0.06, 4.26], [u, -reach + 0.12, 3.29], 0.028)
      f.box(porcelain, side * (w / 2 - 0.105), -0.185, 1.57, 0.19, 0.15, 3.14)
      for (let j = 0; j < 4; j++)
        f.box(stone, side * (w / 2 - 0.04 - j * 0.044), -0.262, 1.57, 0.02, 0.036, 3.13)
    }
  } else shades.box(clay, 0, -0.22, h + 0.29, w + 0.065, 0.54, 0.08)
  nameplate(f.parent, d.name, d.id, [0, -0.172, h + 0.133], 0, ground ? 1.4 : 1.1)
  // The leading leaf travels the full half-opening. The second leaf on
  // narrower terrace portals travels half that distance on a separate track.
  const leaves: T.Group[] = []
  // The 2 mm meeting seal overlaps at closure. Include its projection in the travel.
  const seal = 0.002
  const panel = width / (2 * pairs)
  for (const sign of [-1, 1]) {
    for (let j = 0; j < pairs; j++) {
      const leaf = group(node, 'Sliding leaf')
      const g = new Batch(group(leaf, 'glass')),
        trim = new Batch(group(leaf, 'frames'))
      const y = -0.064 + 0.074 * j
      g.box(clear, 0, y, h / 2, panel - 0.044, 0.024, h - 0.1)
      for (const side of [-1, 1]) {
        trim.box(porcelain, side * (panel / 2 - 0.017), y, h / 2, 0.034, 0.058, h)
      }
      trim.box(stone, 0, y, 0.064, panel, 0.063, 0.116)
      trim.box(clay, 0, y, h - 0.041, panel, 0.064, 0.082)
      for (const z of [0.93, 1.38]) {
        g.box(frit, 0, y - 0.016, z, panel, 0.009, 0.028)
        for (let n = 0; n < 7; n++)
          g.box(frit, ((n - 3) * panel) / 8, y - 0.016, z + 0.05, 0.025, 0.009, 0.025)
      }
      if (!j) {
        trim.box(channel, -sign * (panel / 2 - (0.008 - seal)), y, h / 2, 0.016, 0.068, h)
        const arrow = -sign * panel * 0.18
        for (const dy of [-1, 1])
          trim.rod(
            channel,
            [arrow, y - 0.024, 1.165 + dy * 0.065],
            [arrow + sign * 0.074, y - 0.024, 1.165],
            0.011,
          )
      }
      g.finish()
      trim.finish()
      leaf.position.x = sign * panel * (j + 0.5)
      leaves.push(leaf)
    }
  }
  base.finish()
  finish({ glass: panes, frames: f, shades })
  layout.moving.push((x, y, z) => door.blocks(x, y, z))
  const pick = mesh(
    node,
    new T.PlaneGeometry(w, h + 0.27),
    new T.MeshBasicMaterial({ side: T.DoubleSide, visible: false }),
    false,
  )
  pick.rotation.x = Math.PI / 2
  pick.position.set(0, -0.19, (h + 0.27) / 2)
  function position() {
    leaves.forEach((obj, i) => {
      const j = i % pairs,
        side = i < pairs ? -1 : 1
      obj.position.x = side * (door.offset(width / 2, j, pairs) + seal * door.fraction)
    })
  }
  return { node, door, position, pick, leaves }
}

export function buildEnvelope(levels: T.Group[], layout: Layout) {
  const bands = levels.slice(0, -1).map((l, i) => curtain(l, i, layout))
  const doors = entrances.map((d) => portal(levels[d.floor], d, layout))
  const state = { glass: true, frames: true, shades: true, tree: true, cut: false }
  const parts: { node: T.Object3D; key: Part }[] = []
  levels.forEach((l) =>
    l.traverse((node) => {
      if (groups.includes(node.name as Part)) parts.push({ node, key: node.name as Part })
    }),
  )
  function sync(mode: Mode, heading: number, facade: boolean, schematic: boolean) {
    const study = mode === 'envelope'
    const cut = mode === 'orbit' || (study && state.cut)
    const on = !schematic && (facade || study || mode === 'walk')
    const visible = (angle: number) => on && (!cut || Math.sin(angle - heading) > -0.15)
    let changed = false
    const show = (obj: T.Object3D, value: boolean) => {
      if (obj.visible !== value) changed = true
      obj.visible = value
    }
    for (const { node, key } of parts) show(node, mode !== 'plan' && (!study || state[key]))
    for (const { sectors, sill } of bands) {
      show(sill, !schematic && (!study || state.frames))
      for (const { node, angle } of sectors) show(node, mode !== 'plan' && visible(angle))
    }
    for (const { node, door } of doors) {
      const { x, y } = door.spec
      show(node, mode === 'plan' || visible(Math.atan2(y, x)))
      // Leave only the low track in plan.
      for (const child of node.children) {
        if (child.name === 'Sliding leaf') show(child, mode !== 'plan')
      }
    }
    return changed
  }
  const ray = new T.Raycaster()
  function pick(camera: T.Camera, point: T.Vector2) {
    ray.setFromCamera(point, camera)
    const targets = doors.filter(({ node, door }) => {
      const a = door.spec.angle
      const forward = ray.ray.direction
      const facing = forward.x * Math.sin(a) + forward.z * Math.cos(a)
      return node.visible && (state.cut ? facing > 0 : facing < 0)
    })
    const hit = ray.intersectObjects(
      targets.map((d) => d.pick),
      false,
    )[0]
    return targets.find((d) => d.pick === hit?.object)
  }
  function tick(dt: number, mode: Mode, feet?: { x: number; y: number; z: number }) {
    let moving = false
    for (const d of doors) {
      if (d.door.update(dt, mode === 'walk' ? feet : undefined, mode === 'envelope')) {
        d.position()
        moving = true
      }
    }
    return moving
  }
  return { doors, state, sync, tick, pick }
}
