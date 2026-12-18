import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import issued from '../assets/identity/spaces.json' with { type: 'json' }
import parts from '../assets/identity/subspaces.json' with { type: 'json' }
import {
  createCampus,
  levelIdentities,
  levelsForFacility,
  requireLevelIdentity,
  spaceIdentities,
  subspaceIdentities,
  spacesForLevel,
  subspacesForSpace,
  resolveSpaceIdentity,
  resolveSubspaceIdentity,
  requireSpaceIdentity,
  requireSubspaceIdentity,
  resolveSpatialIdentity,
} from '../src/index.js'
import {
  destinationLevels,
  destinationSession,
  domePlan,
  facilities,
  placeModel,
  resolveStop,
  route,
  stops,
} from '../src/destination/index.js'
import { beds, profile } from '../src/landscape/gardens/beds.js'

test('Issued Spaces and Subspaces are immutable and each has exactly one parent', () => {
  const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
  assert.equal(digest(issued), '1201dd3a4180a512a9af2ad3df197d5fe3720d4f0a41b8df7e0ee900e70a724f')
  assert.equal(digest(parts), '553a893554c244b7a7b05f6f8444df3b8cc4524286407ae9d67a592ff042263d')
  const all = new Set<string>()
  for (const level of destinationLevels) {
    const children = spacesForLevel(level.identifier)
    assert.ok(children.length && Object.isFrozen(children))
    assert.equal(spacesForLevel(level.referenceCode), children)
    assert.deepEqual(
      level.spaceIdentifiers,
      children.map((s) => s.identifier),
    )
    for (const space of children) {
      assert.equal(space.levelIdentifier, level.identifier)
      assert.deepEqual(space.spatialAddress, [...level.spatialAddress, space.identifier])
      assert.equal(space.spans[0], level.identifier)
      assert.ok(Object.isFrozen(space.spans))
      for (const id of space.spans)
        assert.equal(levelIdentities[id].facilityIdentifier, level.facilityIdentifier)
      for (const key of [
        space.identifier,
        space.referenceCode,
        ...(space.legacyKey ? [space.legacyKey] : []),
      ]) {
        assert.equal(requireSpaceIdentity(key, level.referenceCode), space)
        assert.equal(resolveSubspaceIdentity(key), undefined)
      }
      const nested = subspacesForSpace(space.identifier)
      assert.equal(nested, subspacesForSpace(space.referenceCode))
      assert.ok(Object.isFrozen(nested))
      for (const part of nested) {
        assert.equal(part.spaceIdentifier, space.identifier)
        assert.deepEqual(part.spatialAddress, [...space.spatialAddress, part.identifier])
        assert.equal(part.levelIdentifier, level.identifier)
        assert.doesNotMatch(part.name, /\b(section|area|corner)\b/i)
        for (const key of [
          part.identifier,
          part.referenceCode,
          ...(part.legacyKey ? [part.legacyKey] : []),
        ]) {
          assert.equal(requireSubspaceIdentity(key, space.referenceCode), part)
          assert.equal(resolveSpaceIdentity(key), undefined)
        }
      }
      for (const r of [space, ...nested]) {
        assert.ok(!all.has(r.identifier) && Object.isFrozen(r) && Object.isFrozen(r.spatialAddress))
        all.add(r.identifier)
        assert.deepEqual(resolveSpatialIdentity(r.referenceCode)?.spatialAddress, r.spatialAddress)
        assert.equal(r.facilityIdentifier, level.facilityIdentifier)
      }
    }
  }
  assert.equal(all.size, 292)
  assert.equal(Object.keys(spaceIdentities).length, 202)
  assert.equal(Object.keys(subspaceIdentities).length, 90)
  assert.equal(subspacesForSpace('zone-0').length, 0)
  assert.equal(resolveSpaceIdentity('zone-0', 'RF'), undefined)
  assert.equal(resolveSubspaceIdentity('Planter B01', 'zone-0'), undefined)
  for (const key of [
    '',
    '__proto__',
    'B01',
    'A2',
    'zone-70',
    'ECO-SUB-000091',
    'ECO-SPC-000203',
    'ECO-SPC-000001 ',
  ]) {
    assert.equal(resolveSpaceIdentity(key), undefined)
    assert.equal(resolveSubspaceIdentity(key), undefined)
    assert.throws(() => requireSpaceIdentity(key), RangeError)
    assert.throws(() => requireSubspaceIdentity(key), RangeError)
  }
})

