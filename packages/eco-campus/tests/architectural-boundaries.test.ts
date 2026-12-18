import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCampus, requireSpaceIdentity, requireSubspaceIdentity } from '../src/index.js'
import { placeModel, requireFacility } from '../src/destination/index.js'
import { bedOutline, beds } from '../src/landscape/gardens/beds.js'
import { shafts } from '../src/systems/plumbing/shafts.js'
import { inZone } from '../src/spatial/world.js'

const campus = createCampus({ people: false }, { safetyStudy: true })
after(() => campus.dispose())
const locate = (x: number, y: number, z: number) => campus.spatial.locate({ x, y, z })
const at = (key: string, x: number, y: number, z?: number) => {
  const [east, north, base] = requireFacility(key).center
  return locate(east + x, north + y, z ?? base)
}
const space = (n: number) =>
  requireSpaceIdentity('ECO-SPC-' + String(n).padStart(6, '0')).identifier

test('Each open Space and the shared circulation have a unique physical finish', () => {
  const checked = new Set<string>()
  // Sample the actual upward-facing triangles. Narrow cuts at the façade
  // and the landings are easy to miss on a regular grid.
  function inspect(root: T.Object3D, tree: boolean) {
    root.updateWorldMatrix(true, true)
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !o.name.startsWith('Floor finish ')) return
      const { index, attributes } = o.geometry
      const xy = (i: number) => {
        const v = new T.Vector3()
          .fromBufferAttribute(attributes.position, index ? index.getX(i) : i)
          .applyMatrix4(o.matrixWorld)
        return tree ? new T.Vector3(v.x, -v.z, v.y) : v
      }
      let count = 0
      for (let i = 0; i < (index?.count ?? attributes.position.count); i += 3) {
        const a = xy(i),
          b = xy(i + 1),
          c = xy(i + 2)
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 1e-10) continue
        const point = a.add(b).add(c).divideScalar(3)
        const hit = campus.spatial.locate(point)
        assert.equal(
          hit.spaceIdentifier,
          o.userData.spaceIdentifier,
          o.name + ' at ' + point.toArray().join(','),
        )
        count++
      }
      assert.ok(count > 0)
      checked.add(o.userData.spaceIdentifier)
    })
  }
  for (const level of campus.levels) inspect(level, true)
  for (const key of ['B04', 'B06', 'V1', 'V2', 'F3', 'S1', 'W2']) {
    const model = placeModel(key, { roof: false })
    try {
      inspect(model.root, false)
    } finally {
      model.dispose()
    }
  }
  assert.equal(checked.size, 54)
  for (const z of campus.layout.zones.filter((z) => !z.size))
    assert.ok(checked.has(z.spaceIdentifier))
})

test('Shared terrace joints, inner gallery and navigation polygons have one address', () => {
  const z = campus.layout.zones.filter((z) => z.floor === 2)
  for (const a of [45, 163, 197, 255, 285])
    for (const shift of [-0.01, 0, 0.01]) {
      const angle = ((a + shift) * Math.PI) / 180
      const x = 16.5 * Math.cos(angle),
        y = 16.5 * Math.sin(angle)
      const hits = z.filter((p) => inZone(p, x, y))
      assert.equal(hits.length, 1)
      assert.equal(locate(x, y, 10).spaceIdentifier, hits[0].spaceIdentifier)
    }
  // The ground gallery needs enough width between the Reading room
  // end posts for the 1.20 m clearance profile.
  const reading = campus.layout.zones.find((z) => z.spaceIdentifier === space(4))!
  const front = campus.layout.obstacles[0].filter(
    (o) =>
      o.owner === reading.title &&
      o.kind === 'fixed' &&
      Math.abs(
        (o.x - reading.x) * Math.cos(reading.angle) +
          (o.y - reading.y) * Math.sin(reading.angle) +
          reading.size![1] / 2,
      ) < 1e-6,
  )
  assert.equal(front.length, 2)
  assert.ok(reading.size![0] - 2 * (front[0].dx + front[1].dx) - 0.052 >= 1.2)
  const reception = campus.layout.zones.find((z) => z.spaceIdentifier === space(1))!
  const r = reception.radius
  try {
    reception.radius = 100
    assert.equal(locate(-4.472, -8.776, 0).spaceIdentifier, space(18))
    assert.equal(locate(...reception.eye, 0).spaceIdentifier, reception.spaceIdentifier)
    reception.radius = 0
    assert.equal(locate(reception.x + 0.2, reception.y, 0).spaceIdentifier, space(1))
  } finally {
    reception.radius = r
  }
  let count = 0
  for (const { min, max } of campus.navigation.build().polygons) {
    const hit = locate((min.x + max.x) / 2, (min.y + max.y) / 2, min.z)
    if (hit.facilityIdentifier === requireFacility('B01').identifier && hit.levelIdentifier) {
      assert.ok(hit.spaceIdentifier)
      count++
    }
  }
  assert.ok(count > 0)
})

