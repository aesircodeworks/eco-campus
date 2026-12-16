import * as T from 'three'
import type { Campus } from '@aesircodeworks/eco-campus'
import {
  Batch,
  group,
  mesh,
  clay,
  porcelain,
  stone,
  steel,
  matte,
  disc,
  ring,
} from '@aesircodeworks/eco-campus/three'
import { entrances } from '@aesircodeworks/eco-campus/interactions'
import { plates, polar, seeded, TAU, type XYZ } from '@aesircodeworks/eco-campus/core'
import {
  zones,
  links,
  capacity,
  detention,
  tank,
  gallery,
  vault,
  bufferCapacity,
  recover,
  sector,
  shellPoint,
  flowing,
  type Pipe,
  type Budget,
  type Scenario,
} from '@aesircodeworks/eco-campus/systems/water'

export const views = {
  system: 'Overview',
  catch: 'Collection',
  tank: 'Cistern',
  drip: 'Irrigation',
  garden: 'Detention',
}
export type WaterView = keyof typeof views
const blue = matte(0x237ca9),
  teal = matte(0x00866a),
  amber = matte(0xbd732e)
const slate = matte(0x778886),
  gravel = matte(0xc9c9bf)
const colours = {
  rain: blue,
  supply: teal,
  spill: amber,
  flush: amber,
  bypass: amber,
  return: teal,
  drain: teal,
}