test('The atrium, stairwell and shafts have one base address regardless of elevation', (t) => {
  const c = createCampus({ people: false })
  t.after(() => c.dispose())
  const atrium = requireSpaceIdentity('atrium')
  const tree = levelsForFacility('B01')
  assert.deepEqual(
    atrium.spans,
    tree.map((l) => l.identifier),
  )
  assert.equal(
    tree.flatMap((l) => spacesForLevel(l.identifier)).filter((s) => s === atrium).length,
    1,
  )
  assert.equal(c.root.getObjectByName('atrium')?.userData.spaceIdentifier, atrium.identifier)
  for (const z of [2.5, 5, 10, 15, 20]) {
    const at = c.spatial.locate({ x: 0, y: 0, z })
    assert.equal(at.spaceIdentifier, atrium.identifier)
    assert.equal(at.levelIdentifier, undefined)
    assert.deepEqual(at.spatialAddress, atrium.spatialAddress)
  }
  const shaft = requireSpaceIdentity('ECO-SPC-000015')
  assert.deepEqual(
    shaft.spans,
    tree.slice(0, 4).map((l) => l.identifier),
  )
  assert.equal(c.spatial.locate({ x: -12, y: 0, z: 10 }).spaceIdentifier, shaft.identifier)
  assert.notEqual(c.spatial.locate({ x: -12, y: 0, z: 20 }).spaceIdentifier, shaft.identifier)
})

test('All 70 original drawing keys bind the same model, destination, portal and Space', (t) => {
  const c = createCampus({ people: false }, { safetyStudy: true })
  const session = destinationSession(c)
  t.after(() => {
    session.dispose()
    c.dispose()
  })
  const mesh = c.navigation.build()
  assert.equal(c.layout.zones.length, 70)
  for (const z of c.layout.zones) {
    const s = requireSpaceIdentity(z.id)
    assert.equal(s.name, z.spaceName)
    assert.equal(z.title, z.id === 'zone-7' ? 'Waiting area' : s.name)
    assert.equal(s.identifier, z.spaceIdentifier)
    assert.equal(requireLevelIdentity(s.levelIdentifier).elevationM, z.z)
    assert.equal(c.spatial.resolveEntity(s.identifier), c.entities.get(z.id))
    assert.equal(c.spatial.resolveEntity(s.referenceCode)?.spaceIdentifier, s.identifier)
    assert.deepEqual(c.root.getObjectByName(z.id)?.userData.spatialAddress, s.spatialAddress)
    assert.equal(mesh.destinations.find((d) => d.id === z.id)?.spaceIdentifier, s.identifier)
    if (z.doorway)
      assert.equal(
        c.physics.portals.find((p) => p.id === 'door:' + z.id)?.spaceIdentifier,
        s.identifier,
      )
  }
  c.interact('E01', 'open')
  c.update(2)
  const reception = requireSpaceIdentity('zone-0')
  for (const key of [reception.identifier, reception.referenceCode, 'zone-0'])
    assert.deepEqual(session.interior('E01', key), ['E01'])
  assert.equal(session.interior('E01', 'ECO-SPC-000096'), null)
})

