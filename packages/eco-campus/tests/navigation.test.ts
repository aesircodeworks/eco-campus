import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCampus } from '@aesircodeworks/eco-campus'
import { plates } from '@aesircodeworks/eco-campus/core'
import type { NavigationMesh, Transition } from '@aesircodeworks/eco-campus/navigation'

// Test reachability only. Hosts decide routes, movement and who occupies a link.
function connected(mesh: NavigationMesh, root: number, links: Transition[]) {
  const seen = new Set([root])
  for (const region of seen)
    for (const l of links) {
      const a = mesh.polygons[l.from].region,
        b = mesh.polygons[l.to].region
      if (a === region) seen.add(b)
      if (b === region) seen.add(a)
    }
  return seen
}
function checkDestinations(
  c: ReturnType<typeof createCampus>,
  mesh: NavigationMesh,
  requireAccess = true,
) {
  assert.equal(mesh.destinations.length, 70)
  assert.equal(new Set(mesh.destinations.map((d) => d.spaceIdentifier)).size, 70)
  for (const d of mesh.destinations) {
    const zone = c.layout.zones.find((z) => z.id === d.id)!
    assert.deepEqual(d.target, { x: zone.eye[0], y: zone.eye[1], z: zone.z })
    if (requireAccess) assert.ok(d.access, d.referenceCode)
    for (const point of d.access ? [d.target, d.access.position] : [d.target]) {
      const hit = c.spatial.locate(point)
      assert.equal(hit.spaceIdentifier, d.spaceIdentifier, d.referenceCode)
      assert.equal(hit.levelIdentifier, d.levelIdentifier, d.referenceCode)
      assert.equal(hit.subspaceIdentifier, undefined, d.referenceCode)
      assert.equal(hit.zone, d.id, d.referenceCode)
      assert.ok(c.physics.clear(point, mesh.body, true), d.referenceCode)
    }
    if (d.access) assert.equal(mesh.at(d.access.position)?.id, d.access.polygon)
  }
}
test('The 70 walking targets and mesh approaches resolve to their own Spaces in the safety layout', () => {
  const c = createCampus({ people: false }, { safetyStudy: true })
  try {
    const mesh = c.navigation.build()
    checkDestinations(c, mesh)
    for (const gate of ['south-entrance', 'north-entrance']) {
      const start = mesh.at(c.spawns.get(gate)!.position)!
      const all = connected(mesh, start.region, mesh.available({ allowClosedDoors: true }))
      for (const d of mesh.destinations)
        assert.ok(all.has(mesh.polygons[d.access!.polygon].region), d.referenceCode)
    }
  } finally {
    c.dispose()
  }
})
test('P03.11 doors, stairs, stops and all 70 destination anchors are linked', () => {
  const c = createCampus()
  try {
    const m = c.navigation.build()
    // A rotated obstacle clips the top edge while all four corners and the centre pass.
    for (const [x, y] of [
      [-6.25, -16.5],
      [-6, -16.5],
      [-6.25, -16.25],
      [-6, -16.25],
      [-6.125, -16.375],
    ])
      assert.ok(c.physics.clear({ x, y, z: 0 }, m.body, true))
    const clipped = { x: -6.175, y: -16.255, z: 0 }
    assert.equal(c.physics.clear(clipped, m.body, true), false)
    assert.equal(m.at(clipped), undefined)
    assert.ok(
      m.polygons.every(
        (p) =>
          p.floor !== 'L00' ||
          clipped.x < p.min.x ||
          clipped.x >= p.max.x ||
          clipped.y < p.min.y ||
          clipped.y >= p.max.y,
      ),
    )
    const entrance = m.at(c.spawns.get('south-entrance')!.position)!
    const lobby = m.at(c.entities.get('lift:L00')!.position)!
    const roof = m.at(c.entities.get('stairs:RF:down')!.position)!
    assert.equal(m.at({ x: 0, y: 0, z: 5 }), undefined)
    assert.equal(m.links.filter((l) => l.kind === 'door').length, 24)
    assert.equal(m.links.filter((l) => l.kind === 'stairs').length, 4)
    assert.equal(m.links.filter((l) => l.kind === 'elevator').length, 6)
    assert.ok(!connected(m, entrance.region, m.available()).has(lobby.region))
    c.interact('E01', 'open')
    c.update(1)
    const stepFree = connected(m, entrance.region, m.available({ stepFree: true }))
    assert.ok(stepFree.has(m.at(c.entities.get('lift:L03')!.position)!.region))
    assert.ok(!stepFree.has(roof.region))
    assert.ok(connected(m, entrance.region, m.available()).has(roof.region))
    c.interact('E01', 'close')
    c.update(2)
    assert.ok(!m.available().some((l) => l.id === 'E01'))
    const all = connected(m, entrance.region, m.available({ allowClosedDoors: true }))
    checkDestinations(c, m)
    for (const d of m.destinations)
      assert.ok(d.access && all.has(m.polygons[d.access.polygon].region), d.id)
    for (const p of m.polygons)
      for (const n of p.neighbors) {
        assert.equal(m.polygons[n].region, p.region)
        assert.ok(m.polygons[n].neighbors.includes(p.id))
      }
    const room = c.entities.get('zone-54')!
    assert.equal(c.navigation.occupancy([room.position, room.position]).get(room.id), 2)
    assert.equal(c.navigation.occupancy([]).get(room.id), 0)
    assert.throws(() => c.navigation.build({ cellSize: 0 }))
  } finally {
    c.dispose()
  }
})
test('Cells clipped by either end of the stair arc stay outside floor polygons', (t) => {
  const c = createCampus()
  t.after(() => c.dispose())
  const mesh = c.navigation.build({ cellSize: 0.2 })
  for (const { z } of plates) {
    for (const y of [-5.401, 5.401]) {
      const clipped = { x: 9.085, y, z }
      assert.equal(c.physics.clear(clipped, mesh.body, true), false)
      assert.equal(mesh.at(clipped), undefined)
    }
  }
})

