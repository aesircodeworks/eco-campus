import assert from 'node:assert/strict'
import { test } from 'node:test'
import { InstancedMesh, Matrix4, Mesh, Triangle, Vector3 } from 'three'
import {
  bedDetail,
  createDomePlanting,
  createPresentationDome,
  domePlan,
  gardenComponents,
  gardenDrip,
  gardenMains,
  gardenPort,
  gardenRoute,
  gardenSchedule,
  gardenTrial,
  studyDomePlanting,
  waterCases,
  type GardenCircuit,
  type WaterCase,
} from '../src/destination/index.js'
import { requireSubspaceIdentity } from '../src/core/spaces.js'

test('P12.4 · eight Subspaces, one zone per display, and unchanged as-drawn fronds', () => {
  const original = createPresentationDome()
  const model = createDomePlanting('current')
  try {
    const expected = (original.root.getObjectByName('B07 / Fronds') as Mesh).geometry.getAttribute(
      'position',
    )
    let cursor = 0
    assert.equal(gardenSchedule.length, 8)
    assert.equal(new Set(gardenSchedule.map((b) => b.zone)).size, 8)
    for (const { bed, parts } of model.displays) {
      const id = requireSubspaceIdentity('ECO-SUB-0000' + (53 + bed.index), 'ECO-SPC-000091')
      assert.equal(bed.identity.identifier, id.identifier)
      assert.equal(parts.Leaf.parent?.userData.subspaceIdentifier, id.identifier)
      assert.ok(bed.rootVolume > 2 && bed.rootVolume < 4)
      assert.equal(bed.rootVolume, bed.area * bedDetail.soil)
      assert.ok(bed.review.includes('pending') && bed.medium && bed.hours && bed.intent)
      const positions = (parts.Leaf as Mesh).geometry.getAttribute('position').array
      assert.deepEqual(positions, expected.array.slice(cursor, cursor + positions.length))
      cursor += positions.length
    }
    assert.equal(cursor, expected.array.length)
    assert.equal(
      Number((bedDetail.base + bedDetail.drainage + bedDetail.soil + bedDetail.mulch).toFixed(3)),
      0.46,
    )
    assert.ok(bedDetail.lip > 0.46 && bedDetail.lip < bedDetail.rim)
  } finally {
    original.dispose()
    model.dispose()
  }
})

test('P12.4 · complete walk, both approaches, two image surfaces and active paths in all growth cases', () => {
  const results = studyDomePlanting()
  assert.equal(results.length, 24)
  const gap = (index: number, growth: string) =>
    Math.round(
      results.find((t) => t.bed.index === index && t.growth === growth)!.rows[0].walk * 1000,
    )
  assert.equal(gap(5, 'current'), 92)
  assert.equal(gap(5, 'mature'), 19)
  assert.equal(gap(2, 'mature'), 10)
  assert.equal(gap(5, 'maintained'), 70)
  for (const r of results) {
    assert.deepEqual(
      r.rows.map((t) => t.component),
      gardenComponents,
    )
    assert.ok(r.height > 2.4 && r.height < 3.4)
    for (const p of r.rows) {
      assert.ok(p.walk > 0 && p.approach > 0 && p.shell > 0 && p.imageFloor > 0 && p.imageShell > 0)
      assert.deepEqual(p.paths, [])
      assert.deepEqual(
        p.equipment,
        r.growth === 'mature' && r.bed.index === 0 && p.component === 'Leaf' ? ['R6'] : [],
      )
      if (r.growth === 'maintained') assert.ok(p.walk >= 0.07)
    }
  }
})

