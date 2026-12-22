import * as T from 'three'
import { type Point, type XYZ, polar, plates } from '../../core/site.js'
import type { Layout, Zone } from '../../spatial/collision/layout.js'
import { tagSpace } from '../../three/facility.js'
import { shaftHead, shafts } from './shafts.js'
import { Batch, group, stone, porcelain, steel } from '../../three/primitives.js'

// Offsets and line radii are for drawing legibility, not pipe or duct sizes.
export const systems = {
  water: { name: 'Cold water', color: '#176db4', u: -0.55, r: 0.036 },
  waste: { name: 'Soil & waste', color: '#ac5526', u: -0.405, r: 0.06 },
  vent: { name: 'Drain vent', color: '#8856aa', u: -0.263, r: 0.035 },
  supply: { name: 'Supply air', color: '#008575', u: -0.072, r: 0.083 },
  return: { name: 'Return air', color: '#56658d', u: 0.183, r: 0.08 },
  extract: { name: 'Room extract', color: '#ca405f', u: 0.451, r: 0.093 },
}
export type System = keyof typeof systems
export const keys = Object.keys(systems) as System[]
export type Run = {
  i: number
  shaft: string
  key: System
  from: string
  to: string
  pts: XYZ[]
  riser: boolean
}
export function serviceRuns({ zones }: Layout) {
  const runs: Run[] = []
  function local(z: Zone, u: number, v: number): Point {
    const c = Math.cos(z.angle),
      s = Math.sin(z.angle)
    return [z.x + u * s + v * c, z.y - u * c + v * s]
  }
  function arc(r: number, start: number, end: number, z: number) {
    const n = Math.ceil(Math.abs(end - start) * 10)
    return Array.from({ length: n + 1 }, (_, j): XYZ => [
      ...polar(0, 0, r, start + ((end - start) * j) / n),
      z,
    ])
  }
  for (const [side, s] of shafts.entries()) {
    const sign = side ? -1 : 1
    const at = (key: System, z: number): XYZ => [...s.at(systems[key].u, 0), z]
    const angle = side ? s.angle - 2 * Math.PI : s.angle
    for (let i = 0; i <= 4; i++) {
      function add(key: System, from: string, to: string, pts: XYZ[], riser = false) {
        runs.push({ i, shaft: s.id, key, from, to, pts, riser })
      }
      for (const k of keys) {
        const wet = k === 'water' || k === 'waste'
        if (i === 4 && wet) continue
        const bottom = i ? 0 : k === 'waste' ? -1.1 : k === 'water' ? -0.7 : 0
        const top = i === 4 ? 1.35 : i === 3 && wet ? (k === 'water' ? 1.15 : 0.24) : 5
        const rising = ['water', 'vent', 'return', 'extract'].includes(k)
        const ends: [XYZ, XYZ] = [at(k, bottom), at(k, top)]
        const labels = [
          bottom < 0 ? 'Below grade' : plates[i].id,
          top === 5 ? plates[i + 1].id : i === 4 ? 'Closed interface' : 'Top branch',
        ]
        if (!rising) {
          ends.reverse()
          labels.reverse()
        }
        add(k, labels[0], labels[1], ends, true)
      }
      if (i === 4) continue
      const rooms = zones.filter((z) => z.floor === i)
      const wc = rooms.find((z) => z.title === s.name + ' restroom')!
      const point = (u: number, v: number, h: number): XYZ => [...local(wc, u, v), h]
      for (const [name, u, v, h] of [
        ['WC', -0.65, 1.29, 0.77],
        ['Basin', 0.61, 1.14, 0.61],
      ] as const) {
        add('water', s.id, name, [
          at('water', 1.15),
          point(s.offset + systems.water.u, 1.46, 1.15),
          point(u, 1.46, 1.15),
          point(u, 1.46, h),
          point(u, v, h),
        ])
        add('waste', name, s.id, [
          point(u, v, name === 'WC' ? 0.31 : 0.47),
          point(u, 1.47, 0.28),
          point(s.offset + systems.waste.u, 1.47, 0.255),
          at('waste', 0.24),
        ])
      }
      add('vent', 'Basin branch', s.id, [
        point(0.61, 1.47, 0.28),
        point(0.61, 1.47, 2.4),
        point(s.offset + systems.vent.u, 1.47, 2.4),
        at('vent', 2.4),
      ])
      add('vent', 'Soil head', 'Dry vent', [at('waste', 0.24), at('vent', 0.45)])
      add('extract', wc.title, s.id, [
        point(-0.68, 0.42, 3.1),
        point(-0.68, 0.42, 3.47),
        point(s.offset + systems.extract.u, 0.42, 3.47),
        at('extract', 3.47),
      ])
      // Split the air distribution around the atrium. No branch crosses the stair or tree opening.
      const end = sign * 0.075
      add('supply', s.id, 'Supply trunk', [at('supply', 3.79), ...arc(12.67, angle, end, 3.79)])
      add('return', 'Return trunk', s.id, [...arc(11.28, end, angle, 4.06), at('return', 4.06)])
      for (const z of rooms) {
        const [x, y] = z.serviceAnchor ?? [z.x, z.y]
        const a = Math.atan2(y, x)
        if (
          z.support === 'Restroom' ||
          Math.sign(a) !== sign ||
          Math.abs(a) > 2.67 ||
          Math.hypot(x, y) > 18.5
        )
          continue
        function tap(r: number, h: number): XYZ {
          const pts = arc(r, angle, end, h)
          const f = Math.max(0, Math.min(1, (a - angle) / (end - angle))) * (pts.length - 1)
          const j = Math.min(pts.length - 2, Math.floor(f))
          return pts[j].map((x, k) => x + (pts[j + 1][k] - x) * (f - j)) as XYZ
        }
        if (z.support === 'Service') {
          add('extract', z.title, s.id, [
            [...local(z, -0.54, 0.64), 3.11],
            [...local(z, -0.54, 0.64), 3.49],
            ...arc(13.52, a, angle, 3.49),
            at('extract', 3.49),
          ])
          if (i === 1) {
            const tap = local(z, -0.57, 1.12)
            add('water', s.id, 'Mop sink', [
              at('water', 1.15),
              at('water', 3.62),
              ...arc(14.11, angle, a, 3.62),
              [...tap, 3.62],
              [...tap, 0.53],
            ])
            // Sloping connection below the L01 plate, above the L00 rooms.
            const leg = arc(13.94, a, angle, -0.84)
            leg.forEach((p, j) => (p[2] -= (0.26 * j) / (leg.length - 1)))
            add('waste', 'Mop sink', s.id, [
              [...tap, 0.38],
              [...tap, -0.81],
              ...leg,
              at('waste', -1.14),
            ])
            add('vent', 'Mop sink', s.id, [
              [...tap, 0.38],
              [...local(z, -0.57, 1.46), 0.55],
              [...local(z, -0.57, 1.46), 3.38],
              ...arc(14.32, a, angle, 3.38),
              at('vent', 3.38),
            ])
          }
          continue
        }
        if (z.support === 'Storage') {
          const inlet = local(z, 0, 0.52),
            outlet = local(z, 0, -0.79)
          add('supply', 'Supply trunk', z.title, [
            tap(12.67, 3.79),
            [...inlet, 3.79],
            [...inlet, 3.1],
          ])
          add('return', z.title, 'Return trunk', [
            [...outlet, 3.1],
            [...outlet, 4.06],
            tap(11.28, 4.06),
          ])
          continue
        }
        const dest = Math.min(Math.hypot(x, y), 14.15)
        const inlet = polar(0, 0, dest + 0.14, a + 0.032),
          outlet = polar(0, 0, dest - 0.43, a - 0.045)
        add('supply', 'Supply trunk', z.title, [
          tap(12.67, 3.79),
          [...inlet, 3.79],
          [...inlet, 3.46],
        ])
        add('return', z.title, 'Return trunk', [
          [...outlet, 3.46],
          [...outlet, 4.06],
          tap(11.28, 4.06),
        ])
      }
      // Include the bay on the east axis once.
      if (!side) {
        const east = i === 1 ? { title: 'East gallery' } : rooms.find((z) => z.angle === 0)!
        const r = i === 0 ? 16 : 13.29
        add('supply', 'Supply trunk', east.title, [
          [...polar(0, 0, 12.67, end), 3.79],
          [r, 0.54, 3.79],
          [r, 0.54, 3.46],
        ])
        add('return', east.title, 'Return trunk', [
          [r, -0.54, 3.46],
          [r, -0.54, 4.06],
          [...polar(0, 0, 11.28, end), 4.06],
        ])
        if (i >= 2) {
          const west = rooms.find((z) => z.angle === Math.PI)!
          // West bays are fed around the far side of the lift, outside its footprint.
          add('supply', s.id, west.title, [
            at('supply', 3.79),
            ...arc(14.19, angle, Math.PI - 0.061, 3.79),
            [-14.22, 0.86, 3.46],
          ])
          add('return', west.title, s.id, [
            [-14.22, -0.86, 3.46],
            ...arc(14.46, Math.PI + 0.06, angle, 4.06),
            at('return', 4.06),
          ])
        }
        if (!i) {
          add('water', 'East site connection', 'Café sink', [
            [22, 0, -0.68],
            // P03.3 keeps both endpoints and takes the two centerlines around
            // opposite sides of pad L00-F14 and the east ground tie.
            [22, 1.22, -0.68],
            [19.78, 1.22, -0.68],
            [19.78, 0.34, -0.68],
            [19.78, 0.34, 0.68],
            [19.78, 0, 0.9],
          ])
          add('waste', 'Café sink', 'East pretreatment allowance', [
            [19.78, 0, 0.78],
            [19.78, -0.34, 0.57],
            [19.78, -0.34, -0.85],
            [19.78, -1.22, -0.88],
            [22, -1.22, -0.96],
            [22, 0, -1.0],
          ])
          add('vent', 'Café sink', s.id, [
            [19.78, 0, 0.78],
            [20.31, 0, 1.22],
            [20.31, 0, 3.35],
            ...arc(14.37, 0, angle, 3.35),
            at('vent', 3.35),
          ])
        }
      }
    }
  }
  return runs
}

