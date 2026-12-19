import {
  counter,
  eastApron,
  finishes,
  performance,
  solar,
  solarBanks,
  westLanding,
} from '../architecture/facility-plans.js'
import { floorFinish } from '../architecture/outlines.js'
import { forumAisleHalfWidth, forumStage, focusBays } from '../architecture/footprints.js'
import { subspaceFootprints } from '../architecture/subspace-footprints.js'
import { furnishSubspace } from './subspaces.js'
import { slab, entrancePaving } from './slabs.js'
import { group } from '../three/primitives.js'
import { levelAtElevation } from '../core/levels.js'
import { tagFacility, tagSpace, tagSubspace, tagLevel } from '../three/facility.js'
import * as T from 'three'
import { kit } from '../expansion/architecture.js'
import { bowl, stepCount, stepSize, stepRise, polar, TAU, type XYZ } from '../core/site.js'
import { retainResources } from '../three/resources.js'
import { sceneCost } from '../three/rendering.js'
import { modules, design } from '../systems/energy/energy.js'
import { sector } from '../systems/irrigation/water.js'

import { resolveFacility, forumRamp } from './places.js'
import { assembleDome } from '../architecture/buildings/B07/index.js'
import { outbuilding } from './outbuilding.js'

const white = 0xfffefa,
  stone = 0xe5e7df,
  steel = 0x9faeaa,
  moss = 0xabc3ac,
  wood = 0xd5ccbb,
  dark = 0x66817a
function fittings({ add, box }: KitTools) {
  function round(x: number, y: number, z: number, d: number, h: number, color = white) {
    add('round', color, x, y, z, d, d, h)
  }
  function seat(x: number, y: number, a: number) {
    box(wood, x, y, 0.47, 0.64, 0.6, 0.12, a)
    box(steel, x, y, 0.22, 0.14, 0.14, 0.44)
    box(stone, x, y, 0.04, 0.46, 0.46, 0.08)
    box(white, x + 0.26 * Math.sin(a), y - 0.26 * Math.cos(a), 0.73, 0.61, 0.09, 0.49, a)
  }
  function table(x: number, y: number, width: number, depth: number) {
    box(white, x, y, 0.76, width, depth, 0.09)
    for (const sign of [-1, 1])
      box(steel, x + sign * width * 0.35, y, 0.36, 0.09, depth * 0.75, 0.72)
  }
  return { box, round, seat, table }
}
export type Fittings = ReturnType<typeof fittings>

