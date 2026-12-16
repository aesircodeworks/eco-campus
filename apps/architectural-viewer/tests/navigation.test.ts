import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { navigation } from '../src/navigation/navigation'
import { collisionMap } from '@aesircodeworks/eco-campus/spatial'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, site } from '@aesircodeworks/eco-campus/core'

function viewer(width = 1440, height = 826, reduced = false) {
  const root = new EventTarget()
  const canvas = Object.assign(new EventTarget(), {
    style: {},
    ownerDocument: root,
    getRootNode: () => root,
    clientWidth: width,
    clientHeight: height,
  }) as unknown as HTMLCanvasElement
  Object.assign(globalThis, { window: root, matchMedia: () => ({ matches: reduced }) })
  const nav = navigation(canvas, () => {}, collisionMap())
  nav.resize(width, height)
  return nav
}

test('Reset, Plan and Isometric center the tree in the usable view from every starting floor', () => {
  for (const [w, h, left, right] of [
    [1440, 826, 264, 69],
    [1024, 694, 264, 270],
    [390, 780, 0, 0],
  ]) {
    const nav = viewer(w, h, true)
    nav.resize(w, h, { left, right })
    function centered() {
      const plate = plates[nav.level]
      assert.deepEqual(plate.opening_center, site.tree.center)
      const axis = world(plate.opening_center[0], plate.opening_center[1], plate.z)
      assert.ok(nav.controls.target.distanceTo(axis) < 1e-8)
      nav.ortho.updateMatrixWorld()
      const point = axis.project(nav.ortho)
      assert.ok(Math.abs(point.x * w - (left - right)) < 1e-6)
      assert.ok(Math.abs(point.y * h) < 1e-6)
    }
    for (const i of [1, 2, 0, 3, 4]) {
      nav.choose(i)
      for (const mode of ['orbit', 'plan'] as const) {
        nav.set(mode)
        centered()
        nav.home(false)
        centered()
        nav.choose((i + 1) % plates.length)
        centered()
        nav.choose(i)
      }
      nav.iso()
      centered()
    }
    nav.set('campus')
    assert.ok(!nav.ortho.view?.enabled)
    nav.controls.dispose()
  }
})

test('Changing floors keeps the orbit, pan and projected scale across different plate sizes and offsets', () => {
  const nav = viewer()
  nav.resize(1440, 826, { left: 264, right: 69 })
  const { ortho, controls } = nav
  for (const mode of ['orbit', 'plan'] as const) {
    nav.set(mode)
    nav.home(false)
    controls.target.set(-5, 1.75, 3)
    ortho.position
      .setFromSphericalCoords(289, mode === 'orbit' ? 1.1 : 1e-5, -0.78)
      .add(controls.target)
    nav.zoom(2.43)
    const target = controls.target.clone(),
      eye = ortho.position.clone()
    const zoom = ortho.zoom,
      heading = nav.northAngle(),
      scale = nav.pixelsPerMeter
    const project = (z: number) => {
      ortho.updateMatrixWorld()
      return world(-12, 0, z).project(ortho)
    }
    const lift = project(0)
    for (const i of [1, 2, 3, 4, 1, 0]) {
      nav.choose(i)
      const offset = new Vector3(0, plates[i].z, 0)
      assert.ok(controls.target.distanceTo(target.clone().add(offset)) < 1e-8)
      assert.ok(ortho.position.distanceTo(eye.clone().add(offset)) < 1e-8)
      assert.ok(Math.abs(nav.northAngle() - heading) < 1e-8)
      assert.equal(ortho.zoom, zoom)
      assert.equal(nav.pixelsPerMeter, scale)
      assert.ok(project(plates[i].z).distanceTo(lift) < 1e-8)
    }
    nav.choose(3)
    nav.home(false)
    assert.equal(ortho.zoom, 44 / 32)
    nav.choose(0)
  }
  controls.dispose()
})
