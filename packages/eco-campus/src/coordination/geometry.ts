export * from './occupancy.js'
import type { Occupancy } from './occupancy.js'
import * as T from 'three'
import type { Campus } from '../index.js'
import { plates, polar, site, type XYZ, type Point } from '../core/site.js'
import { projection, reserveRadius, type Member } from '../architecture/structure/members.js'
import { shafts } from '../systems/plumbing/shafts.js'
import { links } from '../systems/irrigation/water.js'
import { quarantine, transferPath } from '../systems/stormwater/index.js'
import { beds, bedStats } from '../landscape/gardens/beds.js'
import { lift } from '../spatial/collision/layout.js'
import { frameParts } from './structure.js'
export { frameParts } from './structure.js'
import { access } from './access.js'
export type { Reserve } from './access.js'
import { surface, contact, segmentDistance, inReserve } from './distance.js'

// Outside diameter and radial insulation in metres. Separate drawing sizes
// from these provisional reservations. Fittings get a further 25 mm.
export const sizes = {
  water: [0.05, 0.02],
  waste: [0.11, 0.01],
  vent: [0.075, 0.01],
  supply: [0.19, 0.025],
  return: [0.19, 0.025],
  extract: [0.16, 0.025],
  rainwater: [0.15, 0.01],
  irrigation: [0.05, 0.015],
  transfer: [0.08, 0.015],
} as const
export type Utility = keyof typeof sizes
export type Route = {
  id: string
  system: Utility
  source: string
  end: string
  floor: number
  pts: XYZ[]
  riser: boolean
  radius: number
  shaft: string
}
export const toXYZ = (p: T.Vector3): XYZ => [p.x, p.y, p.z]
const vec = (p: XYZ) => new T.Vector3(...p)
const code = (n: number) => String(n + 1).padStart(3, '0')
export function routes(c: Campus, refined = true) {
  const radius = (s: Utility) => sizes[s][0] / 2 + sizes[s][1]
  const result: Route[] = c.services.runs.map((r, i) => ({
    id: 'M' + code(i),
    system: r.key,
    source: r.from,
    end: r.to,
    shaft: r.shaft,
    floor: r.i,
    pts: r.pts.map(([x, y, h]): XYZ => [
      x,
      y,
      plates[r.i].z + (refined && r.key === 'supply' && h === 3.79 ? 3.75 : h),
    ]),
    riser: r.riser,
    radius: radius(r.key),
  }))
  for (const [i, r] of links.entries()) {
    const system = r.kind === 'supply' ? 'irrigation' : 'rainwater'
    result.push({
      id: 'W' + code(i),
      system,
      source: r.from,
      end: r.to,
      shaft: r.dome ? 'D01' : 'B01',
      floor: Math.min(4, Math.max(0, Math.round(Math.max(...r.points.map((p) => p[2])) / 5))),
      pts: r.points.map((p) => [...p]),
      riser: false,
      radius: radius(system),
    })
  }
  result.push({
    id: 'W2',
    system: 'transfer',
    source: 'Vault',
    end: 'W2 trial',
    shaft: 'W2',
    floor: 0,
    pts: transferPath.map((p) => [...p]),
    riser: false,
    radius: radius('transfer'),
  })
  // Start at the existing grate outlet (230 mm below deck) in place of
  // the short 120 mm stub. Fall 9 mm/m across the edge, then drop outside.
  if (refined)
    for (const run of result) {
      const pts = run.pts
      if (run.system === 'rainwater' && run.source.includes('-RW')) {
        const [a, b] = pts
        a[2] = plates[run.floor].z - 0.23
        b[2] = a[2] - Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.009
      }
      // Keep terminal drops clear of both concentric trunks.
      if (run.system === 'return' && run.end === 'Return trunk' && pts.length === 3) {
        const r = Math.hypot(pts[0][0], pts[0][1])
        if (r > 12.3 && r < 13.87)
          for (const p of pts.slice(0, 2)) {
            p[0] *= 12.16 / r
            p[1] *= 12.16 / r
          }
      }
      if (run.system === 'water' && run.end === 'Café sink') {
        pts[pts.length - 1] = [19.78, 0.16, 1.0]
      }
      if (run.system === 'water' && run.end === 'Mop sink') {
        for (const p of pts.slice(1, -1)) {
          const r = Math.hypot(p[0], p[1])
          if (Math.abs(r - 14.11) < 0.01) {
            p[0] *= 14.5 / r
            p[1] *= 14.5 / r
          }
          p[2] = plates[run.floor].z + 2.84
        }
      }
      if (run.source === 'Basin branch') {
        const s = shafts.find((a) => a.id === run.shaft)!
        const [p, q] = pts
        pts.splice(1, 0, [
          p[0] + 0.14 * Math.cos(s.angle),
          p[1] + 0.14 * Math.sin(s.angle),
          p[2] + 0.2,
        ])
        q[0] += 0.14 * Math.cos(s.angle)
        q[1] += 0.14 * Math.sin(s.angle)
      }
      if (
        run.system === 'return' &&
        run.end === 'Return trunk' &&
        pts.length === 3 &&
        run.source.includes('storage')
      ) {
        const a = Math.atan2(pts[0][1], pts[0][0]) + 0.045
        for (const p of pts.slice(0, 2)) {
          ;[p[0], p[1]] = polar(0, 0, 12.05, a)
        }
      }
      if (
        !run.riser &&
        run.shaft === 'S1' &&
        ((run.system === 'return' && run.end === 'S1' && run.pts.length > 4) ||
          (run.system === 'supply' && run.source === 'S1' && run.end !== 'Supply trunk') ||
          (run.system === 'vent' && (run.source === 'Café sink' || run.source === 'Mop sink')) ||
          (run.system === 'waste' && run.source === 'Mop sink') ||
          (run.system === 'water' && run.end === 'Mop sink'))
      ) {
        const first = run.source === 'S1'
        const j = first ? (run.system === 'water' ? 1 : 0) : pts.length - 1
        const [x, y, z] = pts[j]
        const a = shafts[0].angle
        pts.splice(first ? j + 1 : j, 0, [
          x - 0.5 * Math.cos(a),
          y - 0.5 * Math.sin(a),
          z + (run.system === 'waste' ? 0.012 : 0),
        ])
      }
      if (run.system === 'waste' && run.source === 'Mop sink') {
        // Drop through the service sleeve first, then fall below both duct runs.
        for (const p of pts.slice(1)) p[2] -= 1.32
      }
      if (run.system === 'vent' && (run.source === 'Mop sink' || run.source === 'Café sink')) {
        for (const p of pts.slice(2, -1)) {
          const r = Math.hypot(p[0], p[1])
          if (r > 14.2 && r < 14.4 && p !== pts.at(-2)) {
            p[0] *= 14.04 / r
            p[1] *= 14.04 / r
          }
          p[2] = plates[run.floor].z + 3.07
        }
      }
    }
  return result
}
export function spans(route: Route) {
  const points = route.pts.map(vec)
  const parts = points
    .slice(1)
    .map((b, i) => ({ a: points[i], b, r: route.radius, fitting: false }))
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i]
    const incoming = a
        .clone()
        .sub(points[i - 1])
        .normalize(),
      outgoing = points[i + 1].clone().sub(a).normalize()
    if (incoming.dot(outgoing) < 0.97)
      parts.push({ a, b: a, r: route.radius + 0.025, fitting: true })
  }
  return parts
}

