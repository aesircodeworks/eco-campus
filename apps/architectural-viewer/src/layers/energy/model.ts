import * as T from 'three'
import {
  plant,
  branches,
  design,
  modules,
  ventPair,
  type Energy,
  type Day,
} from '@aesircodeworks/eco-campus/systems/energy'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, polar, TAU, type XYZ } from '@aesircodeworks/eco-campus/core'
import { shellPoint } from '@aesircodeworks/eco-campus/systems/water'
import { facadeRadius, rad } from '@aesircodeworks/eco-campus/spatial'
import {
  Batch,
  group,
  mesh,
  stone,
  steel,
  clay,
  porcelain,
  matte,
  disc,
} from '@aesircodeworks/eco-campus/three'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import type { Campus } from '@aesircodeworks/eco-campus'

export const energyViews = {
  air: 'Airflow',
  heat: 'Heat',
  facade: 'Façade',
  pv: 'Solar',
  bank: 'Battery',
}
export type EnergyView = keyof typeof energyViews
const blue = 0x227ea6,
  orange = 0xd67432,
  green = 0x188462
const toVec = (p: XYZ) => new T.Vector3(...p)
const dark = matte(0x607577),
  gold = matte(0xc78b34),
  sage = matte(0x328c7e)

function powerPlant(root: T.Group) {
  const node = group(root, 'Inverter and storage')
  node.position.set(...plant)
  const b = new Batch(node)
  b.box(stone, 0, 0, 0.08, 9.4, 3.8, 0.18)
  b.box(clay, 0, 0, 0.2, 9.2, 3.6, 0.1)
  b.box(stone, 0, 1.4, 1.98, 9, 0.12, 3.47)
  const led: T.Mesh[] = []
  const lights = [matte(0x298673), matte(0x90b9b4)]
  for (let j = 0; j < 6; j++) {
    const x = -0.96 + j * 0.89
    b.box(steel, x, 0, 0.39, 0.86, 1.17, 0.26)
    b.box(clay, x, 0, 1.63, 0.86, 1.12, 2.32)
    b.box(stone, x, 0, 2.86, 0.88, 1.18, 0.12)
    b.box(dark, x, -0.57, 1.63, 0.73, 0.04, 2.14)
    for (let k = 0; k < 10; k++) {
      const z = 0.694 + k * 0.205
      b.box(porcelain, x, -0.602, z, 0.67, 0.055, 0.167)
      b.box(steel, x - 0.16, -0.64, z, 0.22, 0.038, 0.035)
      const strip = mesh(node, new T.BoxGeometry(0.125, 0.047, 0.057), lights[0], false)
      strip.position.set(x + 0.202, -0.645, z)
      led.push(strip)
    }
    b.post(sage, x, 0.23, 2.9, 0.037, 0.42)
    b.post(gold, x, 0.03, 2.9, 0.037, 0.3)
  }
  for (const x of [-3.64, -2.36]) {
    b.box(clay, x, 0.01, 1.55, 1.15, 1.26, 2.54)
    b.box(stone, x, -0.64, 1.56, 1.04, 0.05, 2.38)
    b.box(dark, x, -0.682, 2.09, 0.66, 0.05, 0.42)
    b.box(sage, x, -0.715, 2.09, 0.41, 0.03, 0.076)
    for (let j = 0; j < 11; j++) b.box(steel, x, -0.684, 0.55 + j * 0.055, 0.77, 0.04, 0.02)
    b.post(gold, x, 0.03, 2.82, 0.049, 0.38)
    b.post(sage, x, 0.23, 2.82, 0.049, 0.5)
  }
  b.rod(gold, [-3.64, 0.03, 3.2], [3.49, 0.03, 3.2], 0.046)
  b.rod(sage, [-3.64, 0.23, 3.32], [3.49, 0.23, 3.32], 0.046)
  b.rod(sage, [-2.36, 0.2, 3.31], [-2.36, -1.19, 3.31], 0.062)
  b.post(sage, -2.36, -1.19, -0.33, 0.062, 3.64)
  b.rod(sage, [-2.36, -1.19, -0.33], [-2.36, -3.1, -0.33], 0.062)
  b.post(sage, -2.36, -3.1, -0.33, 0.065, 1)
  b.box(stone, -2.36, -3.1, 0.07, 1.01, 0.71, 0.16)
  b.box(clay, -2.36, -3.1, 0.72, 0.72, 0.42, 1.22)
  b.box(steel, -2.36, -3.1, 1.38, 0.84, 0.53, 0.11)
  b.box(dark, -2.36, -3.32, 0.94, 0.47, 0.05, 0.27)
  b.box(sage, -2.36, -3.357, 0.94, 0.28, 0.04, 0.075)
  b.finish()
  return {
    node,
    level(value: number) {
      led.forEach((l, j) => (l.material = lights[j % 10 < Math.round(value * 10) ? 0 : 1]))
    },
  }
}