test('Wide agents use a finer default raster around the lift and terrace approaches', () => {
  const c = createCampus()
  try {
    for (const radius of [0.38, 0.39, 0.45]) {
      const body = { radius, height: 1.8 }
      const includeSite = radius === 0.39
      const mesh = c.navigation.build({ body, includeSite })
      checkDestinations(c, mesh)
      assert.equal(mesh.cellSize, 0.1)
      assert.equal(mesh.outerCellSize, includeSite ? 0.5 : 0.1)
      const start = mesh.at(c.spawns.get('south-entrance')!.position)!
      const all = connected(mesh, start.region, mesh.available({ allowClosedDoors: true }))
      for (const d of mesh.destinations)
        assert.ok(d.access && all.has(mesh.polygons[d.access.polygon].region), d.id)
      assert.equal(mesh.links.filter((l) => l.kind === 'door').length, 24)
      if (includeSite) {
        const outside = mesh.at({ x: 0, y: -27, z: 0 })
        assert.equal(outside?.region, start.region)
        assert.ok(mesh.at({ x: 0, y: -80, z: 0 }))
        assert.ok(mesh.links.some((l) => l.kind === 'step'))
      }
    }
  } finally {
    c.dispose()
  }
})
test('Site extension includes the forum and marks steps separately', () => {
  const c = createCampus()
  try {
    const m = c.navigation.build({ includeSite: true, cellSize: 0.5 })
    checkDestinations(c, m, false)
    const clipped = { x: -8.99, y: -10.2, z: 0 }
    assert.equal(c.physics.clear(clipped, m.body, true), false)
    assert.equal(m.at(clipped), undefined)
    for (const id of ['D21', 'D23']) {
      const link = m.links.find((l) => l.kind === 'door' && l.id === id)
      assert.ok(link, id)
      assert.equal(m.at(link.entry)?.id, link.from)
      assert.equal(m.at(link.exit)?.id, link.to)
    }
    assert.ok(m.links.some((l) => l.kind === 'step'))
    assert.ok(
      !m.available({ stepFree: true }).some((l) => l.kind === 'step' || l.kind === 'stairs'),
    )
    assert.ok(m.at({ x: 0, y: -80, z: 0 }))
  } finally {
    c.dispose()
  }
})

test('Tall profiles cannot use a stair link through the soffit of a stacked flight', () => {
  const c = createCampus()
  try {
    const body = { radius: 0.217, height: 4.5 }
    const mesh = c.navigation.build({ body })
    assert.ok(mesh.at(c.entities.get('stairs:L00:up')!.position))
    assert.ok(mesh.at(c.entities.get('stairs:L01:down')!.position))
    const stairs = mesh.available().filter((l) => l.kind === 'stairs')
    // The roof flight has no overhead flight, but the RF slab lip still projects
    // over the body at the first tread.
    assert.deepEqual(stairs, [])
    assert.equal(
      mesh.links.some((l) => l.id === 'stairs:L00:up'),
      false,
    )
  } finally {
    c.dispose()
  }
})
