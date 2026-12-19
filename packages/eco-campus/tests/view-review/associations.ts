import type { Mesh, Vector3 } from 'three'
import {
  facilityIdentities,
  levelIdentities,
  type SpatialIdentity,
} from '../../src/core/identities.js'
import { requireFacility } from '../../src/destination/places.js'
import type { Component } from './geometry.js'

type Position = { x: number; y: number; z: number }
type Locate = (p: Position) => { spatialAddress?: readonly string[] }

// Independent of the tag traversal. Check actual transformed surface points
// with the physical locator. A successful lookup can corroborate an explicit
// assignment, but it must never create one.
export function auditAssociations(locate: Locate) {
  const confirmed = new Set<string>()
  const areas = new Map<string, number>()
  const samples = {
    slabTriangles: 0,
    thresholdTriangles: 0,
    treads: 0,
    shaftWalls: 0,
    tiers: 0,
    chairs: 0,
    bedStrips: 0,
    path: 0,
  }
  function confirm(e: SpatialIdentity, p: Position) {
    const hit = locate(p)
    if (!hit.spatialAddress?.includes(e.identifier))
      throw Error(
        'Spatial mismatch ' +
          e.referenceCode +
          ' at ' +
          JSON.stringify(p) +
          ' hit ' +
          hit.spatialAddress?.at(-1),
      )
    for (const id of e.spatialAddress) confirmed.add(id)
  }
  function surface(mesh: Mesh, e: SpatialIdentity, a: Vector3, b: Vector3, c: Vector3) {
    const slab = mesh.name.startsWith('Floor slab ')
    const threshold = mesh.name.startsWith('Threshold ECO-SPC-')
    if (!slab && !threshold) return
    const area = ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2
    if (area < 1e-11) return
    const z = levelIdentities[e.spatialAddress[3]].elevationM
    if ([a, b, c].some((p) => Math.abs(p.z - z) > 1e-6)) throw Error('Displaced floor ' + mesh.name)
    confirm(e, { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z })
    if (slab) {
      const id = e.spatialAddress[2]
      areas.set(id, (areas.get(id) ?? 0) + area)
      samples.slabTriangles++
    } else samples.thresholdTriangles++
  }
  function instances(e: SpatialIdentity, parts: Component[]) {
    const key = facilityIdentities[e.spatialAddress[2]].legacyKey
    if (!['B01', 'B06', 'B07'].includes(key) || e.spatialAddress.length < 5) return
    const code = e.referenceCode
    const pivot = levelIdentities[e.spatialAddress[3]].elevationM
    for (const part of parts) {
      const x = (part.x[0] + part.x[1]) / 2,
        y = (part.y[0] + part.y[1]) / 2,
        z = (part.z[0] + part.z[1]) / 2
      const h = part.z[1] - part.z[0]
      const near = (v: number) => Math.abs(h - v) < 1e-5
      if (code === 'ECO-SPC-000014') {
        confirm(e, { x, y, z })
        samples.treads++
      } else if (code === 'ECO-SPC-000015') {
        confirm(e, { x, y, z })
        samples.shaftWalls++
      } else if (code === 'ECO-SUB-000046' || code === 'ECO-SUB-000047') {
        confirm(e, { x, y, z: near(0.3) ? part.z[0] : part.z[1] })
        samples.tiers++
      } else if ((code === 'ECO-SUB-000050' || code === 'ECO-SUB-000051') && near(0.15)) {
        confirm(e, { x, y, z: pivot })
        samples.chairs++
      } else if (code === 'ECO-SUB-000052' && near(0.006)) {
        confirm(e, { x, y, z: pivot })
        samples.path++
      } else if (key === 'B07' && e.spatialAddress.length === 6 && near(0.44)) {
        confirm(e, { x, y, z: pivot })
        samples.bedStrips++
      }
    }
  }
  function report() {
    for (const [id, area] of areas) {
      const f = requireFacility(id)
      const [w, d] = f.size
      const expected = f.zone === 'C' ? 16 * (w / 2) ** 2 * Math.sin(Math.PI / 16) : w * d
      if (Math.abs(area - expected) > 0.0005)
        throw Error('Slab area changed for ' + f.referenceCode + ' ' + area + ' vs ' + expected)
    }
    return { ...samples, slabs: areas.size, confirmed: confirmed.size }
  }
  return { surface, instances, confirmed, report }
}