function solarField(root: T.Group) {
  const node = group(root, 'D01 solar canopy')
  const ribs = new Batch(node)
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36
    for (let j = 0; j < 32; j++) {
      const t = (j * Math.PI) / 64
      if (a > Math.PI && j < 18) continue // remove foreground ribs in the study
      ribs.rod(stone, shellPoint(a, t), shellPoint(a, t + Math.PI / 64), 0.103)
      if (j % 4 === 0)
        for (let k = 0; k < 5; k++)
          ribs.rod(
            clay,
            shellPoint(a + k * 2 * rad, t),
            shellPoint(a + (k + 1) * 2 * rad, t),
            0.112,
          )
    }
  }
  // Curved support rails follow the shell under each uninterrupted panel row.
  for (const m of modules) {
    const { a, t } = m
    const rail = (u: number): XYZ =>
      toVec(shellPoint(u, t)).addScaledVector(toVec(m.normal), 0.061).toArray()
    ribs.rod(steel, rail(a - rad), rail(a + rad), 0.089)
    if (m.row === 0 || m.row === 9)
      ribs.rod(clay, shellPoint(a, t - 0.021), shellPoint(a, t + 0.021), 0.084)
  }
  // Separate collectors descend on either side of the reserved gutter.
  for (let j = 0; j < 28; j++)
    ribs.rod(gold, shellPoint(119 * rad, j * 0.035), shellPoint(119 * rad, (j + 1) * 0.035), 0.17)
  for (let j = 0; j < 26; j++)
    ribs.rod(gold, shellPoint((119 - j * 2) * rad, 0), shellPoint((117 - j * 2) * rad, 0), 0.16)
  const spine = 67 * rad
  for (let j = 0; j < 28; j++)
    ribs.rod(gold, shellPoint(spine, j * 0.035), shellPoint(spine, (j + 1) * 0.035), 0.19)
  const entry: XYZ = [plant[0] - 3.64, plant[1] + 0.03, 3.2]
  const corner: XYZ = [entry[0], entry[1] + 1.9, 0]
  ribs.rod(gold, shellPoint(spine, 0), corner, 0.155)
  ribs.rod(gold, corner, [corner[0], corner[1], 3.2], 0.095)
  ribs.rod(gold, [corner[0], corner[1], 3.2], entry, 0.095)
  ribs.finish()
  const modulesGroup = group(node, 'PV modules')
  const panel = new T.InstancedMesh(
    new T.BoxGeometry(design.moduleWidth, design.moduleLength, 0.11),
    matte(0xffffff),
    modules.length,
  )
  const back = new T.InstancedMesh(
    new T.BoxGeometry(design.moduleWidth + 0.067, design.moduleLength + 0.069, 0.14),
    porcelain,
    modules.length,
  )
  modulesGroup.add(panel, back)
  const m = new T.Matrix4()
  modules.forEach(({ a, at, normal }, j) => {
    const n = toVec(normal),
      t = new T.Vector3(-Math.sin(a), Math.cos(a), 0)
    m.makeBasis(t, new T.Vector3().crossVectors(n, t), n).setPosition(toVec(at))
    panel.setMatrixAt(j, m)
    back.setMatrixAt(j, m.setPosition(toVec(at).addScaledVector(n, -0.053)))
  })
  const skin = mesh(
    node,
    new T.SphereGeometry(1, 96, 40, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xb5c9ce,
      transparent: true,
      depthWrite: false,
      opacity: 0.18,
      side: T.DoubleSide,
    }),
    false,
  )
  skin.scale.set(70, 70, 48)
  skin.position.y = -10
  const sun = mesh(
    node,
    new T.SphereGeometry(1.8, 24, 16),
    new T.MeshBasicMaterial({ color: 0xe6a74a }),
    false,
  )
  return {
    node,
    update(s: Energy, d: Pick<Day, 'now'>, sunFactor = 1) {
      const dir = toVec(d.now.sun.direction)
      skin.visible = s.closed
      sun.visible = dir.z > 0 && sunFactor > 0.3
      sun.position.copy(dir).multiplyScalar(75)
      sun.position.y -= 10
      const cool = new T.Color(0x627f8d),
        lit = new T.Color(0xe4b160)
      modules.forEach((cell, j) =>
        panel.setColorAt(
          j,
          s.solar
            ? cool
                .clone()
                .lerp(
                  lit,
                  Math.max(0, dir.dot(toVec(cell.normal))) *
                    Math.sqrt(Math.max(0, dir.z)) *
                    sunFactor,
                )
            : new T.Color(0xc7ccc7),
        ),
      )
      panel.instanceColor!.needsUpdate = true
    },
  }
}

