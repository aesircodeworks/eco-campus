import { architecturalLighting } from '@aesircodeworks/eco-campus/systems/lighting'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three'
import { createCampus, modelRevision } from '@aesircodeworks/eco-campus'
import { createCampus as createThreeCampus } from '@aesircodeworks/eco-campus/three'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'

test('Public factory creates a ready campus without a renderer or a browser', () => {
  assert.equal(createCampus, createThreeCampus)
  assert.equal(modelRevision, 'P03.11')
  const model = createCampus({ dome: true, people: false })
  assert.ok(model.root instanceof Group)
  assert.equal(model.dome.visible, true)
  assert.equal(model.people.visible, false)
  assert.equal(model.levels.length, 5)
  assert.equal(model.layout.zones.length, 70)
  assert.deepEqual(
    model.levels.map((l) => l.name),
    ['L00', 'L01', 'L02', 'L03', 'RF'],
  )
  assert.equal(model.doors.size, 24)
  assert.throws(() => model.update(-1), RangeError)
  assert.throws(() => model.update(NaN), RangeError)
  model.dispose()
})

test('Independent hosts can walk through E01 and operate doors and lift by ID', () => {
  const m = createCampus()
  const door = m.doors.get('E01')!
  const feet = { x: 0.0576, y: -22, z: 0 }
  m.layout.advance(feet, 0, 3, normalLayers)
  assert.ok(feet.y < -20.5)
  door.open()
  m.update(1)
  assert.equal(door.state, 'Open')
  m.layout.advance(feet, 0, 2, normalLayers)
  assert.ok(feet.y > -20)
  door.close()
  m.update(2)
  assert.equal(door.state, 'Closed')
  assert.equal(m.elevator.call('RF'), false)
  assert.equal(m.elevator.call('L00'), true)
  m.update(2)
  assert.equal(m.elevator.go('RF'), false)
  assert.equal(m.elevator.go('L03'), true)
  m.update(12)
  assert.equal(m.elevator.floor, 'L03')
  assert.equal(m.shaft.car.position.z, 15)
  assert.ok(m.elevator.leave())
  m.update(3)
  assert.equal(m.elevator.phase, 'parked')
  m.dispose()
})

test('Disposal detaches only this campus and preserves host resources', () => {
  const a = createCampus()
  const b = createCampus()
  const scene = new Scene()
  scene.add(a.root, b.root)
  const other = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
  a.root.add(other)
  let disposed = false
  other.geometry.addEventListener('dispose', () => (disposed = true))
  a.doors.get('E08')!.open()
  a.update(1)
  assert.equal(b.doors.get('E08')!.state, 'Closed')
  a.dispose()
  a.dispose()
  assert.equal(disposed, false)
  assert.equal(a.root.parent, null)
  assert.equal(b.root.parent, scene)
  assert.ok(b.elevator.call('L01'))
  b.update(6)
  assert.equal(b.elevator.floor, 'L01')
  b.dispose()
  other.geometry.dispose()
  other.material.dispose()
})

test('The actual studio floor masks the atrium after lighting creates its materials', () => {
  const model = createCampus()
  const lights = architecturalLighting(model)
  const floor = model.root.getObjectByName('Studio floor') as Mesh
  for (const seeBelow of [true, false]) {
    model.sync('plan', normalLayers, 0, 4, 0, { seeBelow })
    assert.equal((floor.material as MeshBasicMaterial).stencilWrite, seeBelow)
    assert.equal(model.root.getObjectByName('Opening depth')?.visible, seeBelow)
    assert.deepEqual(
      model.levels.map((level) => level.visible),
      [false, false, false, false, true],
    )
  }
  lights.dispose()
  model.dispose()
})
