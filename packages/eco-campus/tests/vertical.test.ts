import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Elevator, lobbyX } from '@aesircodeworks/eco-campus/interactions'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates, polar } from '@aesircodeworks/eco-campus/core'
import {
  liftStops,
  normalLayers,
  stairHeight,
  stairRadius,
  stepAngle,
  steps,
  rise,
  lift,
  stair,
} from '@aesircodeworks/eco-campus/spatial'
import { createCampus } from '@aesircodeworks/eco-campus'
import { opening } from '@aesircodeworks/eco-campus/interactions'

test('Each ordered pair of stops supports a call, ride, and exit with matching door pairs', () => {
  const elevator = new Elevator()
  assert.deepEqual(
    liftStops.map((p) => p.id),
    ['L00', 'L01', 'L02', 'L03'],
  )
  assert(!elevator.call(4))
  function settle(lobby: number) {
    let previous = elevator.z,
      frames = 0
    while (elevator.moving) {
      assert(++frames < 1200)
      elevator.tick(1 / 60)
      assert(elevator.door >= 0 && elevator.door <= 1)
      if (elevator.z !== previous && elevator.door > 0) assert.equal(elevator.phase, 'opening')
      if (elevator.phase === 'travel') assert.equal(elevator.door, 0)
      if (elevator.door > 0) assert.equal(elevator.z, plates[elevator.stop].z)
      for (const [i] of plates.entries())
        assert.equal(elevator.openingAt(i), elevator.stop === i ? elevator.door : 0)
      const view = elevator.view(lobby)
      assert.equal(view.z, elevator.aboard ? elevator.z : plates[lobby].z)
      assert(Math.abs(elevator.z - previous) < 0.1)
      previous = elevator.z
    }
  }
  for (let i = 0; i < liftStops.length; i++)
    for (let j = 0; j < liftStops.length; j++) {
      if (i === j) continue
      assert(elevator.call(i))
      assert(!elevator.call(j))
      assert(!elevator.board())
      settle(i)
      assert.equal(elevator.phase, 'open')
      assert.equal(elevator.stop, i)
      assert(!elevator.go(i))
      assert(!elevator.go(4))
      if (j % 2) {
        assert(elevator.board())
        settle(i)
      }
      assert(elevator.go(j))
      assert(!elevator.go(i))
      assert(!elevator.go(4))
      assert(!elevator.leave())
      settle(i)
      assert.equal(elevator.phase, 'inside')
      assert.equal(elevator.z, plates[j].z)
      assert(elevator.aboard)
      assert(elevator.leave())
      settle(j)
      assert.equal(elevator.phase, 'parked')
      assert.equal(elevator.door, 0)
      assert(!elevator.aboard)
      assert.equal(elevator.view(j).x, lobbyX)
    }
})

test('Repeated rides, idle calls, long animation frames and cancelling at a completed stop', () => {
  const e = new Elevator()
  assert(!e.call(6))
  assert(e.call(0))
  e.tick(1.1)
  assert(e.go(3))
  e.tick(5)
  assert.equal(e.phase, 'travel')
  assert(e.z > 0 && e.z < 15)
  e.reset()
  assert.equal(e.z, 0)
  assert(!e.aboard)
  e.call(2)
  e.tick(30)
  e.go(3)
  e.tick(30)
  assert.equal(e.z, 15)
  assert(e.go(1))
  e.tick(30)
  assert.equal(e.z, 5)
  assert(e.aboard)
})

const model = createCampus()
test('The car, inner leaves and individual lobby leaves move in the 3D scene and clear the threshold', () => {
  const { shaft, levels } = model
  const { elevator: e, car } = shaft
  const ray = new T.Raycaster()
  for (let i = 0; i < liftStops.length; i++) {
    e.call(i)
    e.tick(45)
    e.board()
    e.tick(45)
    model.sync('walk', normalLayers, 0, i)
    model.root.updateMatrixWorld(true)
    assert.equal(car.position.z, plates[i].z)
    assert(!car.getObjectByName('RF'))
    assert(!e.go(4))
    const leaf = car.getObjectByName('North leaf')!
    assert(leaf.position.y >= opening / 2)
    for (const [k, level] of levels.slice(0, liftStops.length).entries()) {
      const lobby = level.getObjectByName('lift')!
      assert.equal(lobby.getObjectByName('North leaf')!.position.y, i === k ? leaf.position.y : 0)
      assert(opening >= 1.2)
      assert(
        Math.abs(lobby.getObjectByName('North follower')!.position.y - (i === k ? 0.321 : 0)) <
          0.001,
      )
      for (let n = -30; n <= 30; n++) {
        const y = n / 50
        for (const z of [0.1, 1.3, 2.17]) {
          ray.set(world(lobbyX, y, plates[k].z + z), new T.Vector3(-1, 0, 0))
          ray.far = lobbyX - lift.x
          assert.equal(
            ray.intersectObjects([lobby, car], true).length === 0,
            i === k,
            [i, k, y, z].join(','),
          )
        }
      }
    }
    e.reset()
  }
  model.sync('exploded', normalLayers, 1)
  assert(!car.visible)
  model.frame.state.active = true
  model.sync('assembly', normalLayers, 0)
  assert(!car.visible)
  model.frame.state.active = false
})

