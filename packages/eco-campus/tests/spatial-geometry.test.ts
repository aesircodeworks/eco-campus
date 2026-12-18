import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {
  createCampus,
  requireSpaceIdentity,
  requireSubspaceIdentity,
  spacesForLevel,
} from '../src/index.js'
import { facilities, placeModel, stops } from '../src/destination/index.js'
import { beds, profile } from '../src/landscape/gardens/beds.js'

const campus = createCampus({ people: false }, { safetyStudy: true })
after(() => campus.dispose())
const locate = (x: number, y: number, z: number) => campus.spatial.locate({ x, y, z })

test('All 70 Space markers resolve correctly and the four garden bay markers are on paving', () => {
  for (const zone of campus.layout.zones) {
    const hit = campus.spatial.locate(zone)
    assert.equal(hit.spaceIdentifier, zone.spaceIdentifier, zone.title)
    if (/^Garden bay (2|5|7|10)$/.test(zone.title)) {
      assert.ok(campus.spatial.surface(zone))
      assert.equal(hit.subspaceIdentifier, undefined)
    }
  }
  // A signed remainder used to extrapolate unrelated profiles into the southwest.
  const terrace = locate(-19.013, -3.011, 10)
  assert.equal(terrace.spaceIdentifier, requireSpaceIdentity('ECO-SPC-000044').identifier)
  assert.equal(terrace.subspaceIdentifier, undefined)
  const byId = new Map(beds.map((b) => [requireSubspaceIdentity('Planter ' + b.id).identifier, b]))
  for (const bed of beds) {
    for (const t of [0.05, 0.5, 0.95]) {
      const { a, inner, outer } = profile(bed, t)
      const r = (inner + outer) / 2
      const hit = locate(r * Math.cos(a), r * Math.sin(a), bed.floor * 5)
      assert.equal(byId.get(hit.subspaceIdentifier!), bed)
    }
  }
  for (const z of [10, 20]) {
    for (let x = -24.95; x < 0; x += 0.2)
      for (let y = -23.95; y < 0; y += 0.2) {
        const sub = locate(x, y, z).subspaceIdentifier
        if (!sub) continue
        const bed = byId.get(sub)!
        const angle = Math.atan2(y, x)
        assert.ok(
          [angle, angle + 2 * Math.PI].some((a) => a >= bed.start && a <= bed.end),
          bed.id,
        )
      }
  }
})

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

test('Both dome entrances cover the sill and cart lane without claiming the campus', () => {
  for (const [key, sign] of [
    ['G01', -1],
    ['G02', 1],
  ] as const) {
    const gate = stops.get(key)!
    const [, y, z] = gate.at
    for (const x of [-3, 0, 1, 3])
      for (const depth of [0, 0.01, 0.4]) {
        assert.equal(locate(x, y - sign * depth, z).spaceIdentifier, gate.spaceIdentifier)
      }
    for (const [x, depth] of [
      [3.3, 0.2],
      [0, 0.5],
      [0, -0.1],
    ])
      assert.notEqual(locate(x, y - sign * depth, z).spaceIdentifier, gate.spaceIdentifier)
  }
  assert.equal(
    locate(...stops.get('G02.cart')!.at).spaceIdentifier,
    stops.get('G02')!.spaceIdentifier,
  )
})

// placeModel instances use EC-LOCAL axes directly. Use their world transforms
// to catch a drawing change even when the address rules have not changed.
function inspect(key: string, visit: (center: T.Vector3, size: T.Vector3, box: T.Box3) => void) {
  const model = placeModel(key, { detail: true, roof: false })
  try {
    model.root.updateMatrixWorld(true)
    model.root.traverse((obj) => {
      if (!(obj instanceof T.InstancedMesh)) return
      obj.geometry.computeBoundingBox()
      for (let i = 0; i < obj.count; i++) {
        const m = new T.Matrix4()
        obj.getMatrixAt(i, m)
        m.premultiply(obj.matrixWorld)
        visit(
          new T.Vector3().setFromMatrixPosition(m),
          new T.Vector3().setFromMatrixScale(m),
          obj.geometry.boundingBox!.clone().applyMatrix4(m),
        )
      }
    })
  } finally {
    model.dispose()
  }
}
const near = (a: number, b: number) => Math.abs(a - b) < 0.001

test('Circular Forum addresses match every seat, tier and stage at their built elevations', () => {
  const north = requireSubspaceIdentity('ECO-SUB-000046'),
    south = requireSubspaceIdentity('ECO-SUB-000047'),
    stage = requireSubspaceIdentity('ECO-SUB-000048')
  let seats = 0,
    tiers = 0,
    stages = 0
  inspect('B06', ({ x, y }, size, box) => {
    const seat = near(size.x, 0.53) && near(size.y, 0.83) && near(size.z, 0.3)
    const tier = near(size.x, 1.015) && Math.abs(y + 44) >= 1.3
    if (seat || tier) {
      const bank = y > -44 ? north : south
      const p = locate(x, y, seat ? box.min.z : box.max.z)
      assert.deepEqual(p.spatialAddress, bank.spatialAddress)
      assert.equal(p.levelIdentifier, bank.levelIdentifier)
      if (seat) seats++
      else tiers++
    } else if (near(size.x, 3.8) && near(size.y, 6) && near(size.z, 0.18)) {
      const p = locate(x, y, box.max.z)
      assert.deepEqual(p.spatialAddress, stage.spatialAddress)
      assert.equal(p.levelIdentifier, stage.levelIdentifier)
      stages++
    }
  })
  assert.deepEqual([seats, tiers, stages], [36, 260, 1])
  for (const [x, y, z] of [
    [-7, -41, -0.75],
    [7, -41, -1],
    [-7.5, -44, -1],
    [0, -44, -1.32],
  ])
    assert.equal(locate(x, y, z).levelIdentifier, undefined)
})

test('Each paired home has one connected Shaded Terrace accessible from the Shared Entrance', () => {
  const homes = Object.values(facilities).filter((f) => /^H\d\d$/.test(f.legacyKey))
  assert.equal(homes.length, 17)
  for (const f of homes) {
    const [x, y, z] = f.center
    const [entry, , , , terrace] = spacesForLevel(f.levelIdentifiers[0])
    assert.equal(locate(x, y, z).spaceIdentifier, entry.identifier)
    const paths = [
      new T.Box3(
        new T.Vector3(x - 0.45, y - 3.95, z + 0.1),
        new T.Vector3(x + 0.45, y + 0.45, z + 2.1),
      ),
      new T.Box3(
        new T.Vector3(x - 4.45, y - 3.95, z + 0.1),
        new T.Vector3(x + 4.45, y - 3.05, z + 2.1),
      ),
    ]
    let walls = 0
    inspect(f.legacyKey, (_, size, box) => {
      if (size.z >= 2.8 - 0.001) walls++
      assert.ok(
        paths.every((p) => !p.intersectsBox(box)),
        f.legacyKey,
      )
    })
    assert.ok(walls > 0)
    for (let i = -40; i <= 40; i++)
      assert.equal(locate(x + i / 10, y - 3.5, z).spaceIdentifier, terrace.identifier)
  }
})
