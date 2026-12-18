import { domeGate } from '../footprints.js'
import { tagFacility } from '../../three/facility.js'
import * as T from 'three'
import { Batch, group, mesh, stone, ring, splitRing } from '../../three/primitives.js'
import { type XYZ, site, TAU, polar } from '../../core/site.js'

// Triangular struts on successively smaller latitude rings. The envelope
// is an upper ellipsoid, cut only at the illustrative twin portal frames.
export function shell(parent: T.Group, openSills = false) {
  const [x, y] = site.dome.center_xyz
  const r = site.dome.radius,
    h = site.dome.height
  const parentShell = group(parent, 'D01', true)
  tagFacility(parentShell, 'D01')
  const batch = new Batch(parentShell)
  const mat = new T.MeshPhongMaterial({
    color: 0xd9ecea,
    transparent: true,
    opacity: 0.065,
    side: T.DoubleSide,
    shininess: 30,
    specular: 0xabb7b9,
    depthWrite: false,
  })
  const surface = mesh(
    parentShell,
    new T.SphereGeometry(1, 96, 48, 0, TAU, 0, Math.PI * 0.5).rotateX(Math.PI / 2),
    mat,
    false,
  )
  surface.scale.set(r, r, h)
  surface.position.set(x, y, 0)
  surface.renderOrder = 4
  surface.userData.envelope = true
  const rows = 10,
    cols = 36
  function vertex(j: number, k: number): XYZ {
    const lat = ((j / rows) * Math.PI) / 2
    return [
      ...polar(x, y, (r - rad * 1.5) * Math.cos(lat), (k * TAU) / cols),
      (h - rad * 1.5) * Math.sin(lat),
    ]
  }
  const strut = new T.MeshBasicMaterial({
    color: 0xfefefb,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  })
  const rad = 0.073
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < cols; k++) {
      const a = k + (j % 2) * 0.5
      const p = vertex(j, a)
      if (j > 0) batch.rod(strut, p, vertex(j, a + 1), rad)
      for (const side of [-0.5, 0.5]) {
        if (j === rows - 1 && side < 0) continue
        const v = vertex(j + 1, a + side)
        if (j === 0 && Math.abs(p[0]) < 3) continue
        batch.rod(strut, p, v, rad)
      }
    }
  }
  if (openSills)
    splitRing(parentShell, stone, x, y, 0.23, r, domeGate.sillDepth, 0.25, domeGate.halfWidth)
  else ring(parentShell, stone, x, y, 0.23, r, domeGate.sillDepth, 0.25)
  batch.finish()
  return parentShell
}