test('All planter kerbs follow their model vertices and belong to the registered parent', () => {
  campus.root.updateMatrixWorld(true)
  for (const b of beds) {
    const name = 'Planter ' + b.id,
      part = requireSubspaceIdentity(name)
    const model = campus.root.getObjectByName(name)!
    assert.equal(model.parent!.userData.spaceIdentifier, part.spaceIdentifier)
    const ring = bedOutline(b)[0][0],
      z = b.floor * 5
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i],
        [x2, y2] = ring[(i + 1) % ring.length]
      const dx = x2 - x1,
        dy = y2 - y1,
        n = Math.hypot(dx, dy)
      for (const offset of [-0.005, 0, 0.005]) {
        const x = (x1 + x2) / 2 - (offset * dy) / n,
          y = (y1 + y2) / 2 + (offset * dx) / n
        const hit = locate(x, y, z)
        assert.equal(hit.subspaceIdentifier === part.identifier, offset >= 0, name)
        if (offset >= 0) assert.equal(hit.spaceIdentifier, part.spaceIdentifier)
        if (offset > 0) {
          const ray = new T.Raycaster(new T.Vector3(x, z + 1, -y), new T.Vector3(0, -1, 0), 0, 1.05)
          assert.ok(ray.intersectObject(model.getObjectByName('Raised bed')!, false).length, name)
        }
      }
    }
  }
})

test('Root protection ends at the inner gravel edge and the service shafts end at the caps', () => {
  const soil = campus.root.getObjectByName('Tree Root Protection')! as T.Mesh
  assert.equal(locate(0, 0, 0).subspaceIdentifier, soil.userData.subspaceIdentifier)
  assert.equal(locate(0, 0, 5).subspaceIdentifier, undefined)
  const positions = soil.geometry.attributes.position
  for (let j = positions.count - 160; j < positions.count; j++) {
    const x = positions.getX(j),
      y = positions.getY(j)
    assert.equal(
      locate(x * 0.999, y * 0.999, 0).subspaceIdentifier,
      soil.userData.subspaceIdentifier,
    )
    const gravel = locate(x * 1.001, y * 1.001, 0)
    assert.equal(gravel.spaceIdentifier, space(13))
    assert.equal(gravel.subspaceIdentifier, undefined)
  }
  campus.root.updateMatrixWorld(true)
  for (const s of shafts) {
    const head = campus.levels[4].getObjectByName(s.name + ' Service Shaft')!
    const top = new T.Box3().setFromObject(head).max.y
    assert.ok(Math.abs(top - 21.56) < 1e-5)
    for (const z of [0, 2.5, 5, 10, 15, 20, 21.47, 21.49, top]) {
      const [w, d] = z > 21.48 ? [1.39, 0.45] : [1.36, 0.42]
      for (const sign of [-1, 1])
        for (const delta of [-0.005, 0, 0.005]) {
          for (const p of [s.at(sign * (w / 2 + delta), 0), s.at(0, sign * (d / 2 + delta))])
            assert.equal(
              locate(...p, z).spaceIdentifier === head.userData.spaceIdentifier,
              delta <= 0,
            )
        }
    }
    assert.notEqual(locate(s.x, s.y, top + 0.005).spaceIdentifier, head.userData.spaceIdentifier)
  }
})