// Section through the actual slab and atrium meshes. The shared materials
// are cloned so clipping cannot affect any other study.
export function energyModel(scene: T.Scene, model: Campus) {
  const root = group(scene, 'Energy')
  root.rotation.x = -Math.PI / 2
  root.visible = false
  const clip = new T.Plane(new T.Vector3(0, 0, -1), 2.4)
  const materials = new Map<T.Material, T.Material>()
  const cut = (node: T.Object3D) =>
    node.traverse((c) => {
      if (!(c instanceof T.Mesh || c instanceof T.Line)) return
      const m = c.material as T.Material
      if (!materials.has(m)) {
        const v = m.clone()
        if (m instanceof T.MeshBasicMaterial && m.color) (v as T.MeshBasicMaterial).color = m.color
        v.onBeforeCompile = m.onBeforeCompile
        v.customProgramCacheKey = m.customProgramCacheKey
        v.clippingPlanes = [clip]
        v.clipShadows = true
        if (!v.transparent) v.side = T.DoubleSide
        materials.set(m, v)
      }
      c.material = materials.get(m)
    })
  const tree = model.tree.clone()
  const atrium = model.root.getObjectByName('atrium')!.clone()
  root.add(tree, atrium)
  const ground = group(root, 'Base')
  disc(ground, clay, 0, 0, -0.27, 27, 0.45, 180)
  disc(ground, stone, 0, 0, -0.72, 26.8, 0.16, 180)
  const sashMat = new T.MeshPhongMaterial({
    color: 0x9bc6ce,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const ventMat = matte(0x458ea0)
  const sashGroups: T.Group[] = [],
    screens: T.Group[] = []
  const floors = model.levels.map((level, i) => {
    const floor = group(root, plates[i].id)
    floor.position.z = plates[i].z
    const rooms = group(floor, 'Occupied areas')
    const face = group(floor, 'Openings')
    const planting = group(floor, 'Garden')
    for (const c of level.children) {
      if (c.name.startsWith('zone-') && !c.userData.outdoor) {
        const room = c.clone(false)
        for (const part of c.children)
          if (['partitions', 'furniture'].includes(part.name)) room.add(part.clone())
        rooms.add(room)
      }
      if (
        c.name === 'Plate ' + plates[i].id ||
        c.name === 'Atrium rim' ||
        (!c.name && c instanceof T.Mesh)
      )
        floor.add(c.clone())
      if (['stair', 'structure', 'sill'].includes(c.name) || entrances.some((e) => e.id === c.name))
        face.add(c.clone())
      if (c.name === 'curtain') face.add(c.getObjectByName('frames')!.clone())
    }
    level.traverse((c) => {
      if (['Raised bed', 'Outdoor planting'].includes(c.name)) planting.add(c.clone())
    })
    const band = new Batch(face)
    if (i < 4)
      for (const b of branches[i].bays) {
        const { x, y, w, turn: a, nx, ny } = b
        band.box(sashMat, x, y, 1.69, w, 0.035, 3.04, a)
        band.box(clay, x + nx * 0.26, y + ny * 0.26, 3.19, w + 0.08, 0.56, 0.058, a)
        if (!b.vent) band.box(sashMat, x, y, 3.82, w, 0.035, 1.06, a)
        else {
          const hinge = group(face, 'Top hung ' + b.k)
          hinge.position.set(x, y, 4.35)
          hinge.rotation.z = a
          const sash = group(hinge, 'Operable transom')
          const batch = new Batch(sash)
          batch.box(sashMat, 0, 0, -0.53, w - 0.04, 0.055, 1.04)
          for (const t of [-1, 1])
            batch.box(steel, t * (w / 2 - 0.035), 0, -0.53, 0.045, 0.085, 1.06)
          batch.box(ventMat, 0, 0, -1.023, w, 0.09, 0.065)
          batch.finish()
          sashGroups.push(sash)
        }
      }
    band.finish()
    // One retracting external screen per floor, with aligned horizontal slats.
    if (i < 4) {
      const blinds = group(face, 'External screens')
      blinds.position.z = 3.13
      const louvers = new Batch(blinds)
      for (const { x, y, w, turn: a, nx, ny } of branches[i].bays) {
        for (let j = 0; j < 12; j++)
          louvers.box(
            clay,
            x + 0.34 * nx,
            y + 0.34 * ny,
            -0.12 - 0.234 * j,
            w + 0.029,
            0.25,
            0.09,
            a,
          )
      }
      louvers.finish()
      screens.push(blinds)
    }
    const fittings = group(face, 'Climate lamps')
    level.traverse((c) => {
      if (c.name.startsWith('Lighting · ')) fittings.add(c.clone())
    })
    fittings.visible = false
    cut(floor)
    return { floor, face, planting, rooms, fittings }
  })
  const heat = group(root, 'Thermal ring')
  const cells = branches.map(({ i }) =>
    Array.from({ length: 12 }, (_, k) => {
      const pos: number[] = []
      for (let j = 0; j < 16; j++) {
        const a = ((k + j / 16) * TAU) / 12 + (j === 0 ? 0.002 : 0),
          b = ((k + (j + 1) / 16) * TAU) / 12 - (j === 15 ? 0.002 : 0)
        const p = (angle: number, r: number) => [...polar(0, 0, r, angle), plates[i].z + 0.052]
        const outer = (a: number) => p(a, facadeRadius(i, a) - 0.08)
        const a0 = p(a, 8.4),
          b0 = p(b, 8.4)
        pos.push(...a0, ...outer(a), ...outer(b), ...a0, ...outer(b), ...b0)
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      return mesh(
        heat,
        geo,
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.76,
          depthWrite: false,
        }),
        false,
      )
    }),
  )
  const plantModel = powerPlant(root),
    pv = solarField(root)
  const air = group(root, 'Ventilation')
  const cone = new T.ConeGeometry(0.33, 0.94, 15).rotateX(Math.PI / 2)
  const zAxis = new T.Vector3(0, 0, 1)
  const colours = new Map(
    [blue, orange, green].map((c) => [c, new T.MeshBasicMaterial({ color: c })]),
  )
  let routes: { path: T.CatmullRomCurve3; head: T.Mesh; phase: number; rate: number }[] = []
  const curves: T.Mesh[] = []
  function route(points: XYZ[], colour: number, rate: number, count = 2) {
    const path = new T.CatmullRomCurve3(points.map(toVec))
    const line = mesh(
      air,
      new T.TubeGeometry(path, 64, 0.086, 8, false),
      colours.get(colour)!,
      false,
    )
    curves.push(line)
    for (let j = 0; j < count; j++) {
      const head = mesh(air, cone, colours.get(colour)!, false)
      routes.push({ path, head, phase: (j + 0.48) / count, rate })
    }
  }
  function tick(dt: number) {
    for (const r of routes) {
      r.phase = (r.phase + dt * r.rate) % 1
      r.head.position.copy(r.path.getPointAt(r.phase))
      r.head.quaternion.setFromUnitVectors(zAxis, r.path.getTangentAt(r.phase))
    }
  }
  function update(
    view: EnergyView,
    i: number,
    s: Energy,
    d: Pick<Day, 'now'>,
    climate?: { factor: number; lamps: number },
  ) {
    const section = view === 'air',
      plan = view === 'heat',
      solar = view === 'pv',
      bank = view === 'bank'
    const a = (90 - s.bearing) * rad
    const c = Math.cos(a),
      n = Math.sin(a)
    clip.normal.copy(climate ? world(0, 1, 0) : world(n, -c, 0))
    clip.constant = section ? 2.95 : 200
    tree.visible = !bank && !plan
    tree.getObjectByName('Foliage')!.visible = s.canopy
    atrium.visible = ground.visible = tree.visible
    for (const { floor, face, planting, rooms, fittings } of floors) {
      fittings.visible = !!climate?.lamps
      floor.visible = !bank && (!plan || floor === floors[i].floor)
      rooms.visible = plan
      face.visible = !plan
      planting.visible = !plan && (floor !== floors[4].floor || s.green)
    }
    for (const g of sashGroups) g.rotation.x = s.vents * 0.55 * rad
    for (const g of screens) g.scale.z = Math.max(0.015, s.shade / 100)
    pv.node.visible = solar
    if (solar) pv.update(s, d, climate?.factor)
    plantModel.node.visible = bank || solar
    plantModel.level(d.now.state / design.storage)
    heat.visible = plan
    for (const [level, patches] of cells.entries()) {
      patches.forEach((m, k) => {
        m.visible = level === i
        const temp = d.now.floors[level].zones[k]
        const t = T.MathUtils.clamp((temp - 22) / 8, 0, 1)
        ;(m.material as T.MeshBasicMaterial).color
          .set(t < 0.5 ? 0x4698bc : 0x8dc9ad)
          .lerp(new T.Color(t < 0.5 ? 0x8dc9ad : 0xe47843), t < 0.5 ? t * 2 : t * 2 - 1)
      })
    }
    for (const m of curves) m.geometry.dispose()
    curves.length = 0
    routes = []
    air.clear()
    if (section || plan)
      for (const [level, f] of d.now.floors.entries()) {
        if (plan && level !== i) continue
        const [from, to] = ventPair(level, s.bearing)
        const z = plates[level].z + (plan ? 1.15 : 2.38)
        const pt = (x: number, y: number, h = z): XYZ => [x * c - y * n, x * n + y * c, h]
        const opening = (b: typeof from, out: number): XYZ => [
          b.x + b.nx * out,
          b.y + b.ny * out,
          plan ? z : b.z - 0.35,
        ]
        if (f.cross > 0.01 || f.stack > 0.01) {
          const pace = 0.065 + Math.min(0.16, f.cross * 0.014)
          route([opening(from, 6), opening(from, 0), pt(10, 0), pt(6, 0, z + 0.12)], blue, pace)
          if (f.cross > 0.01)
            route([pt(-6, 0, z + 0.12), pt(-10, 0), opening(to, 0), opening(to, 6)], green, pace)
          if (plan && f.cross > 0.01)
            for (const sign of [-1, 1])
              route(
                [pt(8.9, 0), pt(7, sign * 6), pt(0, sign * 9.5), pt(-7, sign * 6), pt(-8.9, 0)],
                blue,
                pace,
                3,
              )
        }
        if (f.stack > 0.01 && !plan) {
          const side = level % 2 ? -1 : 1
          route(
            [
              pt(side * 10, 0),
              pt(side * 6, -0.5, z + 0.6),
              pt(side * (5 + level * 0.32), -1, z + 3.2),
              pt(side * (5.45 + level * 0.32), -1, 21.1),
              pt(side * (6.6 + level * 0.32), -2, 24),
            ],
            orange,
            0.105,
            level < 2 ? 3 : 2,
          )
        }
      }
    tick(0)
  }
  return {
    root,
    update,
    tick,
    get moving() {
      return routes.length > 0
    },
  }
}
