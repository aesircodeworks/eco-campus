import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { levelsForFacility, resolveSpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { bearing, explodedLevels } from '@aesircodeworks/eco-campus/view'
import { orientation, poseFor, scenePoint, viewCamera } from '../src/pages/camera.ts'
import { architecture } from '../src/pages/geometry.ts'
import { measure } from '../src/pages/isometric.ts'
import { presentation } from '../src/pages/presentation.ts'
import { viewChoices } from '../src/pages/views.ts'
import { startWalk, viewingVisit, walkBuilding } from '../src/pages/walk.ts'

const entity = (code) => resolveSpatialIdentity('ECO-' + code)
const options = (code) => viewChoices(entity(code).identifier)

test('Dome stations use EC-LOCAL, 76° vertical FOV and the correct two plan orientations', () => {
  const dome = entity('FAC-000007')
  const model = architecture(dome)
  try {
    const parts = model.select(dome.identifier)
    const cameras = []
    const plans = []
    for (const { view: { representation: r } } of viewChoices(dome.identifier)) {
      const pose = poseFor(r)
      const extent = measure(parts, orientation(r, pose.angles))
      const camera = viewCamera(r, extent, pose, 393, 420)
      if (r.kind === 'perspective') {
        assert.equal(camera.fov, 76)
        assert.deepEqual(camera.position.toArray(), [r.viewpoint.x, r.viewpoint.z, -r.viewpoint.y])
        const point = scenePoint(r.focus).project(camera)
        assert.ok(Math.hypot(point.x, point.y) < 1e-10)
        cameras.push(camera.position.toArray().join())
      } else if (r.kind === 'plan') {
        const [x, y] = bearing(r.upAzimuthDeg)
        const north = extent.focus.clone().add(new Vector3(x, 0, -y)).project(camera)
        assert.ok(north.y > 0 && Math.abs(north.x) < 1e-10)
        assert.ok(camera.getWorldDirection(new Vector3()).y < -0.999999)
        plans.push(r.upAzimuthDeg)
      }
    }
    assert.equal(new Set(cameras).size, 3)
    assert.deepEqual(plans, [0, 53.13010235415598])
  } finally { model.dispose() }
})

test('exploded display offsets move each Level exactly once and leave physical geometry intact', () => {
  for (const code of ['FAC-000001', 'FAC-000006']) {
    const building = entity(code)
    const model = architecture(building)
    const parts = model.select(building.identifier)
    const { view } = options(code).find((c) => c.name === 'Exploded')
    const matrices = new Map(parts.map((p) => [p.mesh, p.mesh.matrixWorld.clone()]))
    const display = presentation(parts, view)
    try {
      const levels = explodedLevels(building.identifier, 8)
      assert.equal(levels.length, code === 'FAC-000001' ? 5 : 2)
      const physical = parts.filter((p) => p.plate || p.owner.spatialAddress[3])
      assert.equal(display.parts.length, physical.length)
      for (const [i, { mesh, plate, owner }] of display.parts.entries()) {
        const original = physical[i].mesh
        const index = levels.findIndex((l) => l.identifier === (plate ?? owner.spatialAddress[3]))
        assert.ok(index >= 0)
        const expected = matrices.get(original).clone()
        expected.elements[13] += index * 8
        assert.deepEqual(mesh.matrixWorld, expected)
      }
      for (const [mesh, matrix] of matrices) assert.deepEqual(mesh.matrixWorld, matrix)
    } finally {
      display.dispose()
      model.dispose()
    }
  }
})

test('Level 2 cut retains the floor, clips intersecting triangles and traces 11.2 m', () => {
  const level = entity('LVL-000003')
  const model = architecture(level)
  const parts = model.select(level.identifier)
  const { view } = options('LVL-000003').find((item) => item.name.startsWith('Cut'))
  const display = presentation(parts, view)
  try {
    assert.ok(measure(parts).bounds.max.y > 11.2)
    const { bounds } = measure(display.parts)
    assert.ok(bounds.min.y < 10.1)
    assert.ok(Math.abs(bounds.max.y - 11.2) < 1e-6)
    const edges = display.edges.geometry.getAttribute('position')
    assert.ok(edges.count > 20)
    for (let i = 0; i < edges.count; i++) assert.ok(Math.abs(edges.getY(i) - 11.2) < 1e-6)
  } finally {
    display.dispose()
    model.dispose()
  }
})

test('the Level 2 cut excludes terrace door hit planes and keeps the original glazing', () => {
  const level = entity('LVL-000003')
  const model = architecture(level)
  const { view } = options('LVL-000003').find((item) => item.name.startsWith('Cut'))
  try {
    const parts = model.select(level.identifier)
    const hidden = parts.filter(({ mesh }) => mesh.material.visible === false)
    assert.deepEqual(hidden.map(({ mesh }) => mesh.parent.name).sort(), ['D21', 'D22', 'D23'])
    const hitPlanes = presentation(hidden, view)
    try {
      assert.equal(hitPlanes.parts.length, 0)
      assert.equal(hitPlanes.edges.geometry.getAttribute('position').count, 0)
    } finally { hitPlanes.dispose() }

    const panes = parts.filter(({ mesh }) => mesh.parent.name === 'glass' && mesh.material.transparent)
    const materials = new Set(panes.map(({ mesh }) => mesh.material))
    const glass = presentation(panes, view)
    try {
      assert.ok(glass.parts.length > 0)
      assert.ok(glass.edges.geometry.getAttribute('position').count > 0)
      for (const { mesh } of glass.parts) {
        assert.ok(materials.has(mesh.material))
        assert.ok(mesh.material.opacity < 1 && !mesh.material.depthWrite)
      }
    } finally { glass.dispose() }
  } finally { model.dispose() }
})

test('a cut respects hidden groups and the draw range of a multi-material mesh', () => {
  const { view } = options('LVL-000003').find((item) => item.name.startsWith('Cut'))
  const geometry = new BoxGeometry(2, 2, 2)
  const hidden = new MeshBasicMaterial({ visible: false })
  const glass = new MeshBasicMaterial({ transparent: true, opacity: 0.4 })
  // Draw the +X and -X faces only. Hide -X and exclude the four remaining faces.
  geometry.setDrawRange(0, 12)
  const mesh = new Mesh(geometry, [glass, hidden, glass, glass, glass, glass])
  mesh.position.y = 11.2
  mesh.updateMatrixWorld()
  const display = presentation([{ mesh, owner: entity('LVL-000003') }], view)
  try {
    assert.equal(display.parts.length, 1)
    assert.equal(display.parts[0].mesh.material, glass)
    const lines = display.edges.geometry.getAttribute('position')
    assert.equal(lines.count, 4)
    for (let i = 0; i < lines.count; i++) assert.equal(lines.getX(i), 1)
  } finally {
    display.dispose()
    geometry.dispose()
    hidden.dispose()
    glass.dispose()
  }
})

test('all five walking starts use real arrival Regions and enforce physical and policy limits', () => {
  const { model, mesh } = walkBuilding()
  try {
    const levels = levelsForFacility(entity('FAC-000001').identifier)
    for (const level of levels) {
      const request = viewingVisit()
      const r = viewChoices(level.identifier).find((c) => c.name === 'Walkthrough').view.representation
      const walk = startWalk(model, mesh, r, request)
      assert.ok(walk, level.name)
      const start = walk.feet
      assert.equal(mesh.at(start).floor, level.legacyKey)
      assert.ok(model.physics.clear(start, mesh.body))
      assert.ok(mesh.links.some((link) => ['stairs', 'elevator'].includes(link.kind) &&
        [link.entry, link.exit].includes(start)))
      assert.ok(Math.abs(walk.camera(600, 400).position.y - level.elevationM - 1.62) < 1e-6)
      let moved = false
      for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        walk.reset()
        walk.move(x * 0.4, y * 0.4)
        moved ||= Math.hypot(walk.feet.x - start.x, walk.feet.y - start.y) > 0.05
        walk.move(x * 48, y * 48)
        assert.equal(walk.feet.z, start.z)
        assert.ok(model.physics.clear(walk.feet, mesh.body))
        assert.ok(Math.hypot(walk.feet.x, walk.feet.y) < 30)
      }
      assert.ok(moved, level.name)
      assert.equal(startWalk(model, mesh, r, { ...request, blocked: new Set([level.identifier]) }), undefined)
      assert.equal(startWalk(model, mesh, r, { ...request, role: 'visitor' }), undefined)
      if (level.legacyKey === 'RF') {
        assert.equal(startWalk(model, mesh, r, { ...request, stepFree: true }), undefined)
        assert.equal(startWalk(model, mesh, r, { ...request, wet: true }), undefined)
      }
    }
  } finally { model.dispose() }
})