// Tapered concept webs start on the outer face of each post collar. Keep
// the upper beam flange intact and avoid widening the curtain wall posts.
/** The caller owns and must dispose each returned geometry. */
export function haunches(members: Member[]) {
  return members.flatMap((m) => {
    const s = m.shape
    if (m.i !== 2 || m.family !== 'tips' || s.kind !== 'rib' || s.end - s.start < 7) return []
    const x = s.start + 0.38
    const shape = new T.Shape([
      new T.Vector2(x, 0),
      new T.Vector2(x + 2.6, 0),
      new T.Vector2(x + 2.6, -0.065),
      new T.Vector2(x, -0.38),
    ])
    const geometry = new T.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false })
      .translate(0, 0, -0.08)
      .rotateX(Math.PI / 2)
      .rotateZ(s.a)
    return [
      {
        id: m.id + '-H',
        member: m.id,
        geometry,
        z: m.base,
        point: [...polar(0, 0, x + 1, s.a), m.base - 0.15] as XYZ,
      },
    ]
  })
}
export function bearings(members: Member[]) {
  return members.flatMap((m) => {
    const s = m.shape
    if (s.kind !== 'post') return []
    const at = s.at,
      r = Math.hypot(...at)
    const below = members.find(
      (b) =>
        b.i === m.i - 1 &&
        (b.shape.kind === 'post'
          ? b.shape.axis === s.axis
          : b.shape.kind === 'pad' && b.name.endsWith('· ' + s.axis)),
    )
    const center =
      below && (below.shape.kind === 'post' || below.shape.kind === 'pad')
        ? below.shape.at
        : undefined
    const offset = center ? Math.hypot(center[0] - at[0], center[1] - at[1]) : null
    const beam = members.find(
      (b) =>
        b.i === m.i - 1 &&
        b.shape.kind === 'rib' &&
        r >= b.shape.start - 0.01 &&
        r <= b.shape.end + 0.01 &&
        Math.hypot(...polar(-at[0], -at[1], r, b.shape.a)) < 0.001,
    )
    return [
      {
        id: m.id,
        floor: m.i,
        axis: s.axis,
        at,
        center,
        offset,
        below: below?.id,
        via: beam?.id,
        kind:
          offset === null
            ? 'No matching axis'
            : offset < 0.001
              ? 'Aligned'
              : m.i === 1
                ? 'Eccentric pad'
                : 'Transfer',
      },
    ]
  })
}
export function context(members: Member[], rootRadius = reserveRadius) {
  const pads = members.flatMap((m) => {
    const s = m.shape
    if (s.kind !== 'pad') return []
    const [x, y] = s.at,
      c = Math.cos(s.angle),
      t = Math.sin(s.angle)
    const nearest = Math.hypot(
      Math.max(0, Math.abs(x * c + y * t) - s.w / 2),
      Math.max(0, Math.abs(y * c - x * t) - s.d / 2),
    )
    return [{ id: m.id, at: s.at, gap: nearest - rootRadius }]
  })
  const overhangs = (
    [
      ['W01', 2],
      ['W02', 1],
    ] as const
  ).map(([id, i]) => {
    const b = site.allocations[id],
      p = plates[i]
    return {
      id,
      i,
      center: [b.x, b.y] as Point,
      radius: b.radius,
      overlap: p.radius + b.radius - Math.hypot(b.x - p.center[0], b.y - p.center[1]),
      soffit: p.z - 0.43 - 0.34 - b.top_z,
    }
  })
  const planting = plates.map((p, i) => {
    const area = beds.filter((b) => b.floor === i).reduce((s, b) => s + bedStats(b).area, 0)
    return { id: p.id, area, volume: area * 0.35, wetMass: area * 0.35 * 1.8 }
  })
  const canopy = site.tree
  const reach = Math.hypot(...site.dome.center_xyz.slice(0, 2)) + canopy.crown_envelope_radius
  const crownGap = site.dome.height * Math.sqrt(1 - (reach / site.dome.radius) ** 2) - canopy.top
  return {
    pads,
    rootRadius,
    overhangs,
    planting,
    crownGap,
    projection: projection(2)!,
    lift,
    quarantine,
  }
}
export type Finding = {
  route: string
  target: string
  type: 'Frame' | 'Opening' | 'Services' | 'Junction' | 'Roots'
  at: XYZ
  gap: number
  fitting: boolean
  floor: number
}
function indexFrame(c: Campus, refined: boolean) {
  const solids = frameParts(c, refined).map((part) => {
    const tree = surface(part.geometry, part.z)
    if (part.owned) part.geometry.dispose()
    return { id: part.id, family: part.family, tree }
  })
  if (refined)
    for (const h of haunches(c.frame.members)) {
      solids.push({ id: h.id, family: 'haunch', tree: surface(h.geometry, h.z) })
      h.geometry.dispose()
    }
  return solids
}
export function coordinate(c: Campus, refined = true) {
  const solids = indexFrame(c, refined)
  const runs = routes(c, refined)
  const spaces = access(c)
  for (const zone of spaces) {
    const origin = vec(zone.at)
    const half = vec(zone.size).multiplyScalar(0.5).addScalar(-0.002)
    const box = new T.Box3(half.clone().negate(), half)
    const basis = new T.Matrix4().makeRotationZ(zone.angle).setPosition(origin)
    const world = box.clone().applyMatrix4(basis)
    const transform = basis.clone().invert()
    for (const m of solids)
      if (m.family !== 'reserve' && inReserve(m.tree, world, box, transform)) zone.hits.push(m.id)
  }
  const results = new Map<string, Finding>()
  function record(
    r: Route,
    target: string,
    type: Finding['type'],
    at: T.Vector3,
    gap: number,
    fitting: boolean,
  ) {
    const key = r.id + '/' + target + '/' + type
    if (gap >= -1e-6 || gap >= (results.get(key)?.gap ?? Infinity)) return
    results.set(key, {
      route: r.id,
      target,
      type,
      at: toXYZ(at),
      gap,
      fitting,
      floor: Math.max(0, Math.min(4, Math.floor((at.z + 0.001) / 5))),
    })
  }
  const pieces = runs.map((r) =>
    spans(r).map((s) => ({
      ...s,
      box: new T.Box3().setFromPoints([s.a, s.b]).expandByScalar(s.r),
    })),
  )
  for (const [j, r] of runs.entries()) {
    const box = new T.Box3()
    for (const p of pieces[j]) box.union(p.box)
    for (const m of solids) {
      if (!m.tree.bounds.intersectsBox(box)) continue
      for (const { a, b, r: radius, fitting } of pieces[j]) {
        const hit = contact(m.tree, a, b, radius)
        if (hit)
          record(
            r,
            m.id,
            m.family === 'slabs' ? 'Opening' : m.family === 'reserve' ? 'Roots' : 'Frame',
            hit.at,
            hit.distance - radius,
            fitting,
          )
      }
    }
    // Compare different networks. Same-network junctions are excluded.
    for (let k = 0; k < j; k++) {
      const other = runs[k]
      if (other.system === r.system) continue
      if (
        (other.source === 'Soil head' && r.system === 'waste') ||
        (r.source === 'Soil head' && other.system === 'waste')
      )
        continue
      // Measure a vent tie from the vent side regardless of run order.
      const swap = other.system === 'vent' && r.system === 'waste'
      const [first, second] = swap ? [other, r] : [r, other]
      const pos = new T.Vector3()
      for (const p of pieces[k]) {
        if (!p.box.intersectsBox(box)) continue
        for (const q of pieces[j]) {
          if (!p.box.intersectsBox(q.box)) continue
          const distance = swap
            ? segmentDistance(p.a, p.b, q.a, q.b, pos)
            : segmentDistance(q.a, q.b, p.a, p.b, pos)
          const tie =
            first.system === 'vent' &&
            second.system === 'waste' &&
            first.floor === second.floor &&
            first.shaft === second.shaft &&
            ((first.source === 'Basin branch' && second.source === 'Basin') ||
              first.source === second.source) &&
            pos.distanceTo(vec(first.pts[0])) < 0.12
          record(
            first,
            second.id,
            tie ? 'Junction' : 'Services',
            pos,
            distance - p.r - q.r,
            p.fitting || q.fitting,
          )
        }
      }
    }
  }
  const slots = shafts.flatMap((s) =>
    plates.map((p, i) => {
      const risers = runs.filter((r) => r.riser && r.floor === i && r.shaft === s.id)
      const gap =
        risers.length === 0
          ? null
          : Math.min(
              ...risers.map((r) => {
                const [x, y] = r.pts[0]
                const u = (x - s.x) * Math.sin(s.angle) - (y - s.y) * Math.cos(s.angle)
                const v = (x - s.x) * Math.cos(s.angle) + (y - s.y) * Math.sin(s.angle)
                return Math.min(s.cutW / 2 - Math.abs(u), s.cutD / 2 - Math.abs(v)) - r.radius
              }),
            )
      return { id: s.id + '-' + p.id, at: [s.x, s.y, p.z] as XYZ, risers: risers.length, gap }
    }),
  )
  return {
    refined,
    spaces,
    solids: solids.length,
    runs,
    slots,
    findings: Array.from(results.values()),
    supports: bearings(c.frame.members),
    ...context(c.frame.members),
  }
}
export type Check = ReturnType<typeof coordinate>
export function csv(rows: (string | number | boolean | null | undefined)[][]) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          const s = typeof v === 'number' ? String(+v.toFixed(5)) : String(v ?? '')
          return /[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s
        })
        .join(','),
    )
    .join('\r\n')
}
export function clashCSV(report: Check) {
  return csv([
    [
      'variant',
      'kind',
      'run',
      'from',
      'to',
      'system',
      'target',
      'X_m',
      'Y_m',
      'Z_m',
      'clearance_mm',
      'fitting',
    ],
    ...report.spaces.map((s) => [
      report.refined ? 'refined' : 'baseline',
      'Access',
      s.id,
      s.name,
      '',
      'reservation',
      s.hits.join(' / ') || 'clear',
      ...s.at,
      null,
      false,
    ]),
    ...report.findings.map((f) => {
      const r = report.runs.find((r) => r.id === f.route)!
      return [
        report.refined ? 'refined' : 'baseline',
        f.type,
        r.id,
        r.source,
        r.end,
        r.system,
        f.target,
        ...f.at,
        f.gap * 1000,
        f.fitting,
      ]
    }),
  ])
}

export function occupancyCSV(runs: Occupancy[]) {
  return csv([
    [
      'floor',
      'layout',
      'probe_m',
      'zone',
      'origin',
      'connected',
      'length_m',
      'reason',
      'seats',
      'overlaps',
      'E01_clear_m',
      'E08_clear_m',
    ],
    ...runs.flatMap((r) =>
      r.zones.flatMap((z) =>
        (r.restricted
          ? [{ name: 'Lift', ok: false, why: 'Roof by stairs only', length: 0 }]
          : z.alternatives
        ).map((a) => [
          plates[r.floor].id,
          r.id,
          r.diameter,
          z.title,
          a.name,
          a.ok,
          a.ok ? a.length : null,
          a.why,
          r.seats.length,
          r.conflicts.length,
          r.gates[0]?.residual,
          r.gates[1]?.residual,
        ]),
      ),
    ),
  ])
}
