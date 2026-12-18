import {
  spaceIdentities,
  subspaceIdentities,
  resolveSpaceIdentity,
  resolveSubspaceIdentity,
} from '../core/spaces.js'
import { levelAtElevation, resolveLevelIdentity } from '../core/levels.js'
import { siteIdentity } from '../core/site-zones.js'
import { zoneAt } from '../expansion/plan.js'
import { requireFacilityIdentity, resolveFacilityIdentity } from '../core/facilities.js'
import { domePlan } from '../architecture/buildings/B07/index.js'
import { site, type XYZ } from '../core/site.js'
import { freezeData, type Frozen } from '../core/register.js'
import { walkNetwork } from '../terrain/network.js'
import {
  allowed,
  aircraft,
  forumRamp,
  forumStair,
  facilities,
  requireFacility,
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
  at: Readonly<XYZ>
  access: Access
  siteIdentifier: string
  zoneIdentifier?: string
  facilityIdentifier?: string
  levelIdentifier?: string
  spaceIdentifier?: string
  subspaceIdentifier?: string
  kind: 'entry' | 'gate' | 'activity' | 'transfer'
}>
const nodes = new Map<string, Stop>()
const levelEntries = new Map<string, string>()
const strips: Surface[] = []
const adjacency = new Map<string, number[]>()
const key = (p: Readonly<XYZ>) => p.map((v) => Math.round(v * 1000)).join('/')
function mark(
  id: string,
  at: Readonly<XYZ>,
  access: Access = 'Public',
  kind: Stop['kind'] = 'activity',
  facilityIdentifier?: string,
) {
  if (nodes.has(id)) throw Error('Duplicate stop ' + id)
  const zoneIdentifier = facilityIdentifier
    ? facilities[facilityIdentifier].zoneIdentifier
    : zoneAt(at[0], at[1])?.identifier
  const level = facilityIdentifier ? levelAtElevation(facilityIdentifier, at[2]) : undefined
  if (facilityIdentifier && !level) throw Error('No Level for stop ' + id)
  if (level && (kind === 'entry' || id === 'bowl')) levelEntries.set(level.identifier, id)
  nodes.set(id, {
    id,
    at,
    access,
    kind,
    siteIdentifier: siteIdentity.identifier,
    zoneIdentifier,
    facilityIdentifier,
    levelIdentifier: level?.identifier,
  })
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
for (const item of Object.values(facilities))
  mark(item.legacyKey, item.entry, item.access, 'entry', item.identifier)
for (const [id, t] of Object.entries(site.thresholds)) {
  const p = requireFacility(t.allocation)
  mark(id, [...t.xyz] as XYZ, p.access, 'gate', p.identifier)
}
mark('G01', [0, -80, 0], 'Public', 'gate', requireFacilityIdentity('D01').identifier)
mark('G02', [0, 60, 0], 'Resident', 'gate', requireFacilityIdentity('D01').identifier)
mark('G02.cart', [1, 60, 0], 'Service', 'gate', requireFacilityIdentity('D01').identifier)
mark('spur', [-23, -131, 0.82])
mark('dispatch', [28, -178, 1.52], 'Service', 'transfer')
mark('cargo', aircraft.cargo.door, 'Service', 'transfer', requireFacilityIdentity('A2').identifier)
mark('receiving', [167, 95, 0.4], 'Service')
mark('home-lane', [-1.5, 22, 0], 'Resident')
mark('cart-lane', [1, 22, 0], 'Service')
mark('bowl', [0, -44, -1.5], 'Public', 'activity', requireFacilityIdentity('B06').identifier)
mark('west-exit', [-12, -44, 0], 'Public', 'activity', requireFacilityIdentity('B06').identifier)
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
path('reception', [[0, -186, 1.52], [0, -176, 1.52], requireFacility('A1').entry], 3, 'Hosted')
path(
  'cargo-bay',
  [aircraft.cargo.door, [24, -186, 1.52], [24, -178, 1.52], [28, -178, 1.52]],
  3,
  'Service',
)
path('lab', [requireFacility('B1').entry, [-117, -131, 0.82], [-138, -131, 0.82]], 2, 'Hosted')
path('wash', [requireFacility('F3').entry, [63, 132, 0.4]], 2, 'Service')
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
path('plant', [requireFacility('E2').entry, [195, 145, 0.4], [184, 145, 0.4]], 2, 'Service')
path('filter', [requireFacility('W1').entry, [161, -8, 1.52], [161, -20, 1.52]], 2, 'Service')
for (const p of Object.values(facilities)) {
  if (['B01', 'B06', 'D01', 'A2', 'W2'].includes(p.legacyKey)) continue
  const id = p.legacyKey + '.inside'
  mark(id, p.center, p.access, 'activity', p.identifier)
  const [x, , z] = p.center
  if (p.legacyKey === 'B07') path(id, [p.entry, p.center], domePlan.aisle, p.access)
  else if (p.legacyKey === 'F1' || p.legacyKey === 'F2')
    path(id, [p.entry, [p.entry[0], 136.35, z], [x, 136.35, z], p.center], 1.8, p.access)
  else path(id, [p.entry, [x, p.entry[1], z], p.center], 1.8, p.access)
}
mark('B03.sample', [45, 0.2, 0], 'Service', 'activity', requireFacilityIdentity('B03').identifier)
path('sample', [requireFacility('B03').center, [45, 0.2, 0]], 1.6, 'Service')
// A Space may be independently addressable without a walkable graph endpoint.
// Keep both references when a Space and its Subspace share a stop.
for (const space of Object.values(spaceIdentities)) {
  if (!space.stopKey) continue
  const stop = nodes.get(space.stopKey)
  if (!stop || stop.levelIdentifier !== space.levelIdentifier || stop.spaceIdentifier)
    throw Error('Invalid Space stop ' + space.stopKey)
  nodes.set(stop.id, { ...stop, spaceIdentifier: space.identifier })
}
for (const part of Object.values(subspaceIdentities)) {
  if (!part.stopKey) continue
  const stop = nodes.get(part.stopKey)
  if (!stop || stop.spaceIdentifier !== part.spaceIdentifier || stop.subspaceIdentifier)
    throw Error('Invalid Subspace stop ' + part.stopKey)
  nodes.set(stop.id, { ...stop, subspaceIdentifier: part.identifier })
}
for (const stop of nodes.values()) freezeData(stop)

// Translate spatial references only when the graph has an explicit endpoint.
function graphKey(key: string) {
  if (typeof key !== 'string' || nodes.has(key)) return key
  // Only existing graph endpoints can stand for a Level. Upper storeys use interior routing.
  const interior = resolveSpaceIdentity(key) ?? resolveSubspaceIdentity(key)
  if (interior) return interior.stopKey ?? key
  const level = resolveLevelIdentity(key)
  if (level) return levelEntries.get(level.identifier) ?? key
  const split = key.indexOf('.')
  const base = split < 0 ? key : key.slice(0, split)
  const facility = resolveFacilityIdentity(base)
  return facility ? facility.legacyKey + key.slice(base.length) : key
}

export function resolveStop(key: string) {
  return nodes.get(graphKey(key))
}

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
  const a = resolveStop(from),
    b = resolveStop(to)
  if (
    !a ||
    !b ||
    !allowed(role, a.access) ||
    !allowed(role, b.access) ||
    !(diameter > 0 && Number.isFinite(diameter))
  )
    return null
  const forbidden = new Set(blocked.map(graphKey))
  const walls = new Set(
    [...forbidden].flatMap((id) => (nodes.has(id) ? [key(nodes.get(id)!.at)] : [])),
  )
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
