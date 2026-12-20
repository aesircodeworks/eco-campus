import { test } from 'node:test'
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, Vector3, Raycaster } from 'three'
import { createCampus } from '../src/index.js'
import {
  changeover,
  createDomeFitOut,
  createPresentationDome,
  domeLayout,
  domePlan,
  domeProbe,
  domeRouteTable,
  studyDomeAccess,
} from '../src/destination/index.js'
import { sweepIndex } from '../src/architecture/buildings/B07/sweep.js'

test('Garden exit opens through the glazing between displays 4 and 5 and keeps the frozen addresses', (t) => {
  const campus = createCampus({ people: false })
  const dome = createPresentationDome()
  t.after(() => {
    campus.dispose()
    dome.dispose()
  })
  dome.root.updateMatrixWorld(true)
  const direction = new Vector3(0, 1, 0).applyQuaternion(dome.root.quaternion)
  const at = (x: number, y: number, z = 0) => dome.root.localToWorld(new Vector3(x, y, z))
  assert.ok(at(0, 10).distanceTo(new Vector3(44, 33, 0)) < 1e-6)
  const passage = campus.spatial.locate(at(0, 8))
  assert.equal(passage.subspaceIdentifier, undefined)
  assert.equal(
    passage.spaceIdentifier,
    dome.root.getObjectByName('B07 / Botanical garden')!.userData.spaceIdentifier,
  )
  for (const x of [-0.8, 0, 0.8])
    for (const h of [0.1, 1.2, 2.05]) {
      const hits = new Raycaster(at(x, 6, h), direction, 0, 4.1).intersectObject(dome.root)
      assert.deepEqual(
        hits.map((hit) => hit.object.name),
        [],
      )
    }
})

test('P12.1 · account for every guest, host and chair through the five steps', () => {
  const seats = domeLayout('seated')
  assert.equal(seats.parked[0].id, 'E1')
  assert.equal(seats.parked.length, 1)
  assert.equal(seats.people.filter((p) => p.sitting && p.kind !== 'device').length, 11)
  const open = domeLayout('open')
  assert.equal(open.people.filter((p) => p.sitting).length, 1)
  const ids = seats.chairs.map((s) => s.id)
  assert.equal(new Set(ids).size, 12)
  for (const plan of [seats, open]) {
    const people = plan.people
    assert.equal(people.length, 14)
    assert.equal(people.filter((p) => p.kind === 'host').length, 2)
    assert.deepEqual(
      people.filter((p) => p.kind !== 'host').map((p) => p.id),
      ids,
    )
    const [device, companion] = people
    assert.equal(device.kind, 'device')
    assert.equal(companion.kind, 'companion')
    assert.ok(Math.hypot(device.width, device.depth) <= domeProbe.turn)
  }
  for (const i of changeover.keys()) {
    const plan = domeLayout('seated', i)
    assert.equal(plan.parked.length, [1, 3, 7, 12, 12][i])
    assert.equal(plan.open, i >= 3)
    assert.equal(plan.people.length, i === 4 ? 14 : 0)
    assert.deepEqual(
      plan.chairs.map((s) => s.id),
      ids,
    )
    assert.equal(new Set(plan.parked.map((p) => p.id)).size, plan.parked.length)
    if (i >= 3) assert.deepEqual(plan.chairs, open.chairs)
  }
  assert.throws(() => domeLayout('open', 5), RangeError)
})

test('P12.1 · each upright chair fits one dedicated bay outside the disc and inside the 96-sided loop', () => {
  const layout = domeLayout('open')
  for (const slot of layout.parked) {
    const [x, y] = slot.at
    assert.ok(y - 0.45 > domePlan.stage)
    assert.ok(
      Math.hypot(Math.abs(x) + 0.45, y + 0.45) < domePlan.pathInner * Math.cos(Math.PI / 96),
    )
    for (const other of layout.parked) {
      if (other !== slot)
        assert.ok(Math.max(Math.abs(x - other.at[0]), Math.abs(y - other.at[1])) >= 0.9 - 1e-8)
    }
  }
  const fit = createDomeFitOut(layout)
  try {
    const m = new Matrix4(),
      v = new Vector3()
    let parts = 0
    fit.seating.traverse((node) => {
      if (!(node instanceof InstancedMesh)) return
      const pos = node.geometry.attributes.position
      for (let i = 0; i < node.count; i++) {
        parts++
        node.getMatrixAt(i, m)
        const bay = layout.parked.find(
          (p) =>
            Math.abs(m.elements[12] - p.at[0]) < 0.45 && Math.abs(m.elements[13] - p.at[1]) < 0.45,
        )!
        assert.ok(bay)
        for (let j = 0; j < pos.count; j++) {
          v.fromBufferAttribute(pos, j).applyMatrix4(m)
          assert.ok(Math.abs(v.x - bay.at[0]) < 0.45 && Math.abs(v.y - bay.at[1]) < 0.45, bay.id)
        }
      }
    })
    // Ten original chair parts and eighteen carrier parts on each seat.
    assert.equal(parts, 28 * domePlan.seats)
  } finally {
    fit.dispose()
  }
})