export type Filter = 'off' | 'all' | 'plumbing' | 'air' | System
export function buildServices(levels: T.Group[], layout: Layout) {
  const runs = serviceRuns(layout)
  const decks = levels.map((level) => {
    const slab = level.children[0] as T.Mesh
    const deck = new T.Mesh(
      slab.geometry,
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    )
    deck.position.copy(slab.position)
    level.add(deck)
    const edges = new T.LineSegments(
      new T.EdgesGeometry(slab.geometry, 35),
      new T.LineBasicMaterial({ color: 0x71827b, transparent: true, opacity: 0.34 }),
    )
    deck.add(edges)
    const base = level.children.filter((c) => c !== deck)
    return { base, deck }
  })
  const systemsAt = levels.map((level, i) => {
    const casing = group(level, 'Service enclosures')
    const cell = group(level, 'Shaft outlines')
    const exposed = new Batch(cell)
    for (const s of shafts) {
      const enclosure = group(casing, s.name + ' Service Shaft')
      tagSpace(enclosure, s.spaceCode)
      const frame = new Batch(enclosure)
      const h = i === 4 ? shaftHead.height : 4.57
      for (const sign of [-1, 1]) {
        frame.box(porcelain, ...s.at(sign * 0.65, 0), h / 2, 0.06, s.depth, h, s.turn)
        frame.box(stone, ...s.at(0, sign * 0.18), h / 2, s.cutW, 0.06, h, s.turn)
        for (const t of [-1, 1]) exposed.post(steel, ...s.at(0.65 * sign, t * 0.18), 0, 0.012, h)
        exposed.box(stone, ...s.at(0, 0.18 * sign), 0.04, 1.36, 0.06, 0.08, s.turn)
        exposed.box(stone, ...s.at(sign * 0.65, 0), 0.04, 0.06, 0.42, 0.08, s.turn)
      }
      frame.box(steel, ...s.at(-0.198, 0), h / 2, 0.03, 0.3, h, s.turn)
      if (i === 4) {
        frame.box(
          porcelain,
          s.x,
          s.y,
          h + shaftHead.thickness / 2,
          shaftHead.width,
          shaftHead.depth,
          shaftHead.thickness,
          s.turn,
        )
        for (const t of [-0.32, 0.32])
          frame.box(porcelain, ...s.at(t, -0.225), 0.79, 0.596, 0.034, 1.2, s.turn)
      } else {
        // Inspection cover on the room side of the back wall.
        frame.box(steel, ...s.at(0, -0.357), 2.72, 1.2, 0.025, 0.56, s.turn)
        frame.box(porcelain, ...s.at(0, -0.377), 2.72, 1.15, 0.025, 0.51, s.turn)
        frame.box(steel, ...s.at(0.486, -0.393), 2.72, 0.035, 0.013, 0.12, s.turn)
        for (let j = -3; j <= 3; j++)
          frame.box(
            steel,
            ...s.at(-0.68 - s.offset, -1.36 + j * 0.031),
            3.13,
            0.31,
            0.018,
            0.022,
            s.turn,
          )
      }
      frame.finish()
    }
    exposed.finish()
    const networks = keys.map((key) => {
      const info = systems[key],
        r = info.r
      const collection = group(level, 'System ' + key)
      const mat = new T.MeshBasicMaterial({
        color: info.color,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
      const b = new Batch(collection)
      const bridge = group(collection, 'Display separation')
      const gap = new Batch(bridge)
      for (const run of runs.filter((t) => t.i === i && t.key === key)) {
        const pts = run.pts
        pts.forEach((p, n) => {
          if (n && Math.hypot(...p.map((v, k) => v - pts[n - 1][k])) > 1e-5)
            b.rod(mat, pts[n - 1], p, r)
          b.ellipsoid(mat, ...p, r, r, r)
        })
        if (run.riser) {
          const upper = pts.find((p) => p[2] === 5)
          if (upper)
            for (let j = 0; j < 16; j++) gap.post(mat, upper[0], upper[1], j * 0.5, r * 0.76, 0.28)
        } else if (
          ['supply', 'return', 'extract'].includes(key) &&
          run.to !== 'Supply trunk' &&
          run.from !== 'Return trunk'
        ) {
          const p = key === 'supply' ? pts.at(-1)! : pts[0]
          b.box(mat, ...p, 0.34, 0.34, 0.08)
        } else if (key === 'water' || key === 'waste') {
          const p = key === 'water' ? pts.at(-1)! : pts[0]
          b.ellipsoid(mat, ...p, 0.081, 0.081, 0.081)
        }
      }
      b.finish()
      gap.finish()
      bridge.position.z = 5
      collection.traverse((o) => {
        o.renderOrder = 10 + keys.indexOf(key)
        o.castShadow = false
        o.receiveShadow = false
      })
      return { key, collection, bridge }
    })
    return { networks, cell, casing }
  })
  let filter: Filter = 'off'
  const set = (value: Filter) => {
    filter = value
  }
  function sync(split: boolean, amount: number) {
    let changed = false
    const vis = (obj: T.Object3D, next: boolean) => {
      if (obj.visible !== next) {
        obj.visible = next
        changed = true
      }
    }
    const active = filter !== 'off'
    const schematic = active && split
    for (const [i, { networks, cell, casing }] of systemsAt.entries()) {
      const { base, deck } = decks[i]
      vis(deck, schematic)
      // Undo only the exploded cutaway. Ordinary layers are then applied by model.sync.
      if (schematic || deck.userData.masked) {
        for (const c of base) vis(c, !schematic)
        deck.userData.masked = schematic
      }
      vis(casing, !active)
      vis(cell, active)
      for (const { key, collection, bridge } of networks) {
        const plumbing = ['water', 'waste', 'vent'].includes(key)
        vis(
          collection,
          filter === 'all' ||
            filter === key ||
            (plumbing ? filter === 'plumbing' : filter === 'air'),
        )
        vis(bridge, schematic && amount > 0)
        bridge.scale.z = Math.max(0.001, amount)
      }
    }
    return changed
  }
  return {
    set,
    sync,
    runs,
    get filter() {
      return filter
    },
  }
}
