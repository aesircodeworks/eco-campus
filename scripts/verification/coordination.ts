import { links } from '@aesircodeworks/eco-campus/systems/water'
import * as T from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, type XYZ } from '@aesircodeworks/eco-campus/core'
const model = createCampus()
const { frame } = model
frame.state.active = true
model.sync('assembly', normalLayers, 0)
model.root.updateMatrixWorld(true)
const targets = frame.decks
  .flatMap((g) => g.children)
  .filter((obj) => !['reserve', 'slabs'].includes(frame.index.get(obj.name)!.family))
// Test the two directions so a segment starting within a mesh also checks the exit.
const ray = new T.Raycaster()
function check(
  name: string,
  runs: { pts: XYZ[]; from: string; to: string; key: string; offset: number }[],
) {
  const clashes = new Set<string>()
  for (const [j, r] of runs.entries()) {
    const pos = ([x, y, z]: XYZ) => world(x, y, z + r.offset)
    for (const [k, q] of r.pts.slice(1).entries()) {
      const a = pos(r.pts[k]),
        b = pos(q)
      ray.far = a.distanceTo(b)
      if (ray.far < 1e-7) continue
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        ray.set(from, to.clone().sub(from).normalize())
        for (const hit of ray.intersectObjects(targets, false)) {
          const id = hit.object.name
          clashes.add([j + 1, r.from, r.to, r.key, id, frame.index.get(id)!.name].join(' · '))
        }
      }
    }
  }
  console.log(name + ' centerline intersections with frame', clashes.size)
  for (const message of clashes) console.log(message)
  if (clashes.size) process.exitCode = 1
}
check(
  'Service',
  model.services.runs.map((r) => ({ ...r, offset: plates[r.i].z })),
)
check(
  'Water',
  links.map((r) => ({ ...r, pts: r.points, key: r.kind, offset: 0 })),
)