function reservoirs(root: T.Group) {
  const base = new Batch(root)
  const { x, y, width: w, depth: d, base: z, height: h } = tank
  // Retained rear wall, ends and sectioned cover with removable inspection grates.
  base.box(stone, x, y, z - 0.18, w + 0.52, d + 0.52, 0.36)
  base.box(clay, x, y - d / 2 - 0.11, z + 1.3, w + 0.44, 0.22, 2.6)
  for (const side of [-1, 1]) {
    base.box(clay, x + side * (w / 2 + 0.11), y, z + 1.3, 0.22, d, 2.6)
    base.box(porcelain, x + side * (w / 2 + 0.11), y, z + 2.63, 0.29, d + 0.22, 0.1)
    base.box(stone, x + side * 3, y - 1.5, z + 2.65, 1.65, 1, 0.16)
    for (let j = 0; j < 17; j++)
      base.box(steel, x + side * 3 - 0.72 + j * 0.09, y - 1.5, z + 2.756, 0.045, 0.8, 0.052)
  }
  base.box(clay, x, y - 2, z + 2.62, w + 0.55, 0.43, 0.17)
  base.box(steel, x, y - 1.82, z + h, w, 0.04, 0.042)
  for (let j = 0; j <= 15; j++)
    base.box(slate, x + 1.5, y - 1.86, z + (j * h) / 15, j % 5 ? 0.16 : 0.36, 0.072, 0.029)
  for (const u of [-8.4, -7.8]) base.post(steel, u, 25.27, z, 0.041, 2.99)
  for (let j = 1; j < 10; j++)
    base.rod(steel, [-8.4, 25.27, z + 0.3 * j], [-7.8, 25.27, z + 0.3 * j], 0.032)
  // Basket screen, separate first-flush receiver, submerged pump and valve wheels.
  for (const [u, v, r, b, t] of [
    [-4.5, 27, 0.71, -2.45, -0.18],
    [-4.5, 28.6, 0.44, -2.65, -1.19],
    [-13, 27, 0.32, z, -2.12],
  ]) {
    disc(root, stone, u, v, b + 0.09, r + 0.07, 0.15)
    disc(root, u === -13 ? teal : clay, u, v, t, r, t - b - 0.09)
    for (const top of [b + 0.2, t - 0.1, t]) disc(root, steel, u, v, top, r + 0.045, 0.08)
    disc(root, slate, u, v, t + 0.02, r * 0.92, 0.035)
    for (let j = -7; j <= 7; j++)
      base.box(
        porcelain,
        u + r * j * 0.118,
        v,
        t + 0.056,
        r * 0.057,
        1.8 * Math.sqrt(r * r - (r * j * 0.118) ** 2),
        0.054,
      )
    for (let j = 0; j < 24; j++)
      base.post(steel, ...polar(u, v, r, (j * TAU) / 24), b + 0.18, 0.016, t - b - 0.28)
  }
  for (const [u, v, t] of [
    [-12, 26, -1.06],
    [-5.68, 27, -1.33],
    [-14.7, 26.28, -1.8],
  ]) {
    base.post(steel, u, v, t, 0.06, 0.38)
    ring(root, slate, u, v, t + 0.39, 0.22, 0.044, 0.048)
    for (let j = 0; j < 3; j++) base.box(steel, u, v, t + 0.36, 0.4, 0.03, 0.03, (j * TAU) / 3)
  }
  const g = gallery
  // Section through planted cover, layered filter and open stone storage.
  base.box(stone, g.x, g.y, g.base - 0.15, g.width + 0.28, g.depth + 0.28, 0.25)
  base.box(clay, g.x, g.y - 2.03, -1.62, 6.22, 0.15, 3.24)
  for (const side of [-1, 1]) base.box(stone, g.x + side * 3.06, g.y - 0.65, -1.62, 0.12, 2.7, 3.24)
  for (const [top, thickness, material] of [
    [-0.02, 0.48, stone],
    [-0.5, 0.62, gravel],
    [-1.12, 0.18, porcelain],
    [-1.3, 0.85, stone],
  ] as const) {
    base.box(material, g.x, g.y - 0.65, top - thickness / 2, 6, 2.7, thickness)
  }
  const random = seeded(39)
  for (let j = 0; j < 580; j++) {
    const u = g.x - 2.9 + random() * 5.8,
      v = g.y - 1.9 + random() * 3.8
    const r = 0.065 + 0.086 * random()
    base.ellipsoid(
      j % 3 ? gravel : clay,
      u,
      v,
      g.base + 0.11 + 0.72 * random(),
      r * 1.45,
      r,
      r * 0.93,
      random() * TAU,
    )
  }
  for (let j = 0; j < 65; j++) {
    const u = g.x - 2.83 + random() * 5.66,
      v = g.y - 1.88 + random() * 2.42
    const h = 0.26 + random() * 0.63
    base.ellipsoid(stone, u, v, 0, 0.21, 0.16, 0.09, j)
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + j
      const p: XYZ = [...polar(u, v, random() * 0.27, a), h * (0.54 + random() * 0.5)]
      base.rod(k % 2 ? clay : gravel, [u, v, 0], p, 0.027, true)
      if (k % 4 === 0) base.ellipsoid(porcelain, ...p, 0.035, 0.035, 0.105, a)
    }
  }
  // Cutaway walls and access covers expose the storage level and the return pump.
  const v = vault
  base.box(stone, v.x, v.y, v.base - 0.14, v.width + 0.42, v.depth + 0.42, 0.28)
  base.box(clay, v.x, v.y - 3.09, v.base + 1.14, v.width + 0.4, 0.18, 2.28)
  for (const side of [-1, 1]) {
    base.box(clay, v.x + side * 5.09, v.y, v.base + 1.14, 0.18, v.depth, 2.28)
    base.box(porcelain, v.x + side * 5.09, v.y, v.base + 2.32, 0.25, v.depth + 0.22, 0.1)
    const x = v.x + side * 3.65
    base.box(slate, x, v.y - 2.5, -1.92, 2, 1.25, 0.16)
    for (let j = 0; j < 16; j++)
      base.box(porcelain, x - 0.89 + j * 0.118, v.y - 2.5, -1.79, 0.05, 1.12, 0.11)
  }
  for (let j = 0; j < 11; j++) base.box(steel, v.x - 3 + j * 0.6, v.y - 2.96, -3.24, 0.04, 0.08, 2)
  base.post(teal, -12.9, 33, -4.25, 0.38, 1.18)
  for (let j = 0; j < 6; j++) base.post(steel, -12.9, 33, -4.16 + j * 0.19, 0.408, 0.065)
  base.finish()
  const volume = (body: typeof tank, colour: number) => {
    const fill = mesh(
      root,
      new T.BoxGeometry(body.width - 0.015, body.depth - 0.015, 1),
      new T.MeshPhongMaterial({
        color: colour,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        shininess: 55,
      }),
      false,
    )
    return (fraction: number) => {
      fill.visible = fraction > 0
      fill.scale.z = Math.max(0.0001, body.height * fraction)
      fill.position.set(body.x, body.y, body.base + fill.scale.z / 2)
    }
  }
  const surge = volume(vault, 0x63a8be)
  const water = volume(tank, 0x65b8ca),
    overflow = volume(g, 0xa1c6be)
  return (b: Pick<Budget, 'stored' | 'final' | 'retained'>) => {
    surge(b.stored / bufferCapacity)
    water(b.final / capacity)
    overflow(b.retained / detention)
  }
}

