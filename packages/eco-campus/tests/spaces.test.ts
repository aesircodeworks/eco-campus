import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import issued from '../assets/identity/spaces.json' with { type: 'json' }
import {
  spaceIdentities,
  spacesForLevel,
  resolveSpaceIdentity,
  requireSpaceIdentity,
} from '../src/core/spaces.js'
import { levelIdentities } from '../src/core/levels.js'

test('Issued Spaces are immutable and each has exactly one parent', () => {
  const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
  assert.equal(digest(issued), '1201dd3a4180a512a9af2ad3df197d5fe3720d4f0a41b8df7e0ee900e70a724f')
  const all = new Set<string>()
  for (const level of Object.values(levelIdentities)) {
    const children = spacesForLevel(level.identifier)
    assert.ok(children.length && Object.isFrozen(children))
    assert.equal(spacesForLevel(level.referenceCode), children)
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
      }
      for (const r of [space]) {
        assert.ok(!all.has(r.identifier) && Object.isFrozen(r) && Object.isFrozen(r.spatialAddress))
        all.add(r.identifier)
        assert.equal(r.facilityIdentifier, level.facilityIdentifier)
      }
    }
  }
  assert.equal(all.size, 202)
  assert.equal(Object.keys(spaceIdentities).length, 202)
  assert.equal(resolveSpaceIdentity('zone-0', 'RF'), undefined)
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
    assert.throws(() => requireSpaceIdentity(key), RangeError)
  }
})
