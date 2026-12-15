import * as T from 'three'
import { Batch, group, mesh, clay, stone, ring, splitRing, disc } from '../../three/primitives.js'
import { type XYZ, site, TAU, polar } from '../../core/site.js'
import { each, table } from '../buildings/furniture.js'

// Triangular struts on successively smaller latitude rings. The envelope
// is an upper ellipsoid, cut only at the illustrative twin portal frames.
export function shell(parent: T.Group, main: boolean, openSills = false) {
  const {
    x,
    y,
    radius: r,
    top_z: h,
  } = main
    ? {
        x: site.dome.center_xyz[0],
        y: site.dome.center_xyz[1],
        radius: site.dome.radius,
        top_z: site.dome.height,
      }
    : site.allocations.B07
  const parentShell = group(parent, main ? 'D01' : 'B07', true)
  const batch = new Batch(parentShell)
  const mat = new T.MeshPhongMaterial({
    color: main ? 0xd9ecea : 0xc1dbdc,
    transparent: true,
    opacity: main ? 0.065 : 0.45,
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
  surface.renderOrder = main ? 4 : 2
  surface.userData.envelope = true
  const rows = main ? 10 : 6,
    cols = main ? 36 : 22
  function vertex(j: number, k: number): XYZ {
    const lat = ((j / rows) * Math.PI) / 2
    return [
      ...polar(x, y, (r - rad * 1.5) * Math.cos(lat), (k * TAU) / cols),
      (h - rad * 1.5) * Math.sin(lat),
    ]
  }
  const strut = main
    ? new T.MeshBasicMaterial({
        color: 0xfefefb,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    : clay
  const rad = main ? 0.073 : 0.085
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < cols; k++) {
      const a = k + (j % 2) * 0.5
      const p = vertex(j, a)
      if (j > 0) batch.rod(strut, p, vertex(j, a + 1), rad)
      for (const side of [-0.5, 0.5]) {
        if (j === rows - 1 && side < 0) continue
        const v = vertex(j + 1, a + side)
        if (main && j === 0 && Math.abs(p[0]) < 3) continue
        batch.rod(strut, p, v, rad)
      }
    }
  }
  if (main && openSills) splitRing(parentShell, stone, x, y, 0.23, r, 0.46, 0.25, 3.18)
  else ring(parentShell, stone, x, y, 0.23, r, 0.46, 0.25)
  if (!main) {
    disc(parentShell, stone, x, y, 0.12, r, 0.23)
    disc(parentShell, clay, x, y, 0.56, r * 0.47, 0.44)
    each(8, (a) => table(batch, ...polar(x, y, r * 0.65, a), 0.12))
  }
  batch.finish()
  return parentShell
}