function domeSector(node: T.Group) {
  const ribs = new Batch(node)
  const geometry = new T.BufferGeometry()
  const points: number[] = [],
    index: number[] = []
  const at = (j: number, k: number) =>
    shellPoint(sector.center + (j / 12 - 0.5) * sector.span, (k * Math.PI) / 64)
  for (let j = 0; j <= 12; j++)
    for (let k = 0; k <= 32; k++) {
      const p = at(j, k),
        u = j * 33 + k
      points.push(...p)
      if (j && k) index.push(u - 34, u - 33, u, u - 34, u, u - 1)
      if (k && j % 3 === 0) ribs.rod(clay, at(j, k - 1), p, 0.14)
      if (j && k % 4 === 0 && k < 32)
        ribs.rod(k ? porcelain : blue, at(j - 1, k), p, k ? 0.085 : 0.26)
    }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  mesh(
    node,
    geometry,
    new T.MeshLambertMaterial({
      color: 0xb9dfeb,
      opacity: 0.62,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    false,
  )
  ribs.finish()
}

export function waterModel(scene: T.Scene, model: Campus) {
  const root = group(scene, 'Water study')
  root.rotation.x = -Math.PI / 2
  root.visible = false
  const plinth = group(root, 'Section base')
  disc(plinth, porcelain, 0, 0, -3.65, 26.9, 0.47, 192)
  disc(plinth, stone, 0, 0, -4.12, 26.65, 0.22, 192)
  ring(plinth, steel, 0, 0, -3.64, 26.55, 0.04, 0.02)
  const equipment = group(root, 'Stormwater plant')
  const updateLevel = reservoirs(equipment)
  const dome = group(root, 'D01 catchment')
  domeSector(dome)
  const tree = model.tree.clone()
  root.add(tree)
  const atrium = model.root.getObjectByName('atrium')!.clone()
  root.add(atrium)
  // Share original slab, rail, stair, column and planter geometry without
  // changing the original level transforms or any walkable surfaces.
  const floors = model.levels.map((level, i) => {
    const frame = group(root, 'Section ' + plates[i].id)
    frame.position.z = plates[i].z
    const structure = group(frame, 'Uprights')
    const planting = group(frame, 'Bed foliage')
    for (const obj of level.children) {
      if (
        ['structure', 'stair', 'sill', 'curtain'].includes(obj.name) ||
        entrances.some((d) => d.id === obj.name)
      )
        structure.add(obj.clone())
      if (
        obj.name === 'Plate ' + plates[i].id ||
        obj.name === 'Atrium rim' ||
        (!obj.name && obj instanceof T.Mesh)
      )
        frame.add(obj.clone())
    }
    level.traverse((obj) => {
      if (obj.name === 'Raised bed') frame.add(obj.clone())
      if (obj.name === 'Outdoor planting') planting.add(obj.clone())
    })
    return { frame, planting, structure }
  })
  const pulseGeo = new T.ConeGeometry(1, 3.3, 12).rotateX(Math.PI / 2)
  const axis = new T.Vector3(0, 0, 1)
  function tracer(parent: T.Group, p: Pipe, r: number) {
    const arrow = mesh(
      parent,
      pulseGeo,
      new T.MeshBasicMaterial({ color: colours[p.kind].color }),
      false,
    )
    arrow.scale.setScalar(r)
    const line = p.points.map((v) => new T.Vector3(...v))
    const distance = [0]
    for (let j = 1; j < line.length; j++)
      distance.push(distance[j - 1] + line[j].distanceTo(line[j - 1]))
    const length = distance.at(-1)!
    const delta = new T.Vector3()
    return (time: number) => {
      const a = (time * (r > 0.22 ? 5 : 2) + length * 0.19) % length
      let j = 1
      while (j < line.length - 1 && a >= distance[j]) j++
      arrow.position.lerpVectors(
        line[j - 1],
        line[j],
        (a - distance[j - 1]) / (distance[j] - distance[j - 1] || 1),
      )
      arrow.quaternion.setFromUnitVectors(axis, delta.subVectors(line[j], line[j - 1]).normalize())
    }
  }
  function drawPipe(b: Batch, p: Pipe, r: number, colour = colours[p.kind]) {
    p.points.forEach((v, j) => {
      if (j) b.rod(colour, p.points[j - 1], v, r)
      if (j < 3 || j === p.points.length - 1)
        b.ellipsoid(colour, ...v, r * 1.22, r * 1.22, r * 1.22)
    })
  }
  const shellArrows = group(dome, 'Gravity to gutter')
  const shellFlow = [-0.32, 0, 0.32].map((offset) =>
    tracer(
      shellArrows,
      {
        kind: 'rain',
        from: 'Crown',
        to: 'D01 gutter',
        points: Array.from({ length: 49 }, (_, k) =>
          shellPoint(sector.center + offset * sector.span, ((48 - k) * Math.PI) / 96),
        ),
      },
      0.73,
    ),
  )
  const overlay = zones.map((zone) => {
    const circuits = [true, false].map((irrigation) => {
      const node = group(root, zone.id + (irrigation ? ' drip' : ' drains'))
      const b = new Batch(node)
      const markers = group(node, 'Direction')
      const traces = []
      for (const path of zone.paths) {
        if (path.kind.startsWith('Drip') !== irrigation) continue
        const main = path.kind === 'Drip feed' || path.kind === 'Collector'
        // Lift the tracing above the pavers and planting. Schedules retain actual Z.
        const p: Pipe = {
          from: path.source,
          to: path.target,
          kind: irrigation ? 'supply' : 'rain',
          points: path.points.map(([x, y]): XYZ => [x, y, plates[zone.i].z + 0.73]),
        }
        if (path.kind !== 'Outlet') drawPipe(b, p, main ? 0.108 : 0.063)
        if (main) traces.push(tracer(markers, p, 0.32))
        if (!main) {
          const v = p.points.at(irrigation ? -1 : 0)!
          b.post(irrigation ? teal : blue, v[0], v[1], v[2] - 0.09, 0.175, 0.2)
          b.post(porcelain, v[0], v[1], v[2] + 0.11, 0.095, 0.018)
        }
      }
      b.finish()
      return { node, markers, traces, irrigation }
    })
    return { zone, circuits }
  })
  const plumbing = links.map((p) => {
    const node = group(root, p.from + ' → ' + p.to)
    const b = new Batch(node)
    const r = p.kind === 'supply' ? 0.105 : p.kind === 'rain' ? 0.14 : 0.124
    drawPipe(b, p, r)
    if (p.zone) {
      const rain = p.kind === 'rain'
      const [x, y, z] = p.points.at(rain ? 1 : -2)!
      for (let h = 0.25; h < z; h += 2.5) b.post(steel, x, y, h, r * 1.35, 0.092)
      const [u, v, w] = p.points.at(rain ? 0 : -1)!
      b.post(colours[p.kind], u, v, w, 0.184, plates[p.zone].z + 0.25 - w)
    }
    b.finish()
    const markers = group(node, 'Flow')
    return { node, p, markers, trace: tracer(markers, p, p.zone || p.dome ? 0.39 : 0.19) }
  })
  let traces: ((t: number) => void)[] = []
  let time = 0
  function tick(dt: number) {
    time += dt
    for (const advance of traces) advance(time)
  }
  // Reuse the cutaway with instantaneous levels and only active transfers.
  function storage(w: import('@aesircodeworks/eco-campus/systems/climate').Frame['water']) {
    tree.visible = atrium.visible = plinth.visible = dome.visible = shellArrows.visible = false
    for (const { frame } of floors) frame.visible = false
    equipment.visible = true
    updateLevel({ stored: w.vault, final: w.tank, retained: w.gallery })
    traces = []
    for (const { node, p, markers, trace } of plumbing) {
      const rates: Partial<Record<Pipe['kind'], number>> = {
        spill: w.overflow,
        bypass: w.buffered,
        return: w.returned,
        drain: w.drained,
      }
      node.visible = p.kind in rates
      markers.visible = (rates[p.kind] ?? 0) > 0
      if (markers.visible) traces.push(trace)
    }
    tick(0)
  }
  // Replay measured or synthetic time steps on the same collectors and cutaway.
  function storm(
    w: import('@aesircodeworks/eco-campus/systems/stormwater').StormFrame['water'],
    closed: boolean,
    plant: boolean,
    elapsed: number,
  ) {
    time = elapsed
    traces = []
    tree.visible = atrium.visible = plinth.visible = !plant
    dome.visible = !plant && closed
    shellArrows.visible = dome.visible && w.runoff > 0
    if (shellArrows.visible) traces.push(...shellFlow)
    equipment.visible = true
    updateLevel({ stored: w.vault, final: w.tank, retained: w.gallery })
    for (const { frame } of floors) frame.visible = !plant
    for (const { node, p, markers, trace } of plumbing) {
      node.visible = plant
        ? p.zone === undefined && !p.dome
        : p.dome === undefined || p.dome === closed
      const rates = {
        rain: p.from === 'Screen' ? w.harvest : w.runoff,
        supply: w.reuse,
        flush: w.diverted,
        spill: w.overflow,
        bypass: w.buffered,
        return: w.returned,
        drain: w.drained,
      }
      markers.visible = node.visible && rates[p.kind] > 0
      if (markers.visible) traces.push(trace)
    }
    for (const { circuits } of overlay)
      for (const c of circuits) {
        c.node.visible = !plant && !closed && !c.irrigation
        c.markers.visible = c.node.visible && w.runoff > 0
        if (c.markers.visible) traces.push(...c.traces)
      }
    tick(0)
  }
  function update(view: WaterView, i: number, s: Scenario, b: Budget, play: boolean, cycles = 0) {
    traces = []
    const all = view === 'system',
      shell = s.covered && view === 'catch'
    const deck = view === 'drip' || (view === 'catch' && !s.covered)
    tree.visible = atrium.visible = all || shell
    plinth.visible = all || shell
    dome.visible = shell
    shellArrows.visible = shell && b.runoff > 0 && play
    if (shellArrows.visible) traces.push(...shellFlow)
    equipment.visible = !deck
    const later = recover(b, cycles)
    updateLevel(later)
    floors.forEach(({ frame, planting, structure }, k) => {
      frame.visible = all || shell || (deck && i === k)
      planting.visible = structure.visible = !deck
    })
    for (const { node, p, markers, trace } of plumbing) {
      node.visible =
        !deck &&
        (p.dome === undefined || (p.dome ? shell : !s.covered)) &&
        (all ||
          shell ||
          (view === 'tank' && !p.zone && !p.dome) ||
          (view === 'garden' &&
            (p.kind === 'bypass' ||
              p.kind === 'return' ||
              p.kind === 'drain' ||
              p.kind === 'spill')))
      markers.visible =
        play &&
        node.visible &&
        (cycles
          ? (p.kind === 'return' && later.returned > 0) || (p.kind === 'drain' && later.drained > 0)
          : flowing(p, s, b))
      if (markers.visible) traces.push(trace)
    }
    overlay.forEach(({ zone, circuits }, j) => {
      for (const c of circuits) {
        c.node.visible = deck && zone.i === i && c.irrigation === (view === 'drip')
        c.markers.visible =
          play && c.node.visible && (c.irrigation ? b.delivered[j] > 0 : b.runoff > 0)
        if (c.markers.visible) traces.push(...c.traces)
      }
    })
    tick(0)
  }
  return {
    root,
    storage,
    storm,
    update,
    tick,
    get moving() {
      return traces.length > 0
    },
  }
}