export type ModelOptions = { roof?: boolean; wet?: boolean; detail?: boolean; vent?: boolean }
export function placeModel(
  key: string,
  { roof = true, wet = false, detail = true, vent = !wet }: ModelOptions = {},
) {
  const p = resolveFacility(key)
  if (!p || p.legacyKey === 'B01')
    throw RangeError('Use the campus root for B01 or choose a registered place')
  const id = p.legacyKey
  if (id === 'B07') {
    const { root, front } = assembleDome(detail, wet)
    front.visible = roof
    return { root, dispose: retainResources(root), cost: () => sceneCost(root) }
  }
  const r = p.size[0] / 2,
    h = p.size[2],
    root = new T.Group()
  root.name = id
  tagFacility(root, p.identifier)
  root.position.set(...p.center)
  const batch = kit()
  // Keep the Facility root selectable. Common structure in a one-Level
  // drawing belongs to that Level, never to every room on the plate.
  const shared = p.levelIdentifiers.length === 1 ? group(root, id + ' / Structure') : root
  if (shared !== root) tagLevel(shared, p.levelIdentifiers[0])
  const { add, box, finish } = batch(shared)
  const sets = new Map<string, ReturnType<typeof batch>>()
  function furniture(code: string) {
    let parts = sets.get(code)
    if (!parts) {
      const node = group(shared, code + ' / Fittings')
      if (code.startsWith('ECO-SUB-')) tagSubspace(node, code)
      else tagSpace(node, code)
      if (node.userData.facilityIdentifier !== shared.userData.facilityIdentifier)
        throw Error('Wrong Facility for ' + code)
      parts = batch(node)
      sets.set(code, parts)
    }
    return fittings(parts)
  }
  const { round, seat, table } = fittings({ add, box })
  const panes: number[] = []
  const pane = (a: XYZ, b: XYZ, c: XYZ, d: XYZ) => panes.push(...a, ...b, ...c, ...a, ...c, ...d)
  function beam(a: XYZ, b: XYZ, w = 0.12, d = w, color = white) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    box(
      color,
      a[0] + dx / 2,
      a[1] + dy / 2,
      a[2] + dz / 2,
      Math.hypot(dx, dy, dz) + 0.01,
      w,
      d,
      Math.atan2(dy, dx),
      0,
      -Math.atan2(dz, Math.hypot(dx, dy)),
    )
  }
  function plant(x: number, y: number, k = 1) {
    round(x, y, 0.21, 0.85, 0.42, stone)
    round(x, y, 0.43, 0.72, 0.04, wood)
    round(x, y, 0.44 + k * 0.55, 0.08, k * 1.1, steel)
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5
      add(
        'crown',
        j % 2 ? moss : 0xc1d0bd,
        ...polar(x, y, k * 0.32, a),
        0.6 + k * (0.78 + j * 0.09),
        0.54 * k,
        0.24 * k,
        0.16 * k,
        a,
        0,
        -0.55,
      )
    }
  }
  const tools = { add, box, round, pane, beam, seat, table, plant, furniture }
  for (const f of finishes[id] ?? []) floorFinish(root, f.code, f.paving, f.tint)
  const dome = id === 'D01'
  if (p.zone !== 'C') {
    const pads = subspaceFootprints(p.identifier)
    outbuilding(shared, p, tools, roof, detail, wet, pads)
    if (id === 'E1')
      for (const bank of solarBanks) {
        const panels = new T.Group()
        panels.name = bank.code
        tagSubspace(panels, bank.code)
        root.add(panels)
        const row = batch(panels)
        for (const y of solar.rows) {
          row.box(steel, bank.x, y, 1.18, solar.width, solar.depth, solar.thickness, 0, solar.tilt)
          for (const t of [-1, 1]) box(white, bank.x + t * 5, y, 0.58, 0.19, 0.24, 1.16)
        }
        row.finish()
      }
    for (const pad of pads) {
      const group = new T.Group()
      group.name = id + ' / ' + pad.part.name
      group.position.set(pad.x, pad.y, 0)
      tagSubspace(group, pad.code)
      root.add(group)
      const parts = batch(group)
      furnishSubspace(pad, fittings(parts), detail)
      parts.finish()
    }
  } else if (id === 'B06') {
    // Level origins follow physical elevations. The ramp and central stair
    // span both Levels and stay anchored to the Facility during separation.
    const levelGroup = (z: number) => {
      const level = levelAtElevation(p.identifier, z)!
      const node = group(root, level.name)
      tagLevel(node, level.identifier)
      node.position.z = z - p.center[2]
      return node
    }
    const lower = levelGroup(bowl.z),
      upper = levelGroup(bowl.rim_z)
    floorFinish(lower, 'ECO-SPC-000089', performance, stone, 0.26)
    floorFinish(upper, 'ECO-SPC-000087', eastApron, stone, 0.18)
    floorFinish(upper, 'ECO-SPC-000087', westLanding, stone)
    const banks = ['ECO-SUB-000046', 'ECO-SUB-000047'].map((code) => {
      const bank = group(upper, code)
      tagSubspace(bank, code)
      // Tier dimensions are measured from the recessed datum.
      bank.position.z = bowl.z - bowl.rim_z
      return batch(bank)
    })
    const seatingAt = (angle: number) => banks[Math.sin(angle) > 0 ? 0 : 1].box
    const local = forumRamp.map(([x, y, z]): XYZ => [x, y + 44, z + 1.5])
    for (let i = 1; i < local.length; i++) {
      const a = local[i - 1],
        b = local[i]
      const dz = (v: XYZ, h: number): XYZ => [v[0], v[1], v[2] + h]
      beam(dz(a, -0.1), dz(b, -0.1), 1.95, 0.2, white)
      if (i > 1 && i < local.length - 2)
        for (const side of [-1, 1]) {
          const at = ([x, y, z]: XYZ): XYZ => [x * (1 + side * 0.094), y * (1 + side * 0.094), z]
          const v = at(a),
            u = at(b)
          beam(dz(v, 0.93), dz(u, 0.93), 0.052, 0.05, steel)
          if (i % 2 === 0) beam(v, dz(v, 0.93), 0.05, 0.05, steel)
        }
    }
    for (let j = 0; j < stepCount; j++)
      for (let i = 0; i < 48; i++) {
        const a = Math.PI / 2 + ((i + 0.5) * Math.PI) / 48,
          q = bowl.radius + (j + 0.5) * stepSize
        const step = Math.abs(Math.sin(a) * q) < forumAisleHalfWidth
        const top = (j + 1) * stepRise
        const build = step ? box : seatingAt(a)
        build(
          step ? white : stone,
          ...polar(0, 0, q, a),
          top / 2,
          1.015,
          (q * Math.PI) / 48 + 0.05,
          top,
          a,
        )
      }
    if (detail)
      for (const q of [7.5, 9.5, 11.5])
        for (const s of [-1, 1])
          for (let i = 0; i < 6; i++) {
            const a = Math.PI + s * (0.24 + 0.178 * i)
            seatingAt(a)(
              wood,
              ...polar(0, 0, q, a),
              ((q - bowl.radius) / stepSize + 0.5) * stepRise + 0.15,
              0.53,
              0.83,
              0.3,
              a,
            )
          }
    for (const bank of banks) bank.finish()
    const platform = new T.Group()
    platform.name = 'Forum stage'
    tagSubspace(platform, 'ECO-SUB-000048')
    lower.add(platform)
    const stage = batch(platform)
    stage.box(
      white,
      forumStage.x,
      0,
      forumStage.height / 2,
      forumStage.width,
      forumStage.depth,
      forumStage.height,
    )
    stage.finish()
    const equipment = batch(lower)
    const floor = fittings(equipment)
    equipment.box(dark, 4.6, 0, 1.78, 0.12, 5.5, 3)
    for (const s of [-1, 1]) equipment.box(steel, 4.6, s * 3.1, 1.04, 0.45, 0.36, 2.08)
    floor.round(0, 5.4, 0.012, 0.62, 0.02, steel)
    if (wet) floor.round(0, 0, 0.04, 11.95, 0.07, 0xa6c0c5)
    equipment.finish()
  } else {
    const angle = Math.atan2(p.entry[1] - p.center[1], p.entry[0] - p.center[0])
    const count = dome ? 60 : 32
    const point = (a: number, z: number, radius = r): XYZ => [...polar(0, 0, radius, a), z]
    if (dome) entrancePaving(shared)
    else if (!slab(shared, p, stone)) throw Error('Missing pavilion floor ' + id)
    if (dome) {
      const n = 14,
        da = TAU / count
      const shell = (a: number, i: number): XYZ =>
        point(a, h * Math.sin((i * Math.PI) / (2 * n)), r * Math.cos((i * Math.PI) / (2 * n)))
      for (let j = 0; j < count; j++) {
        const a = angle + da * (j - 0.5),
          b = a + da
        if (!roof && Math.sin(a) < -0.05) continue
        const gate = j === 0 || j === count / 2
        for (let i = 0; i < n; i++) {
          if (!i && gate) {
            beam(shell(a, 1), shell(b, 1), 0.46)
            continue
          }
          const v = shell(a, i),
            u = shell(b, i),
            w = shell(b, i + 1),
            t = shell(a, i + 1)
          const gauge = 0.22
          if (i < n - 1) pane(v, u, w, t)
          else if (!vent) pane(v, u, w, t)
          else if (detail && j % 2 === 0) beam(v, [t[0], t[1], t[2] + 1.2], gauge)
          beam(v, t, gauge)
          beam(v, u, gauge, i ? gauge * 0.8 : gauge * 1.8, i ? white : steel)
          if (i === 0 && detail) beam(v, u, 0.65, 0.18, wet ? 0x739da9 : steel)
        }
        if (detail && !gate && j % 2 === 0) {
          const a0 = angle + j * da
          beam(point(a0, 0, 70.3), point(a0, -0.5, 70.3), 0.24, 0.24, steel)
        }
      }
      if (detail) {
        for (const m of modules) {
          const [x, y, z] = m.at,
            tilt = Math.acos(m.normal[2])
          box(0x8da59f, x, y + 10, z, design.moduleLength, design.moduleWidth, 0.065, m.a, 0, tilt)
          beam(
            [x, y + 10, z],
            [x - 0.29 * m.normal[0], y + 10 - 0.29 * m.normal[1], z - 0.29 * m.normal[2]],
            0.095,
            0.095,
            steel,
          )
        }
        for (const s of [-1, 1])
          beam(
            point(sector.center + (sector.span * s) / 2, 0),
            point(sector.center + (sector.span * s) / 2, 0.55),
            0.3,
            0.3,
            dark,
          )
      }
    } else {
      for (let i = 0; i < count; i++) {
        const a = angle + ((i - 0.5) * TAU) / count,
          b = a + TAU / count
        const post = id === 'B05' ? 3.2 : h - 0.28
        if (id === 'B05' ? i % 4 === 2 : i !== 0 && i !== 1)
          beam(point(a, 0, r - 0.12), point(a, post, r - 0.12), 0.135, 0.15)
        if (id !== 'B05' && !(i === 0 || i === 1 || i === count - 1)) {
          pane(point(a, 0.15), point(b, 0.15), point(b, post), point(a, post))
          for (const z of [0.13, post - 0.06]) beam(point(a, z), point(b, z), 0.14, 0.16, stone)
        }
        if (roof && id !== 'B05') beam(point(a, post), point(b, post), 0.4, 0.28)
        if (i !== 0 && i !== 1 && i !== count - 1)
          beam(
            point(a, 0.013, r - 0.4),
            point(b, 0.013, r - 0.4),
            0.12,
            0.025,
            wet ? 0x578c95 : steel,
          )
      }
      if (roof && id !== 'B05') {
        round(0, 0, h - 0.14, 2 * r, 0.28)
        round(0, 0, h + 0.01, 2 * r - 1.4, 0.06, stone)
        round(0, 0, h + 0.08, 3.8, 0.11, steel)
      }
      if (id === 'B05' && roof && !wet)
        for (const sign of [-1, 1])
          for (let i = 0; i < 14; i++)
            box(white, 0, sign * (1.1 + i * 0.45), 3.25, 12, 0.41, 0.1, 0, 0.12)
    }
    if (detail && !dome) {
      if (id === 'B04') {
        const { box } = furniture('ECO-SPC-000085')
        box(wood, 0, counter.y, 0.5, 7.1, 0.98, 1)
        box(white, 0, counter.y, 1.06, counter.width, counter.depth, 0.12)
      }
      for (const sign of [-1, 1]) {
        if (id === 'B02') {
          for (const [index, x] of focusBays.x.entries()) {
            const { box, table, seat } = furniture(
              (sign < 0 ? focusBays.south : focusBays.north)[index],
            )
            const y = sign * 4.9
            table(x, y, 3.45, 0.95)
            for (const dx of [-0.88, 0.88]) {
              seat(x + dx, y - sign * 1.04, sign > 0 ? 0 : Math.PI)
              box(steel, x + dx, y, 1.18, 0.77, 0.1, 0.43)
            }
            box(wood, x, y + sign * 0.56, 1.12, 3.68, 0.11, 2.24)
            box(white, x - 1.85, y, 1, 0.12, 2.85, 2)
            if (roof) box(stone, x, y, 3.65, 3.4, 2.2, 0.12)
          }
          box(steel, -8, sign * 2.2, 1.03, 1.15, 1.85, 2.06)
        } else if (id === 'B03') {
          for (const x of [-5.5, 0, 5.5]) {
            const { box, round, table, seat } = furniture(
              sign < 0 ? 'ECO-SPC-000082' : 'ECO-SPC-000083',
            )
            const y = sign * 5.4
            table(x, y, 4.1, 1.35)
            box(stone, x, y, 0.34, 3.4, 1.19, 0.65)
            box(steel, x + 1, y, 0.85, 0.86, 0.62, 0.13)
            round(x - 1, y, 1.13, 0.58, 0.65)
            box(dark, x - 1, y, 1.46, 0.4, 0.4, 0.05)
            for (const a of [-0.8, 0.8]) seat(x + a, y - 1.3 * sign, sign > 0 ? 0 : Math.PI)
            if (roof) box(steel, x, y, 3.4, 3.8, 0.33, 0.32)
          }
          box(white, sign * 5.4, 2.2, 1.16, 8.4, 0.17, 2.32)
          box(steel, sign * 9.1, 3.2, 1.24, 1.15, 1.46, 2.48)
        } else if (id === 'B04' || id === 'B05') {
          for (const x of [-3.85, 3.85]) {
            const { round, table, seat } = furniture(
              id === 'B04' ? 'ECO-SPC-000084' : 'ECO-SPC-000086',
            )
            const y = sign * 3.82
            if (id === 'B04') {
              round(x, y, 0.39, 0.26, 0.78, steel)
              round(x, y, 0.77, 1.85, 0.13)
            } else table(x, y, 4.2, 1.48)
            if (!wet || id === 'B04')
              for (let j = 0; j < 3; j++) {
                const a = (j * TAU) / 3
                if (id === 'B04') seat(...polar(x, y, 1.36, a), a + Math.PI / 2)
                else seat(x + 1.32 * (j - 1), y - sign * 1.37, sign > 0 ? 0 : Math.PI)
              }
          }
          if (id === 'B04') {
            plant(sign * 7.65, 2.1, 1.46)
          } else
            for (let j = 0; j < 7; j++)
              box(
                wood,
                0,
                sign * (1.8 + j),
                0.012,
                2 * Math.sqrt(r * r - (2 + j) ** 2) - 1,
                0.035,
                0.02,
              )
        }
      }
    }
  }
  finish()
  for (const parts of sets.values()) parts.finish()
  if (panes.length) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(panes, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: 0xc7dcdb,
        transparent: true,
        opacity: wet ? 0.34 : 0.19,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    mesh.name = id + ' / glazing'
    shared.add(mesh)
  }
  return { root, dispose: retainResources(root), cost: () => sceneCost(root) }
}
export type KitTools = Omit<ReturnType<ReturnType<typeof kit>>, 'finish'>