for (const layout of ['seated', 'open'] as const)
  test('P12.1 · ' + layout + ' occupied sweep in both directions', () => {
    const study = studyDomeAccess(layout)
    const { routes, docking, gardenGap } = study
    assert.equal(routes.length, 12)
    assert.equal(new Set(routes.map((r) => r.name)).size, 12)
    assert.equal(routes.filter((r) => r.name.startsWith('Display ')).length, 8)
    assert.equal(routes[0].length, 10)
    assert.equal(routes.at(-1)!.points.length, 98)
    assert.ok(routes.every((r) => r.clear && r.turns))
    assert.ok(
      [...routes, docking].every(
        (r) => r.overhead?.component === 'E07 frame' && Math.abs(r.overhead.distance - 2.85) < 1e-5,
      ),
    )
    assert.equal(study.closestDisplay, 'Display 6')
    assert.equal(gardenGap.component, 'Foliage')
    assert.equal(Math.round(gardenGap.distance * 1000), 92)
    assert.equal(Math.round(study.pathWidth * 1000), 1699)
    assert.ok(docking.clear && docking.turns)
    assert.equal(docking.side.component, 'E2')
    assert.equal(Math.round(docking.width * 1000), layout === 'seated' ? 1715 : 1800)
    assert.equal(
      Math.round(docking.turning.side.distance * 2000),
      layout === 'seated' ? 1893 : 2097,
    )
    assert.deepEqual(docking.points, [[0, -10], [0, 0], study.arrangement.people[0].at])
    assert.ok(docking.width >= domeProbe.turn)
    const table = domeRouteTable(study, 'normal')
    assert.equal(table.length, 26)
    assert.deepEqual(domeRouteTable(study, 'interrupted'), table)
    for (let i = 0; i < table.length; i += 2) {
      const inbound = table[i],
        outbound = table[i + 1]
      assert.ok(inbound.available && outbound.available)
      assert.deepEqual(inbound.leg!.points[0], [0, -166, 1.52])
      assert.deepEqual(inbound.leg!.points.at(-1), [28, 21, 0])
      assert.deepEqual([...outbound.leg!.points].reverse(), inbound.leg!.points)
      assert.deepEqual([...outbound.points].reverse(), inbound.points)
      assert.ok(Math.abs(inbound.distance! - outbound.distance!) < 1e-6)
    }
    const closed = domeRouteTable(study, 'closed')
    assert.equal(closed.length, 26)
    for (const row of closed) {
      if (row.direction === 'outward') {
        assert.ok(!row.available && !row.leg && row.distance === null)
        continue
      }
      assert.ok(row.alternate && row.available && row.leg && row.stop.turns && row.stop.clear)
      assert.deepEqual(
        row.points[0],
        table.find((t) => t.stop.name === row.stop.name)!.stop.points.at(-1),
      )
      assert.deepEqual(row.points.at(-1), [0, 10])
      assert.ok(row.points.every(([, y]) => y >= -domePlan.pathOuter))
      assert.equal(row.stop.overhead?.component, 'Garden exit frame')
      assert.ok(row.stop.width >= domeProbe.turn)
      assert.deepEqual(row.leg.points[0], [44, 33, 0])
      assert.deepEqual(row.leg.points.at(-1), [0, -166, 1.52])
      assert.deepEqual(row.leg.paths, ['Garden exit', 'P05', 'P07', 'P02', 'P01', 'T1'])
      assert.equal(row.leg.width, 2.4)
      assert.equal(row.leg.spans.length, row.leg.points.length - 1)
      assert.ok(!row.leg.points.some(([x, y]) => x === 28 && y === 21))
      assert.equal(row.distance, row.stop.length + row.leg.length)
    }
    assert.ok(
      domeRouteTable(study, 'bothClosed').every(
        (r) => !r.available && !r.leg && r.distance === null,
      ),
    )
  })

test('P12.1 · a vertex on the clip plane preserves containment for routes and turns', () => {
  for (const z of [2.05, 2.0500001, 2.0499999]) {
    const index = sweepIndex()
    index.face('Sloped face', [
      [-3, -3, 0],
      [3, -3, z],
      [0, 3, 4],
    ])
    const route = index.measure([0, -2], [0.2, -1.5], 0.45, 2.05)
    assert.equal(route.side.distance, 0, 'route at ' + z)
    const turn = index.measure([0, -2], [0, -2], 0.8, 2.05)
    assert.equal(turn.side.distance, 0, 'turn at ' + z)
  }
})

test('P12.1 · clipping to a single vertex preserves its actual distance', () => {
  const index = sweepIndex()
  index.face('Tip', [
    [1, 0, 2.05],
    [2, -1, 3],
    [2, 1, 3],
  ])
  assert.equal(index.measure([0, 0], [0.25, 0], 0.45, 2.05).side.distance, 0.75)
})

test('P12.1 · detect edge crossings, sloping headroom and obstructions inside the turning disc', () => {
  const index = sweepIndex()
  index.face('Sloped soffit', [
    [0, -1, 2],
    [0, 1, 4],
    [1, 1, 4],
  ])
  const h = index.measure([-1, 0], [1, 0], 0.45, 2.05)
  assert.ok(Math.abs(h.overhead!.distance - 2.55) < 1e-4)
  assert.ok(Math.abs(h.side.distance - 0.95) < 1e-6)
  index.face('Crossing', [
    [0.24, -1, 0.25],
    [0.25, 1, 0.25],
    [0.27, 1, 0.25],
  ])
  assert.equal(index.measure([-1, 0], [1, 0], 0.45, 2.05).side.distance, 0)
  index.face('Underfoot', [
    [-1, -1, 0.05],
    [1, -1, 0.05],
    [0, 1, 0.05],
  ])
  assert.equal(index.measure([0, 0], [0, 0], 0.8, 2.05).side.distance, 0)
})
