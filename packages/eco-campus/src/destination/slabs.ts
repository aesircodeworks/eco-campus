import type { Group } from 'three'
import { difference, intersection } from 'polyclip-ts'
import { polar, site, TAU } from '../core/site.js'
import { tagSpace, tagSubspace, tagLevel } from '../three/facility.js'
import { floorMesh, rectangle, type Outline, type Ring } from '../architecture/outlines.js'
import { finishes, solar } from '../architecture/facility-plans.js'
import {
  cropBeds,
  cropRows,
  domeGate,
  focusBays,
  homes,
  homePartition,
  homeTerraceEdge,
} from '../architecture/footprints.js'
import type { Facility } from './places.js'

type Panel = [code: string, outline: Outline]
const bounds = (l: number, r: number, b: number, t: number) =>
  rectangle((l + r) / 2, (b + t) / 2, r - l, t - b)

// These partitions replace a single slab, retaining its perimeter, top and
// thickness. A panel can have several polygons, e.g. the two reception desks.
function partitions(
  key: string,
  a: number,
  b: number,
): { panels: Panel[]; remainder?: string } | undefined {
  if (key in homes) {
    const [entry, west, east, wash, terrace] = homes[key]
    const { halfWidth: w, washroom: y } = homePartition
    return {
      panels: [
        [entry, bounds(-w, w, homeTerraceEdge, y)],
        [west, bounds(-a, -w, homeTerraceEdge, b)],
        [east, bounds(w, a, homeTerraceEdge, b)],
        [wash, bounds(-w, w, y, b)],
        [terrace, bounds(-a, a, -b, homeTerraceEdge)],
      ],
    }
  }
  switch (key) {
    case 'B02': {
      const { x, y, south, north, halfWidth, halfDepth } = focusBays
      const panels: Panel[] = []
      for (const sign of [-1, 1])
        x.forEach((u, i) =>
          panels.push([
            (sign < 0 ? south : north)[i],
            rectangle(u, sign * y, 2 * halfWidth, 2 * halfDepth),
          ]),
        )
      return { panels, remainder: 'ECO-SPC-000081' }
    }
    case 'B03':
      return { panels: [['ECO-SPC-000083', bounds(-a, a, 2.2, b)]], remainder: 'ECO-SPC-000082' }
    case 'B04':
      return { panels: finishes.B04.map((f) => [f.code, f.paving]), remainder: 'ECO-SPC-000084' }
    case 'B05':
      return { panels: [], remainder: 'ECO-SPC-000086' }
    case 'A1':
      return {
        panels: [
          ['ECO-SPC-000095', bounds(19, a, -b, b)],
          ['ECO-SUB-000061', [-5, 5].flatMap((x) => rectangle(x, 3, 5.3, 1.6))],
          ['ECO-SUB-000062', bounds(-22, -8, -3.5, 3.5)],
          ['ECO-SUB-000063', bounds(-25.25, -14.95, 5.95, 8.05)],
        ],
        remainder: 'ECO-SPC-000094',
      }
    case 'A2':
      return {
        panels: [
          ['ECO-SPC-000096', bounds(-1.5, 1.5, 3, b)],
          ['ECO-SPC-000097', bounds(22.5, 25.5, 3, b)],
        ],
      }
    case 'B2':
      return { panels: [], remainder: 'ECO-SPC-000099' }
    case 'F1':
    case 'F2': {
      const { x, halfWidth, halfDepth, aisle } = cropRows
      const panels: Panel[] = x.map((u, i) => [
        cropBeds[key][i],
        rectangle(u, 0, 2 * halfWidth, 2 * halfDepth),
      ])
      panels.push([
        key === 'F1' ? 'ECO-SUB-000071' : 'ECO-SUB-000076',
        bounds(-aisle, aisle, -b, b),
      ])
      return { panels, remainder: key === 'F1' ? 'ECO-SPC-000191' : 'ECO-SPC-000192' }
    }
    case 'E1':
      return {
        panels: [['ECO-SUB-000083', rectangle(0, 0, 2 * solar.x - solar.width, 2 * b)]],
        remainder: 'ECO-SPC-000198',
      }
  }
}

export function slab(root: Group, p: Facility, tint: number) {
  const a = p.size[0] / 2,
    b = p.size[1] / 2
  const plan = partitions(p.legacyKey, a, b)
  if (!plan) return false
  // Match the original 32-segment cylinder exactly in plan.
  const circle = p.zone === 'C'
  const base: Outline = circle
    ? [[Array.from({ length: 32 }, (_, i) => polar(0, 0, a, (i * TAU) / 32))]]
    : rectangle(0, 0, 2 * a, 2 * b)
  function panel(code: string | undefined, outline: Outline) {
    if (!outline.length) throw Error('Empty floor panel ' + code)
    const m = floorMesh(root, outline, tint, circle ? 0.27 : 0.18)
    m.castShadow = true
    if (!code) tagLevel(m, p.levelIdentifiers[0])
    else if (code.startsWith('ECO-SUB-')) tagSubspace(m, code)
    else tagSpace(m, code)
    m.name = 'Floor slab ' + m.userData.referenceCode
    if (m.userData.facilityIdentifier !== p.identifier) throw Error('Wrong Facility for ' + m.name)
  }
  for (const [code, outline] of plan.panels)
    panel(code, circle ? intersection(base, outline) : outline)
  if (!(p.legacyKey in homes))
    panel(
      plan.remainder,
      plan.panels.length ? difference(base, ...plan.panels.map(([, o]) => o)) : base,
    )
  return true
}

// The detailed D01 drawing is independent of the campus mesh. Reuse only
// the portions of its actual 70 mm paving between the two jambs, from the
// inner sill arc to the straight outer tangent. Leave the campus union intact.
export function entrancePaving(root: Group) {
  const { halfWidth: w, sillDepth } = domeGate
  const [cx, cy] = site.dome.center_xyz
  const r = site.dome.radius,
    inner = r - sillDepth
  const paving: Outline = [
    site.paving_xy_rings.map((ring) => ring.map(([x, y]) => [x - cx, y - cy])),
  ]
  for (const sign of [-1, 1]) {
    const edge: Ring = Array.from({ length: 64 + 1 }, (_, i) => {
      const x = w * ((2 * i) / 64 - 1)
      return [x, sign * Math.sqrt(inner ** 2 - x ** 2)]
    })
    edge.push([w, sign * r], [-w, sign * r])
    const outline = intersection(paving, [[edge]])
    if (!outline.length) throw Error('Missing Dome threshold')
    const m = floorMesh(root, outline, 0xe5e7df, 0.07)
    tagSpace(m, sign < 0 ? 'ECO-SPC-000092' : 'ECO-SPC-000093')
    m.name = 'Threshold ' + m.userData.referenceCode
  }
}