test('Registered stops preserve access rules and address the two independent apron transfers', (t) => {
  const c = createCampus({ people: false })
  const session = destinationSession(c)
  t.after(() => {
    session.dispose()
    c.dispose()
  })
  assert.equal(stops.size, 97)
  for (const r of [...Object.values(spaceIdentities), ...Object.values(subspaceIdentities)]) {
    for (const key of [r.identifier, r.referenceCode]) {
      assert.equal(resolveStop(key), r.stopKey ? stops.get(r.stopKey) : undefined)
    }
    if (!r.stopKey) continue
    const stop = stops.get(r.stopKey)!
    const [x, y, z] = stop.at
    const at = c.spatial.locate({ x, y, z })
    assert.equal(at.spaceIdentifier, stop.spaceIdentifier, r.stopKey)
    assert.equal(at.subspaceIdentifier, stop.subspaceIdentifier, r.stopKey)
    assert.equal(at.levelIdentifier, r.levelIdentifier)
  }
  const [people, cargo] = spacesForLevel(levelsForFacility('A2')[0].identifier)
  assert.deepEqual([people.name, cargo.name], ['Passenger Transfer', 'Cargo Transfer'])
  assert.equal(resolveStop(people.identifier), stops.get('A2'))
  assert.equal(resolveStop(cargo.referenceCode), stops.get('cargo'))
  assert.equal(route('A1', cargo.identifier, { role: 'visitor' }), null)
  assert.ok(route('A1', people.identifier, { role: 'hosted' }))
  assert.equal(
    route('A1', people.identifier, { role: 'hosted', blocked: [people.referenceCode] }),
    null,
  )
  assert.equal(c.spatial.locate({ x: 12, y: -192, z: 1.52 }).spaceIdentifier, undefined)
  session.weather(true)
  assert.equal(session.travel('A1', requireSpaceIdentity('ECO-SPC-000089').identifier), null)
})

test('Planters, auditorium, botanical displays and repeated homes resolve within their own parent', (t) => {
  const c = createCampus({ people: false })
  const model = placeModel('B07')
  t.after(() => {
    model.dispose()
    c.dispose()
  })
  for (const b of beds) {
    const p = profile(b, 0.5),
      r = (p.inner + p.outer) / 2
    const key = 'Planter ' + b.id,
      part = requireSubspaceIdentity(key)
    const at = c.spatial.locate({ x: r * Math.cos(p.a), y: r * Math.sin(p.a), z: b.floor * 5 })
    assert.equal(at.subspaceIdentifier, part.identifier)
    assert.deepEqual(at.spatialAddress, part.spatialAddress)
    assert.equal(c.root.getObjectByName(key)?.userData.subspaceIdentifier, part.identifier)
  }
  const garden = requireSpaceIdentity('ECO-SPC-000091')
  const displays = subspacesForSpace(garden.identifier)
  const { beds: count, opening, inner, outer } = domePlan.garden
  assert.equal(displays.length, count)
  assert.equal(
    model.root.getObjectByName('B07 / Botanical garden')?.userData.spaceIdentifier,
    garden.identifier,
  )
  const [cx, cy, z] = facilities[garden.facilityIdentifier].center
  for (let i = 0; i < count; i++) {
    const a =
      domePlan.yaw - Math.PI / 2 + opening / 2 + ((i + 0.5) * (2 * Math.PI - opening)) / count
    const hit = c.spatial.locate({
      x: cx + (Math.cos(a) * (inner + outer)) / 2,
      y: cy + (Math.sin(a) * (inner + outer)) / 2,
      z,
    })
    assert.equal(hit.subspaceIdentifier, displays[i].identifier)
  }
  const homes = Object.values(facilities).filter((f) => f.legacyKey.startsWith('H'))
  assert.equal(homes.length, 17)
  for (const home of homes) {
    const [x, y, z] = home.center
    const children = spacesForLevel(home.levelIdentifiers[0])
    assert.equal(children.length, 5)
    for (const [index, [dx, dy]] of [
      [0, 0],
      [-4, 2],
      [4, 2],
      [0, 3],
      [-3, -4],
    ].entries()) {
      assert.equal(
        c.spatial.locate({ x: x + dx, y: y + dy, z }).spaceIdentifier,
        children[index].identifier,
      )
    }
  }
})
