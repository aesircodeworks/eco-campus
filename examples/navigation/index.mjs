import { createCampus } from '@aesircodeworks/eco-campus'
import assert from 'node:assert/strict'

const campus = createCampus({ people: false })
try {
  const { position, heading } = campus.spawns.get('south-entrance')
  const mesh = campus.navigation.build()
  const [{ entity }] = campus.nearby(position)
  assert.equal(entity.id, 'E01')
  assert.ok(campus.interact(entity.id, 'open'))
  campus.update(1)
  const feet = campus.spatial.move(position, 3 * Math.cos(heading), 3 * Math.sin(heading))
  assert.equal(campus.spatial.locate(feet).building, 'B01')
  const lobby = campus.entities.get('lift:L00')
  assert.equal(mesh.at(feet).region, mesh.at(lobby.position).region)
  const ride = mesh.available({ stepFree: true }).find((l) => l.id === 'lift:L00:L03')
  assert.ok(ride)
  // The host moves to ride.entry and owns the passenger camera.
  campus.interact('lift:L00', 'call')
  campus.update(2)
  assert.ok(campus.interact('lift:L00', 'board'))
  campus.update(3)
  assert.ok(campus.interact('lift:L03', 'go'))
  campus.update(12)
  assert.equal(campus.elevator.floor, 'L03')
  campus.interact('lift:L03', 'leave')
  campus.update(3)
  const stairs = campus.entities.get('stairs:L03:up')
  assert.equal(mesh.at(ride.exit).region, mesh.at(stairs.position).region)
  const roofLinks = mesh.available().filter(({ from, to }) =>
    [from, to].some((index) => mesh.polygons[index].floor === 'RF'),
  )
  assert.ok(roofLinks.some((link) => link.kind === 'stairs'))
  assert.ok(!roofLinks.some((link) => link.kind === 'elevator'))
  console.log('South entrance to L03 and the roof stair', stairs.position)
} finally {
  campus.dispose()
}