test('P12.4 · the deployed tool, grow bar, post and upper fittings clear the actual leaves', () => {
  for (const growth of ['current', 'mature', 'maintained'] as const) {
    const model = createDomePlanting(growth)
    try {
      model.root.updateMatrixWorld()
      for (const { bed, parts } of model.displays) {
        const f = (parts.Leaf as Mesh).geometry.getAttribute('position')
        for (const object of [parts.Tool, parts.Fixture])
          object.traverse((m) => {
            if (!(m instanceof InstancedMesh)) return
            m.geometry.computeBoundingBox()
            const box = m.geometry.boundingBox!
            const inverse = new Matrix4(),
              t = new Triangle()
            const vertices = [t.a, t.b, t.c]
            for (let k = 0; k < m.count; k++) {
              m.getMatrixAt(k, inverse)
              inverse.premultiply(m.matrixWorld)
              if (new Vector3().setFromMatrixPosition(inverse).z < 0.48) continue
              inverse.invert()
              for (let i = 0; i < f.count; i += 3) {
                for (let j = 0; j < 3; j++)
                  vertices[j].fromBufferAttribute(f, i + j).applyMatrix4(inverse)
                if (box.intersectsTriangle(t))
                  assert.fail([growth, bed.zone, m.name, k].join(' / '))
              }
            }
          })
      }
    } finally {
      model.dispose()
    }
  }
})

test('P12.4 · unbroken pressure feed and descending drain and overflow, clear of both openings and dry fittings', () => {
  for (const bed of gardenSchedule) {
    const drip = gardenDrip(bed)
    const feed = gardenRoute(bed, 'feed')
    assert.deepEqual(feed.at(-1), drip[16])
    for (const c of Object.keys(gardenMains) as GardenCircuit[]) {
      const path = gardenRoute(bed, c)
      const port = gardenPort(bed, c)
      assert.deepEqual(port.at, c === 'feed' ? path[0] : path.at(-1))
      assert.ok(Math.hypot(port.at[0], port.at[1]) > domePlan.radius)
      if (c !== 'feed') for (let i = 1; i < path.length; i++) assert.ok(path[i][2] < path[i - 1][2])
      for (const [j, p] of [...path, ...drip].entries()) {
        assert.ok((bed.side === 'East' ? p[0] : -p[0]) > domePlan.portal / 2 + 0.31)
        if (j > 0 && j < path.length - 1) assert.ok(p[2] < -0.3)
        if (p[2] > -0.24) assert.ok(Math.hypot(p[0], p[1]) < 9.0)
        assert.ok(p[2] <= bedDetail.lip)
      }
      // Closest point on each complete segment, including the last branch
      // to the outside sump. Allow for the full 55 mm sleeve.
      for (const [i, a] of path.slice(0, -1).entries()) {
        const b = path[i + 1],
          dx = b[0] - a[0],
          dy = b[1] - a[1]
        const t = Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (dx * dx + dy * dy || 1)))
        assert.ok(Math.hypot(a[0] + t * dx, a[1] + t * dy) > domePlan.pathOuter + 0.028)
      }
    }
  }
})

test('P12.4 · each outlet, isolated zone, lost supply and unavailable recovery or reserve storage', () => {
  for (const condition of Object.keys(waterCases) as WaterCase[])
    for (const { index } of gardenSchedule) {
      const { beds, sides } = gardenTrial(condition, index)
      for (const row of beds) {
        const selected = row.bed.index === index
        const closed = ['dry', 'full'].includes(condition) || (condition === 'isolated' && selected)
        const bypass = condition === 'offline' || (condition === 'blocked' && selected)
        assert.equal(row.circuit, closed ? null : bypass ? 'spill' : 'drain')
        assert.equal(row.delivered, closed ? 0 : row.demand)
        assert.equal(row.delivered + row.unmet, row.demand)
        if (row.circuit) assert.equal(row.receiver, gardenPort(row.bed, row.circuit).name)
      }
      for (const { side, recovery, reserve } of sides) {
        assert.ok(recovery <= bedDetail.recoveryL && reserve <= bedDetail.reserveL)
        const input = beds.filter((r) => r.bed.side === side).reduce((t, b) => t + b.delivered, 0)
        assert.ok(Math.abs(input - recovery - reserve) < 1e-9)
        if (condition === 'offline') assert.ok(reserve > 121 && reserve < 122 && recovery === 0)
      }
    }
  assert.throws(() => gardenTrial('normal', 8), RangeError)
})