test('All 112 tread surfaces match the walking heights, with four full-width half landings', () => {
  model.sync('walk', normalLayers, 0, 0)
  model.root.updateMatrixWorld(true)
  const ray = new T.Raycaster()
  const half = steps / 2
  assert((stepAngle(half) - stepAngle(half - 1)) * stairRadius > 1.3)
  for (const [i, level] of model.levels.entries()) {
    const flight = level.getObjectByName('stair')!
    const deck = flight.getObjectByName('Half landing')
    if (i === 4) {
      assert(!deck)
      continue
    }
    assert(deck)
    for (let j = 0; j < steps; j++) {
      const tread: T.Object3D | undefined =
        j + 1 === half ? deck : flight.getObjectByName('Tread ' + (j + 1))
      assert(tread, `Missing tread ${j + 1} on floor ${i}`)
      for (const r of [stair.inner + 0.21, stairRadius, stair.outer - 0.21]) {
        const a = (stepAngle(j) + stepAngle(j + 1)) * 0.5
        const z = plates[i].z + stairHeight(a)
        if (j + 1 === half) assert.equal(z, plates[i].z + rise / 2)
        ray.set(world(...polar(0, 0, r, a), z + 0.28), new T.Vector3(0, -1, 0))
        assert(Math.abs(ray.intersectObject(tread, false)[0].point.y - z) < 1e-5)
      }
    }
  }
})

test('Looking through openings never displays another storey or replaces the slab', () => {
  const slabs = model.levels.map((l) => l.children[0] as T.Mesh<T.BufferGeometry, T.Material>)
  const original = slabs.map((s) => s.material)
  const view = model.root.getObjectByName('Opening depth')!
  const show = { seeBelow: true, stairStudy: true }
  for (const mode of ['orbit', 'plan'] as const)
    for (const i of [0, 1, 2, 4, 3, 0]) {
      model.sync(mode, normalLayers, 0, i, 0, show)
      assert.equal(view.visible, i > 0)
      for (const [k, level] of model.levels.entries()) {
        assert.equal(level.visible, k === i)
        assert.equal(slabs[k].material, original[k])
        assert(!slabs[k].material.transparent && slabs[k].castShadow)
      }
      if (i) {
        assert.equal(view.getObjectByName('stair')!.position.z, plates[i - 1].z)
        assert.equal(view.getObjectByName('Atrium and stair openings')!.position.z, plates[i].z)
        assert.equal(model.shaft.car.visible, model.shaft.elevator.stop === i)
      }
    }
  for (const name of [
    'Upper landing section',
    'furniture',
    'curtain',
    'lift',
    'figures',
    'overhead',
  ])
    assert(!view.getObjectByName(name))
  model.sync('walk', normalLayers, 0, 4, 0, show)
  assert(!view.visible && model.levels[3].getObjectByName('overhead')!.visible)
  model.services.set('all')
  model.sync('plan', normalLayers, 0, 3, 0, show)
  assert(!view.visible)
  model.services.set('off')
  for (const mode of ['exploded', 'campus', 'orbit'] as const) {
    model.sync(mode, normalLayers, 0, 2, 0, { seeBelow: mode !== 'orbit' })
    assert(!view.visible)
    slabs.forEach((slab, k) => assert.equal(slab.material, original[k]))
  }
})

test('The stencil covers only the atrium and stair cuts, including at oblique angles', () => {
  const view = model.root.getObjectByName('Opening depth')!
  const mask = view.getObjectByName('Atrium and stair openings') as T.Mesh<
    T.BufferGeometry,
    T.Material
  >
  view.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || obj === mask) return
    assert(!obj.castShadow && obj.material.stencilWrite)
    assert.equal(obj.material.stencilFunc, T.EqualStencilFunc)
    assert.equal(obj.material.stencilRef, mask.material.stencilRef)
  })
  for (const [i, plate] of plates.entries()) {
    if (!i) continue
    model.sync('orbit', normalLayers, 0, i, 0, { seeBelow: true })
    model.root.updateMatrixWorld(true)
    for (const dir of [new T.Vector3(0, -1, 0), new T.Vector3(3, -1, -2).normalize()]) {
      for (const r of [
        0,
        plate.opening_radius - 0.02,
        8.2,
        stair.inner + 0.02,
        stairRadius,
        stair.outer - 0.02,
        10.6,
        12,
        24,
      ]) {
        for (const a of [
          -1,
          stair.start - 0.01,
          stair.start + 0.01,
          0,
          stair.end - 0.01,
          stair.end + 0.01,
          Math.PI,
        ]) {
          const origin = world(...polar(0, 0, r, a), plate.z).addScaledVector(dir, -40)
          const ray = new T.Raycaster(origin, dir)
          const inside =
            r < plate.opening_radius ||
            (r > stair.inner && r < stair.outer && a > stair.start && a < stair.end)
          assert.equal(ray.intersectObject(mask, false).length > 0, inside, [i, r, a].join(','))
        }
      }
    }
  }
})
