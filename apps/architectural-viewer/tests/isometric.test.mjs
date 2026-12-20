import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Matrix4, Box3, InstancedMesh, Vector3 } from 'three'
import { spatialIdentities, resolveSpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { activeBuild, modelRevision } from '../scripts/page-release.ts'
import { pageRegister } from '../src/pages/register.ts'
import { defaultResolver } from '../src/pages/release.ts'
import { architecture } from '../src/pages/geometry.ts'
import { isometricCamera, measure } from '../src/pages/isometric.ts'

const entity = (code) => resolveSpatialIdentity('ECO-' + code)
const stamp = activeBuild()

test('a reused package build matches a clean build after modules and JSON imports change', (t) => {
  const base = mkdtempSync(join(tmpdir(), 'eco-campus-revision-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  function write(path, text) {
    const file = join(base, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  const code = "import data from '../../assets/active.json' with { type: 'json' }"
  write('package.json', '{}')
  write('src/core/model.ts', code)
  write('assets/active.json', '{}')
  write('dist/src/core/model.js', code)
  write('dist/assets/active.json', '{}')
  const clean = modelRevision(base)

  // A previous branch also compiled old.ts and copied a now unused asset.
  write('dist/src/core/old.js', "import '../../assets/old.json'")
  write('dist/assets/old.json', '{}')
  write('assets/unused.json', '{}')
  write('dist/assets/unused.json', '{}')
  write('src/core/only-types.d.ts', 'export type T = string')
  assert.equal(modelRevision(base), clean)

  write('dist/assets/active.json', '{"changed":true}')
  assert.notEqual(modelRevision(base), clean)
  write('dist/assets/active.json', '{}')
  write('dist/src/core/model.js', code + '\nexport { data }')
  assert.notEqual(modelRevision(base), clean)
})

test('the measured build supports all 388 Isometric SE defaults and variable angles', () => {
  const resolver = defaultResolver(stamp)
  for (const page of pageRegister.pages) {
    const id = page.entityIdentifier
    const short = resolver.resolveURL('/e/' + spatialIdentities[id].referenceCode)
    const exact = resolver.resolveAddress({ version: 1, view: pageRegister.defaultView(page).view })
    assert.equal(
      short.assessment.status,
      'valid',
      short.entity.referenceCode + ' must have verified evidence',
    )
    assert.equal(exact.assessment.status, 'valid')
    assert.deepEqual(short.view, exact.view)
    assert.equal(resolver.resolveURL(exact.canonicalURL).assessment.status, 'valid')
    const custom = structuredClone(exact.address)
    custom.view.representation.observerInclinationDeg = 35.26438968
    assert.equal(resolver.resolveAddress(custom).assessment.status, 'valid')
    custom.view.representation.focus = { frame: 'EC-LOCAL', unit: 'm', x: 0, y: 0, z: 0 }
    assert.equal(resolver.resolveAddress(custom).assessment.status, 'unsupported')
  }
  for (const key of ['applicationBuild', 'modelRevision', 'renderingConfiguration', 'evidenceId']) {
    const stale = defaultResolver({ ...stamp, [key]: 'different' })
    assert.equal(stale.resolveURL('/e/ECO-FAC-000007').assessment.status, 'unverified')
  }
})

test('B07 retains its yaw and translation, and the platform excludes the seating and shell', () => {
  const dome = entity('FAC-000007')
  const model = architecture(dome)
  try {
    const select = (code) => model.select(entity(code).identifier)
    const shell = select('FAC-000007')
    const level = select('LVL-000012')
    const auditorium = select('SPC-000090')
    const platform = select('SUB-000049')
    assert.equal(select('FAC-000001').length, 0)
    assert.ok(shell.some((p) => p.mesh.name === 'B07 / Glazing'))
    assert.ok(level.every((p) => p.mesh.name !== 'B07 / Glazing'))
    assert.ok(level.length > auditorium.length && auditorium.length > platform.length)
    assert.equal(platform.length, 1)
    const { bounds } = measure(platform)
    const center = bounds.getCenter(new Vector3())
    assert.ok(center.distanceTo(new Vector3(36, 0.004, -27)) < 1e-5)
    assert.ok(Math.abs(bounds.getSize(new Vector3()).x - 4.5) < 0.005)
    assert.ok(Math.abs(platform[0].mesh.matrixWorld.elements[2]) > 0.5)
  } finally {
    model.dispose()
  }
})

// Independent projection of the actual indexed vertex stream including each
// instance. A screen-space fit cannot be inferred from the model's envelope.
function projected(parts, camera) {
  const result = new Box3(),
    point = new Vector3()
  const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  const transform = new Matrix4()
  for (const { mesh } of parts) {
    const {
      index,
      attributes: { position },
      drawRange,
    } = mesh.geometry
    const end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count)
    for (let n = 0; n < (mesh instanceof InstancedMesh ? mesh.count : 1); n++) {
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(n, transform)
        transform.premultiply(mesh.matrixWorld)
      } else transform.copy(mesh.matrixWorld)
      transform.premultiply(vp)
      for (let i = drawRange.start; i < end; i++) {
        point.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(transform)
        result.expandByPoint(point)
      }
    }
  }
  return result
}

test('the six Dome ranks, then every Page, frame only owned geometry on phones and desktops', () => {
  const model = architecture()
  try {
    const first = entity('SUB-000049').spatialAddress
    const keys = new Set([...first, ...Object.keys(spatialIdentities)])
    assert.equal(keys.size, 388)
    for (const id of keys) {
      const subject = spatialIdentities[id]
      const parts = model.select(id)
      assert.ok(parts.length, subject.referenceCode)
      assert.ok(parts.every((p) => p.owner.spatialAddress.includes(id)))
      if (subject.spatialAddress.length === 4)
        assert.ok(parts.every((p) => !p.plate || p.plate === id))
      const extent = measure(parts)
      assert.ok(extent, subject.referenceCode)
      for (const [width, height] of [
        [320, 568],
        [1366, 650],
      ]) {
        const camera = isometricCamera(extent, width, height)
        assert.ok(
          camera.getWorldDirection(new Vector3()).distanceTo(new Vector3(-1, -1, -1).normalize()) <
            1e-10,
        )
        const box = projected(parts, camera)
        const size = box.getSize(new Vector3())
        assert.ok(box.min.z > -1 && box.max.z < 1, subject.referenceCode)
        assert.ok(
          box.getCenter(new Vector3()).length() < 1e-4,
          subject.referenceCode + ' off center',
        )
        assert.ok(
          Math.abs(Math.max(size.x, size.y) - 2 / 1.12) < 1e-4,
          subject.referenceCode + ' poor fit',
        )
      }
    }
    const stair = model.select(entity('SPC-000014').identifier)
    assert.equal(new Set(stair.map((p) => p.plate)).size, 4)
    assert.ok(measure(stair).bounds.max.y > 19)
    const ground = model.select(entity('LVL-000001').identifier)
    assert.ok(measure(ground).bounds.max.y < 7)
    assert.ok(
      ground.every((p) => p.plate === undefined || p.plate === entity('LVL-000001').identifier),
    )
  } finally {
    model.dispose()
  }
})
