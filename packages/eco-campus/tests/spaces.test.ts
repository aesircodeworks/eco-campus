import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import issued from '../assets/identity/spaces.json' with { type: 'json' }
import parts from '../assets/identity/subspaces.json' with { type: 'json' }
import {
  createCampus,
  levelIdentities,
  levelsForFacility,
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
  resolveStop,
  route,
  stops,
} from '../src/destination/index.js'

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
  session.weather(true)
  assert.equal(session.travel('A1', requireSpaceIdentity('ECO-SPC-000089').identifier), null)
})
