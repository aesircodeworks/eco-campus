import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Mesh, PointLight, Triangle, Vector3 } from 'three'
import {
  createDomeRig,
  createPresentationDome,
  domeAudience,
  domeEquipment,
  domeImage,
  domeProbe,
  domeSamples,
  domeScenes,
  studyDomePresentation,
} from '../src/destination/index.js'

test('P12.3 · keep both image surfaces and all three occupied arrangements registered', () => {
  assert.ok(Math.abs(domeImage.shell - 9.68) < 1e-9)
  assert.equal(domeImage.floor, 2.19)
  for (const { surface, at } of domeSamples) {
    if (surface === 'floor') {
      assert.equal(at[2], domeImage.height)
      assert.ok(Math.hypot(at[0], at[1]) < domeImage.floor)
    } else {
      assert.ok(Math.abs(Math.hypot(...at) - domeImage.shell) < 1e-9)
      assert.ok(at[2] > domeImage.shell * domeImage.spring)
    }
  }
  for (const layout of ['banks', 'accessible', 'standing'] as const) {
    const group = domeAudience(layout)
    assert.equal(group.people.length, 14)
    assert.equal(group.parked.length, layout === 'banks' ? 0 : layout === 'accessible' ? 1 : 12)
    assert.equal(group.people.filter((p) => p.kind === 'host').length, 2)
    assert.equal(group.people.filter((p) => p.kind === 'device').length, layout === 'banks' ? 0 : 1)
    assert.equal(group.people.filter((p) => p.sitting).length, layout === 'standing' ? 1 : 12)
  }
})

test('P12.3 · separate observer occlusion from shadows, direct sound and daylight', () => {
  const rows = studyDomePresentation()
  assert.equal(rows.length, 42)
  assert.equal(new Set(rows.map((r) => r.layout + '/' + r.id)).size, 42)
  for (const o of rows) {
    assert.equal(
      o.eye[2],
      o.kind === 'host' || (o.layout === 'standing' && o.kind !== 'device') ? 1.62 : 1.24,
    )
    assert.equal(o.rays.length, 9)
    for (const r of o.rays) {
      assert.ok(r.beams.length > 0)
      assert.ok(!r.hits.some((h) => h.part === o.id))
      assert.ok([r, ...r.beams].every((p) => p.hits.every((h) => h.part !== 'Foliage')))
      if (r.sample.surface === 'shell') {
        assert.deepEqual(r.hits, [])
        assert.ok(r.beams.every((b) => b.hits.length === 0))
      }
    }
    assert.ok(o.speakers.length >= 5)
    assert.ok(o.sound && o.sound.extra > 0)
    const [speaker] = o.speakers
    const d = new Vector3(...speaker.at).distanceTo(new Vector3(...o.eye))
    assert.ok(Math.abs(o.sound.direct - d) < 1e-9)
    assert.ok(o.fan.distance > 0)
    const upper = o.rays.find((r) => r.sample.name === 'Upper river')!
    assert.ok(upper.beams.some((b) => b.hits.some((h) => h.part === 'H1')))
    assert.equal(
      upper.beams.every((b) => b.hits.length > 0),
      o.layout === 'standing',
    )
    for (const side of ['West bank', 'East bank']) {
      const bank = o.rays.find((r) => r.sample.name === side)!
      assert.ok(
        bank.beams.every((b) =>
          b.hits.some((h) => h.part === (side === 'West bank' ? 'H1' : 'H2')),
        ),
      )
    }
  }
  const rays = rows.flatMap((o) => o.rays)
  assert.equal(rays.filter((r) => !r.hits.length).length, 294)
  assert.equal(
    rays.filter((r) => !r.hits.length && r.beams.some((b) => !b.hits.length)).length,
    275,
  )
  assert.ok(rays.some((r) => r.sunGlare))
  assert.ok(rays.some((r) => r.glare.some((p) => p.kind === 'floor')))
})

test('P12.3 · scheduled parts stay under the image and clear of the walk and existing fronds', () => {
  const dome = createPresentationDome()
  const rig = createDomeRig()
  try {
    const leaf = (dome.root.getObjectByName('B07 / Fronds') as Mesh).geometry.getAttribute(
      'position',
    )
    const triangles: Triangle[] = []
    for (let i = 0; i < leaf.count; i += 3) {
      const p = (j: number) => new Vector3().fromBufferAttribute(leaf, i + j)
      const t = new Triangle(p(0), p(1), p(2))
      if (Math.max(t.a.z, t.b.z, t.c.z) > domeProbe.height) triangles.push(t)
    }
    assert.ok(triangles.length > 0)
    assert.equal(new Set(domeEquipment.map((p) => p.id)).size, domeEquipment.length)
    assert.equal(rig.root.children.length, domeEquipment.length)
    rig.root.updateMatrixWorld()
    for (const part of domeEquipment) {
      const group = rig.root.getObjectByName(part.id)!
      assert.deepEqual(group.position.toArray(), part.at)
      const box = new Box3().setFromObject(group)
      assert.ok(box.min.z > domeProbe.height, part.id)
      assert.ok(box.max.z < domeImage.shell * domeImage.spring, part.id)
      const inverse = group.matrixWorld.clone().invert()
      const bounds = new Box3()
      for (const mesh of group.children)
        if (mesh instanceof Mesh) {
          mesh.geometry.computeBoundingBox()
          bounds.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix))
        }
      for (const t of triangles) {
        const local = t.clone()
        for (const v of [local.a, local.b, local.c]) v.applyMatrix4(inverse)
        assert.ok(!bounds.intersectsTriangle(local), part.id)
      }
    }
    for (const scene of ['daylight', 'presentation', 'cleaning', 'loss'] as const) {
      rig.setScene(scene)
      const active: number[] = []
      rig.root.traverse((m) => {
        if (m instanceof PointLight && m.intensity > 0) active.push(m.intensity)
      })
      assert.equal(active.length, scene === 'cleaning' ? 8 : 2)
      assert.equal(domeScenes[scene].film, scene === 'presentation')
      assert.equal(domeScenes[scene].sound, scene === 'presentation')
    }
  } finally {
    rig.dispose()
    dome.dispose()
  }
})
