import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import * as T from 'three'
import { createCampus, requireSubspaceIdentity } from '../src/index.js'
import { placeModel, requireFacility, stops, surfaces } from '../src/destination/index.js'
import { subspaceFootprints } from '../src/architecture/subspace-footprints.js'

const campus = createCampus({ people: false })
after(() => campus.dispose())
const { locate } = campus.spatial
const targets = ['B1', 'V2', 'F3', 'S1', 'S2', 'E2', 'W1', 'W3'].map(requireFacility)

test('The fourteen inlays lie inside their issued parents, clear of routes and siblings', () => {
  const codes: string[] = []
  for (const f of targets) {
    const [cx, cy, z] = f.center
    const pads = subspaceFootprints(f.identifier)
    const bounds: T.Box2[] = []
    for (const p of pads) {
      codes.push(p.code)
      const x = cx + p.x,
        y = cy + p.y
      const box = new T.Box2().setFromCenterAndSize(
        new T.Vector2(x, y),
        new T.Vector2(p.width, p.depth),
      )
      for (const other of bounds) assert.ok(!other.intersectsBox(box), p.code)
      bounds.push(box)
      for (const path of surfaces) {
        if (!path.vertices.every((v) => Math.abs(v[2] - z) < 1e-6)) continue
        const strip = new T.Box2().setFromPoints(path.vertices.map(([x, y]) => new T.Vector2(x, y)))
        assert.ok(!strip.intersectsBox(box), p.code + ' intersects ' + path.id)
      }
      for (const stop of stops.values())
        if (stop.facilityIdentifier === f.identifier) {
          const [u, v] = stop.at
          assert.ok(!box.containsPoint(new T.Vector2(u, v)), stop.id)
        }
      for (const u of [box.min.x, x, box.max.x])
        for (const v of [box.min.y, y, box.max.y]) {
          const hit = locate({ x: u, y: v, z })
          assert.deepEqual(hit.spatialAddress, p.part.spatialAddress)
          assert.equal(hit.levelIdentifier, p.part.levelIdentifier)
          assert.equal(hit.spaceIdentifier, p.part.spaceIdentifier)
          assert.equal(hit.subspaceIdentifier, p.part.identifier)
        }
      assert.equal(locate({ x, y, z: z + 1 }).subspaceIdentifier, undefined)
    }
  }
  assert.deepEqual(
    codes.sort(),
    [64, 65, 66, 77, 78, 79, 80, 84, 85, 86, 87, 88, 89, 90].map((n) => 'ECO-SUB-0000' + n),
  )
})

for (const detail of [true, false])
  test('Physical floor finishes and addresses agree with detail ' + (detail ? 'on' : 'off'), () => {
    for (const f of targets) {
      const model = placeModel(f.identifier, { detail, roof: !detail, wet: !detail })
      try {
        const z = f.center[2]
        model.root.updateMatrixWorld(true)
        const groups = model.root.children.filter((o) => o.userData.subspaceIdentifier)
        assert.equal(groups.length, subspaceFootprints(f.identifier).length)
        for (const group of groups) {
          const part = requireSubspaceIdentity(group.userData.subspaceIdentifier)
          assert.equal(group.userData.referenceCode, part.referenceCode)
          assert.deepEqual(group.userData.spatialAddress, part.spatialAddress)
          // Probe measured geometry, independently of the rectangle definitions.
          const box = new T.Box3().setFromObject(group)
          const center = box.getCenter(new T.Vector3())
          const size = box.getSize(new T.Vector3())
          assert.ok(size.z > 1 && Math.abs(box.min.z - z + 0.03) < 1e-5)
          function probe(x: number, y: number, inside: boolean) {
            const ray = new T.Raycaster(
              new T.Vector3(x, y, z + 0.015),
              new T.Vector3(0, 0, -1),
              0,
              0.03,
            )
            const hits = ray.intersectObject(model.root, true)
            assert.ok(hits.length > 0, part.name)
            for (const hit of hits) {
              assert.ok(Math.abs(hit.point.z - z) < 1e-5)
              assert.equal(hit.object.parent === group, inside, part.name)
            }
            const at = locate({ x, y, z })
            assert.equal(at.spaceIdentifier, part.spaceIdentifier)
            assert.equal(at.subspaceIdentifier, inside ? part.identifier : undefined)
          }
          probe(center.x, center.y, true)
          for (const sign of [-1, 1])
            for (const offset of [-0.01, 0.01]) {
              probe(center.x + sign * (size.x / 2 + offset), center.y, offset < 0)
              probe(center.x, center.y + sign * (size.y / 2 + offset), offset < 0)
            }
        }
      } finally {
        model.dispose()
      }
    }
  })
