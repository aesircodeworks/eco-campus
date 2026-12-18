import { site, type XYZ } from '../core/site.js'
import { freezeData, type Frozen } from '../core/register.js'
import { walkNetwork } from '../terrain/network.js'
import {
  allowed,
  aircraft,
  forumRamp,
  forumStair,
  places,
  type Role,
  type Access,
} from './places.js'
export type Surface = Frozen<{
  id: string
  access: Access
  a: XYZ
  b: XYZ
  width: number
  length: number
  vertices: XYZ[]
  stairs: boolean
}>
export type Stop = Frozen<{
  id: string
  at: XYZ
  access: Access
  kind: 'entry' | 'gate' | 'activity' | 'transfer'
}>
const nodes = new Map<string, Stop>()
const strips: Surface[] = []
const adjacency = new Map<string, number[]>()
const key = (p: Readonly<XYZ>) => p.map((v) => Math.round(v * 1000)).join('/')
function mark(
  id: string,
  at: Readonly<XYZ>,
  access: Access = 'Public',
  kind: Stop['kind'] = 'activity',
) {
  if (nodes.has(id)) throw Error('Duplicate stop ' + id)
  nodes.set(id, freezeData({ id, at, access, kind }))
}
function path(
  id: string,
  points: readonly Readonly<XYZ>[],
  width: number,
  access: Access = 'Public',
  stairs = false,
) {
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1],
      b = points[j],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.hypot(dx, dy)
    if (d < 0.00001) continue
    const corner = ([x, y, z]: Readonly<XYZ>, s: number): XYZ => [
      x - (s * dy * width) / (2 * d),
      y + (s * dx * width) / (2 * d),
      z,
    ]
    const ix =
      strips.push({
        id,
        a,
        b,
        width,
        access,
        stairs,
        length: Math.hypot(d, b[2] - a[2]),
        vertices: [corner(a, 1), corner(a, -1), corner(b, -1), corner(b, 1)],
      }) - 1
    for (const p of [a, b]) {
      const k = key(p)
      if (!adjacency.has(k)) adjacency.set(k, [])
      adjacency.get(k)!.push(ix)
    }
  }
}
for (const item of Object.values(places)) mark(item.id, item.entry, item.access, 'entry')
for (const [id, t] of Object.entries(site.thresholds))
  mark(id, [...t.xyz] as XYZ, places[t.allocation].access, 'gate')
mark('G01', [0, -80, 0], 'Public', 'gate')
mark('G02', [0, 60, 0], 'Resident', 'gate')
mark('G02.cart', [1, 60, 0], 'Service', 'gate')
mark('spur', [-23, -131, 0.82])
mark('dispatch', [28, -178, 1.52], 'Service', 'transfer')
mark('cargo', aircraft.cargo.door, 'Service', 'transfer')
mark('receiving', [167, 95, 0.4], 'Service')
mark('home-lane', [-1.5, 22, 0], 'Resident')
mark('cart-lane', [1, 22, 0], 'Service')
mark('bowl', [0, -44, -1.5])
mark('west-exit', [-12, -44, 0])
for (const n of walkNetwork)
  if (n.id !== 'visitor') path(n.id, [n.a, n.b], n.width, n.access as Access)
for (const [id, p] of Object.entries(site.paths)) {
  if (id === 'P13') continue // Never overlay the two dedicated lanes with the old shared centreline.
  const pts: XYZ[] = p.points.map(([x, y]) => [x, y, 0])
  if (id === 'P01') pts.splice(1, 0, [0, -80, 0])
  if (id === 'P05') pts.splice(37, 0, [24, 18, 0])
  path(id, pts, p.width, id === 'P09' || id === 'P12' ? 'Hosted' : 'Public')
}
path(
  'G02',
  [
    [-1.5, 60, 0],
    [0, 60, 0],
  ],
  1.8,
  'Resident',
)
path(
  'E08',
  [
    [-1.5, 22, 0],
    [0, 22, 0],
  ],
  1.8,
  'Resident',
)
path(
  'E08',
  [
    [1, 22, 0],
    [0, 22, 0],
  ],
  2.8,
  'Service',
)

