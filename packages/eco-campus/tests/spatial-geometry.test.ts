import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCampus, requireSpaceIdentity } from '../src/index.js'

const campus = createCampus({ people: false }, { safetyStudy: true })
after(() => campus.dispose())
const locate = (x: number, y: number, z: number) => campus.spatial.locate({ x, y, z })

test('The three enclosed Rooms have four sides, a clear approach and coordinated terminals', () => {
  for (const ref of ['ECO-SPC-000004', 'ECO-SPC-000035', 'ECO-SPC-000040']) {
    const room = requireSpaceIdentity(ref)
    const z = campus.layout.zones.find((p) => p.spaceIdentifier === room.identifier)!
    assert.equal(campus.spatial.locate(z).room, z.id)
    assert.ok(z.size)
    const [w, d] = z.size
    const obstacle = (u: number, v: number) =>
      campus.layout.obstacles[z.floor].some(
        (o) =>
          o.owner === z.title &&
          o.kind === 'fixed' &&
          Math.hypot(
            o.x - z.x - u * Math.sin(z.angle) - v * Math.cos(z.angle),
            o.y - z.y + u * Math.cos(z.angle) - v * Math.sin(z.angle),
          ) < 1e-6,
      )
    assert.ok(obstacle(-w / 2, 0) && obstacle(w / 2, 0) && obstacle(0, d / 2))
    const front = campus.layout.obstacles[z.floor].filter(
      (o) =>
        o.owner === z.title &&
        o.kind === 'fixed' &&
        Math.abs((o.x - z.x) * Math.cos(z.angle) + (o.y - z.y) * Math.sin(z.angle) + d / 2) < 1e-6,
    )
    assert.equal(front.length, 2)
    assert.ok(w - 2 * (front[0].dx + front[1].dx) >= 1.2)
    assert.equal(locate(...z.eye, z.z).room, z.id)
    assert.ok(campus.spatial.surface({ x: z.eye[0], y: z.eye[1], z: z.z }))
    const runs = campus.services.runs.filter((r) => r.from === z.title || r.to === z.title)
    assert.equal(runs.length, 2)
    for (const r of runs) {
      const [x, y] = r.from === z.title ? r.pts[0] : r.pts.at(-1)!
      assert.equal(locate(x, y, z.z).room, z.id)
    }
  }
})

test('West Lift Shaft follows the actual shaft wall through the overrun, without a roof stop', () => {
  campus.root.updateMatrixWorld(true)
  const lift = campus.levels[3].getObjectByName('lift')!
  const top = new T.Box3().setFromObject(lift).max.y
  assert.ok(Math.abs(top - 19.57) < 1e-5)
  const shaft = requireSpaceIdentity('ECO-SPC-000015')
  for (const z of [15.01, 17.5, top]) {
    const p = locate(-12, 0, z)
    assert.deepEqual(p.spatialAddress, shaft.spatialAddress)
    // The plate tolerance still picks up L03 just above the landing.
    assert.equal(p.levelIdentifier, z === 15.01 ? shaft.spans.at(-1) : undefined)
  }
  assert.notEqual(locate(-12, 0, top + 0.01).spaceIdentifier, shaft.identifier)
  assert.equal(campus.entities.has('lift:RF'), false)
})