test('Service apron, forum, residence thresholds, rack gaps, cart route and retention reserve', () => {
  for (const [key, x, y, n] of [
    ['B04', 0, -9.18, 85],
    ['B04', 0, -9.19, 84],
    ['B04', 3.71, -7.4, 84],
    ['V1', -6.01, 0, 102],
    ['V1', -5.99, 0, 101],
    ['V1', 5.89, 0, 101],
    ['V1', 5.91, 0, 100],
    ['V2', -1.01, 0, 104],
    ['V2', -0.99, 0, 103],
    ['V2', 0.99, 0, 103],
    ['V2', 1.01, 0, 105],
    ['V2', 14, 0, 105],
    ['F3', 3, 1.19, 193],
    ['F3', 3, 1.21, 194],
    ['F3', 5, -2, 194],
    ['S1', 2.55, 5.5, 196],
    ['S1', 4.05, 5.5, 195],
    ['S1', 22, -5.5, 195],
    ['W2', 6, 5, 201],
  ] as const)
    assert.equal(at(key, x, y).spaceIdentifier, space(n), key)
  for (const [x, y] of [
    [6.01, 0],
    [0, 5.01],
    [12, 0],
  ]) {
    const hit = at('W2', x, y)
    assert.ok(hit.levelIdentifier)
    assert.equal(hit.spaceIdentifier, undefined)
  }
  assert.equal(at('B06', 11.5, 0, 0).spaceIdentifier, space(87))
  assert.equal(at('B06', -11.5, 0, 0).spaceIdentifier, space(87))
  assert.equal(at('B06', 10, 0, 0).spaceIdentifier, undefined)
  assert.equal(at('B06', 2.6, 0, -1.32).spaceIdentifier, space(89))
})

test('Both photovoltaic banks follow projected panel extents and exclude inter-row gaps', () => {
  const model = placeModel('E1', { roof: false })
  try {
    model.root.updateMatrixWorld(true)
    let rows = 0
    for (const bank of model.root.children.filter((o) => o.userData.subspaceIdentifier)) {
      let last: number | undefined
      bank.traverse((o) => {
        if (!(o instanceof T.InstancedMesh)) return
        for (let i = 0; i < o.count; i++) {
          const matrix = new T.Matrix4()
          o.getMatrixAt(i, matrix)
          const b = new T.Box3()
            .setFromBufferAttribute(o.geometry.attributes.position as T.BufferAttribute)
            .applyMatrix4(matrix.premultiply(o.matrixWorld))
          const { x, y } = b.getCenter(new T.Vector3()),
            size = b.getSize(new T.Vector3())
          for (const sign of [-1, 1])
            for (const d of [-0.005, 0.005]) {
              for (const [u, v] of [
                [x + sign * (size.x / 2 + d), y],
                [x, y + sign * (size.y / 2 + d)],
              ]) {
                assert.equal(
                  locate(u, v, model.root.position.z).subspaceIdentifier ===
                    bank.userData.subspaceIdentifier,
                  d < 0,
                )
              }
            }
          if (last !== undefined) {
            const gap = locate(x, (last + b.min.y) / 2, model.root.position.z)
            assert.equal(gap.spaceIdentifier, space(198))
            assert.equal(gap.subspaceIdentifier, undefined)
          }
          last = b.max.y
          rows++
        }
      })
    }
    assert.equal(rows, 22)
  } finally {
    model.dispose()
  }
})
