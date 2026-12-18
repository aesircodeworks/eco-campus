import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import allocation from '../assets/identity/levels.json' with { type: 'json' }
import {
  levelIdentities,
  levelsForFacility,
  requireLevelIdentity,
  resolveLevelIdentity,
  resolveSpatialIdentity,
  levelAtElevation,
} from '../src/index.js'
import {
  destinationLevels,
  facilities,
  resolveStop,
  route,
  stops,
} from '../src/destination/index.js'
import { Elevator } from '../src/interactions/elevators/elevator.js'

test('All 46 issued Level identities have the correct Facility, design elevation and address', () => {
  const sorted = [...allocation].sort((a, b) => a.referenceCode.localeCompare(b.referenceCode))
  assert.equal(
    createHash('sha256').update(JSON.stringify(sorted)).digest('hex'),
    '1afc5f9f442bddc4b3beecf7995fb0f99b2f05eb27555aff948bd6002fec6d95',
  )
  assert.equal(Object.keys(levelIdentities).length, 46)
  assert.equal(destinationLevels.length, 46)
  assert.equal(destinationLevels.filter((l) => l.name === 'Ground Level').length, 41)
  assert.ok(Object.isFrozen(levelIdentities))
  const seen = new Set<string>()
  for (const f of Object.values(facilities)) {
    const children = levelsForFacility(f.identifier)
    assert.equal(children.length, f.legacyKey === 'B01' ? 5 : f.legacyKey === 'B06' ? 2 : 1)
    assert.equal(levelsForFacility(f.legacyKey), children)
    assert.equal(levelsForFacility(f.referenceCode), children)
    assert.ok(Object.isFrozen(children))
    assert.deepEqual(
      f.levelIdentifiers,
      children.map((l) => l.identifier),
    )
    assert.equal(children[0].elevationM, f.entry[2])
    assert.equal(children[0].name, 'Ground Level')
    for (const level of children) {
      assert.equal(level.facilityIdentifier, f.identifier)
      assert.equal(level.siteIdentifier, f.siteIdentifier)
      assert.equal(level.zoneIdentifier, f.zoneIdentifier)
      assert.deepEqual(level.spatialAddress, [...f.spatialAddress, level.identifier])
      assert.ok(Object.isFrozen(level) && Object.isFrozen(level.spatialAddress))
      assert.equal(levelAtElevation(f.identifier, level.elevationM), level)
      for (const key of [level.identifier, level.referenceCode]) {
        assert.equal(requireLevelIdentity(key, f.identifier), level)
        assert.equal(resolveSpatialIdentity(key)?.identifier, level.identifier)
      }
      seen.add(level.identifier)
    }
  }
  assert.equal(seen.size, 46)
  assert.deepEqual(destinationLevels.map((l) => l.identifier).sort(), [...seen].sort())
  assert.deepEqual(
    levelsForFacility('B01').map((l) => [l.legacyKey, l.elevationM]),
    [
      ['L00', 0],
      ['L01', 5],
      ['L02', 10],
      ['L03', 15],
      ['RF', 20],
    ],
  )
  assert.deepEqual(
    levelsForFacility('B06').map((l) => [l.name, l.elevationM]),
    [
      ['Ground Level', 0],
      ['Recessed Level', -1.5],
    ],
  )
  assert.equal(levelsForFacility('A2')[0].elevationM, 1.52)
  assert.equal(levelsForFacility('H17')[0].elevationM, 2.2)
  assert.equal(resolveLevelIdentity('L00', 'B1'), undefined)
  assert.equal(resolveLevelIdentity('L00', 'B06'), undefined)
  assert.equal(resolveLevelIdentity('RF', 'B07'), undefined)
  for (const key of [
    'ground',
    'Ground Level',
    'L0',
    'L04',
    'L00 ',
    'rf',
    'ECO-LVL-000047',
    'ECO-FAC-000001',
    '__proto__',
  ]) {
    assert.equal(resolveLevelIdentity(key), undefined)
    assert.throws(() => requireLevelIdentity(key), RangeError)
  }
})

test('Level endpoints preserve the original stops, including the two elevations of the forum', () => {
  assert.equal(stops.size, 97)
  for (const f of Object.values(facilities)) {
    const [ground] = levelsForFacility(f.identifier)
    assert.equal(resolveStop(ground.identifier), resolveStop(f.legacyKey))
    assert.equal(resolveStop(ground.referenceCode)?.levelIdentifier, ground.identifier)
  }
  for (const stop of stops.values()) {
    if (!stop.facilityIdentifier) continue
    assert.equal(
      stop.levelIdentifier,
      levelAtElevation(stop.facilityIdentifier, stop.at[2])?.identifier,
    )
  }
  const [ground, stage] = levelsForFacility('B06')
  assert.equal(resolveStop(stage.identifier), stops.get('bowl'))
  assert.ok(
    route(ground.identifier, stage.referenceCode, { stepFree: true })?.paths.includes('forum-ramp'),
  )
  assert.equal(route('A1', 'bowl', { blocked: [stage.identifier] }), null)
  assert.equal(levelAtElevation('B06', -0.75), undefined)
  assert.equal(resolveStop(requireLevelIdentity('RF').identifier), undefined)
  assert.equal(resolveStop('cargo')?.levelIdentifier, resolveStop('A2')?.levelIdentifier)
  assert.notEqual(resolveStop('cargo'), resolveStop('A2'))
})

test('The lift accepts Tree Building Level UUIDs and codes and still stops at L03', () => {
  const lift = new Elevator()
  const [ground, , , top, roof] = levelsForFacility('B01')
  assert.equal(lift.call(roof.identifier), false)
  assert.equal(lift.call(levelsForFacility('B07')[0].referenceCode), false)
  assert.ok(lift.call(ground.referenceCode))
  for (let n = 0; n < 300 && lift.moving; n++) lift.tick(1 / 60)
  assert.equal(lift.levelIdentifier, ground.identifier)
  assert.equal(lift.go(roof.referenceCode), false)
  assert.ok(lift.go(top.identifier))
  for (let n = 0; n < 1800 && lift.moving; n++) lift.tick(1 / 60)
  assert.equal(lift.floor, 'L03')
  assert.equal(lift.levelIdentifier, top.identifier)
  assert.deepEqual(
    destinationLevels.filter((l) => l.lift).map((l) => l.legacyKey),
    ['L00', 'L01', 'L02', 'L03'],
  )
})