// Connect an existing lane at its end without creating a crossover on the separated 60 m run.
path(
  'north-link',
  [
    [-1.5, 22, 0],
    [-3, 24, 0],
    [-3, 29, 0],
    [0, 30, 0],
  ],
  1.8,
  'Resident',
)
path('forum-ramp', forumRamp, 1.8)
path(
  'forum-west',
  [
    [-18, -44, 0],
    [-12, -44, 0],
  ],
  1.8,
)
path('forum-steps', [...forumStair, [0, -44, -1.5]], 1.8, 'Public', true)
path('reception', [[0, -186, 1.52], [0, -176, 1.52], places.A1.entry], 3, 'Hosted')
path(
  'cargo-bay',
  [aircraft.cargo.door, [24, -186, 1.52], [24, -178, 1.52], [28, -178, 1.52]],
  3,
  'Service',
)
path('lab', [places.B1.entry, [-117, -131, 0.82], [-138, -131, 0.82]], 2, 'Hosted')
path('wash', [places.F3.entry, [63, 132, 0.4]], 2, 'Service')
path(
  'sort',
  [
    [56, 132, 0.4],
    [63, 132, 0.4],
    [70, 132, 0.4],
  ],
  2,
  'Service',
)
path('plant', [places.E2.entry, [195, 145, 0.4], [184, 145, 0.4]], 2, 'Service')
path('filter', [places.W1.entry, [161, -8, 1.52], [161, -20, 1.52]], 2, 'Service')
for (const p of Object.values(places)) {
  if (['B01', 'B06', 'D01', 'A2', 'W2'].includes(p.id)) continue
  const id = p.id + '.inside'
  mark(id, p.center, p.access)
  const [x, , z] = p.center
  if (p.id === 'F1' || p.id === 'F2')
    path(id, [p.entry, [p.entry[0], 136.35, z], [x, 136.35, z], p.center], 1.8, p.access)
  else path(id, [p.entry, [x, p.entry[1], z], p.center], 1.8, p.access)
}
mark('B03.sample', [45, 0.2, 0], 'Service')
path('sample', [places.B03.center, [45, 0.2, 0]], 1.6, 'Service')
// Freezing a Map still permits set/delete/clear. Never hand out the backing map,
// including through the third argument of a forEach callback.
export const stops: ReadonlyMap<string, Stop> = Object.freeze<ReadonlyMap<string, Stop>>({
  size: nodes.size,
  get: (id) => nodes.get(id),
  has: (id) => nodes.has(id),
  keys: () => nodes.keys(),
  values: () => nodes.values(),
  entries: () => nodes.entries(),
  [Symbol.iterator]: () => nodes.entries(),
  forEach(callback, thisArg) {
    nodes.forEach((stop, id) => callback.call(thisArg, stop, id, stops))
  },
})
export const surfaces: readonly Surface[] = freezeData(strips)
export type RouteOptions = {
  role?: Role
  diameter?: number
  stepFree?: boolean
  blocked?: readonly string[]
}
export function route(
  from: string,
  to: string,
  { role = 'visitor', diameter = 0.64, stepFree = false, blocked = [] }: RouteOptions = {},
) {
  const a = nodes.get(from),
    b = nodes.get(to)
  if (
    !a ||
    !b ||
    !allowed(role, a.access) ||
    !allowed(role, b.access) ||
    !(diameter > 0 && Number.isFinite(diameter))
  )
    return null
  const forbidden = new Set(blocked)
  const walls = new Set(blocked.flatMap((id) => (nodes.has(id) ? [key(nodes.get(id)!.at)] : [])))
  if (forbidden.has('G02')) {
    walls.add(key([-1.5, 60, 0]))
    walls.add(key([1, 60, 0]))
  }
  const start = key(a.at),
    end = key(b.at)
  if (walls.has(start) || walls.has(end)) return null
  const pending = new Set([start]),
    dist = new Map([[start, 0]]),
    via = new Map<string, { prev: string; point: Readonly<XYZ>; strip: number }>()
  while (pending.size) {
    let cur = ''
    for (const k of pending) if (!cur || dist.get(k)! < dist.get(cur)!) cur = k
    if (cur === end) break
    pending.delete(cur)
    for (const n of adjacency.get(cur) ?? []) {
      const s = strips[n]
      if (
        forbidden.has(s.id) ||
        !allowed(role, s.access) ||
        (s.stairs && stepFree) ||
        diameter + 0.24 > s.width + 1e-6
      )
        continue
      const point = key(s.a) === cur ? s.b : s.a,
        k = key(point),
        length = dist.get(cur)! + s.length
      if (walls.has(k) || length >= (dist.get(k) ?? Infinity)) continue
      dist.set(k, length)
      pending.add(k)
      via.set(k, { prev: cur, point, strip: n })
    }
  }
  if (!dist.has(end)) return null
  const points: XYZ[] = [],
    indices: number[] = []
  let k = end
  while (k !== start) {
    const v = via.get(k)!
    points.push([...v.point])
    indices.push(v.strip)
    k = v.prev
  }
  points.push([...a.at])
  indices.reverse()
  return {
    from,
    to,
    points: points.reverse(),
    indices,
    length: dist.get(end)!,
    width: indices.length ? Math.min(...indices.map((i) => strips[i].width)) : null,
    paths: [...new Set(indices.map((i) => strips[i].id))],
  }
}
