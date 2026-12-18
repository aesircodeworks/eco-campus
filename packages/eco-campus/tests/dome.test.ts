import { test } from 'node:test'
import assert from 'node:assert/strict'
import { InstancedMesh, Mesh, Raycaster, Vector3 } from 'three'
import { createCampus } from '../src/index.js'
import { site } from '../src/core/site.js'
import {
  createPresentationDome,
  domePlan,
  destinationSession,
  places,
  placeModel,
  route,
} from '../src/destination/index.js'

test('P12 · B07 is aligned with E07 and keeps the garden in every layout', () => {
  const d = createPresentationDome()
  const registration = places.B07
  assert.equal(registration.phase, 'P12')
  assert.equal(registration.access, 'Hosted')
  assert.deepEqual(registration.size, [20, 20, 10])
  assert.deepEqual(registration.entry, site.thresholds.E07.xyz)
  assert.deepEqual(d.root.position.toArray(), registration.center)
  const threshold = d.root.localToWorld(new Vector3(0, -domePlan.radius, 0))
  assert.ok(threshold.distanceTo(new Vector3(...registration.entry)) < 1e-6)
  const fronds = d.root.getObjectByName('B07 / Fronds') as Mesh
  const supports = d.seating.children.find((o) => o.name.endsWith('/ round')) as InstancedMesh
  assert.equal(supports.count, 2 * domePlan.seats)
  const pos = fronds.geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const p = new Vector3().fromBufferAttribute(pos, i)
    assert.ok(Math.hypot(p.x, p.y) > 6.8 && p.length() < domePlan.radius - 0.25)
    assert.ok(p.y > 0 || Math.abs(p.x) > domePlan.portal / 2)
  }
  d.seating.visible = d.canopy.visible = false
  let planted = false
  d.root.traverseVisible((n) => {
    if (n === fronds) planted = true
  })
  assert.ok(planted)
  let disposed = 0
  fronds.geometry.addEventListener('dispose', () => disposed++)
  d.dispose()
  d.dispose()
  assert.equal(disposed, 1)
  for (const [roof, detail] of [
    [false, true],
    [true, false],
  ]) {
    const m = placeModel('B07', { roof, detail })
    assert.equal(m.root.getObjectByName('B07 / Front shell')!.visible, roof)
    assert.ok(m.root.getObjectByName('B07 / Botanical garden'))
    assert.equal(!!m.root.getObjectByName('B07 / Fronds'), detail)
    m.dispose()
  }
})
test('P12 · hosted movement follows the direct, clear entrance through the ring', () => {
  const d = createPresentationDome()
  d.root.updateMatrixWorld(true)
  const direction = new Vector3(0, 1, 0).applyQuaternion(d.root.quaternion)
  for (const x of [-0.9, 0, 0.9])
    for (const h of [0.1, 1.15, 2.05]) {
      const origin = d.root.localToWorld(new Vector3(x, -10.1, h))
      const hits = new Raycaster(origin, direction, 0, 10.1).intersectObject(d.root)
      assert.deepEqual(
        hits.map((h) => h.object.name),
        [],
      )
    }
  d.dispose()
  const opt = { role: 'hosted', diameter: 0.9, stepFree: true } as const
  const leg = route('B07', 'B07.inside', opt)!
  assert.equal(leg.length, 10)
  assert.deepEqual(leg.points, [places.B07.entry, places.B07.center])
  assert.ok(route('A1', 'B07.inside', opt))
  assert.ok(route('B07.inside', 'A1', opt))
  assert.equal(route('A1', 'B07.inside', { role: 'visitor' }), null)
  assert.equal(route('B07', 'B07.inside', { ...opt, diameter: 1.81 }), null)
})
test('P12 · reservations keep the hosted planning limit across rain and restore', () => {
  const core = createCampus({ people: false })
  const session = destinationSession(core)
  try {
    assert.equal(session.reserve('solo', 'B07', 'visitor'), false)
    assert.ok(session.reserve('group', 'B07', 'hosted', 12))
    assert.ok(session.reserve('guides', 'B07', 'resident', 2))
    assert.equal(session.reserve('extra', 'B07', 'hosted'), false)
    session.weather(true)
    const saved = session.snapshot()
    assert.equal(saved.reservations.length, 2)
    assert.ok(session.travel('A1', 'B07.inside', { role: 'hosted' }))
    session.release('group')
    session.restore(saved)
    assert.deepEqual(session.snapshot().reservations, saved.reservations)
  } finally {
    session.dispose()
    core.dispose()
  }
})
