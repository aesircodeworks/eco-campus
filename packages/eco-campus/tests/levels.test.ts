import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import allocation from '../assets/identity/levels.json' with { type: 'json' }
import {
  createCampus,
  levelEntries,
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
  destinationSession,
  requireFacility,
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

test('Spatial, rendering, collision and interior navigation APIs share the issued keys', (t) => {
  const core = createCampus({ people: false }, { safetyStudy: true })
  const session = destinationSession(core)
  t.after(() => {
    session.dispose()
    core.dispose()
  })
  for (const f of Object.values(facilities)) {
    const [x, y, z] = f.entry
    const at = core.spatial.locate({ x, y, z })
    assert.equal(at.facilityIdentifier, f.identifier, f.name)
    assert.equal(at.levelIdentifier, f.levelIdentifiers[0], f.name)
    if (f.zoneKey !== 'C') {
      const [x, y, z] = f.center
      assert.equal(core.spatial.locate({ x, y, z }).levelIdentifier, f.levelIdentifiers[0])
      assert.equal(core.spatial.locate({ x, y, z: z + 1 }).levelIdentifier, undefined)
    }
  }
  assert.equal(core.spatial.locate({ x: 0, y: 0, z: 0 }).levelIdentifier, undefined)
  const floors = levelsForFacility('B01')
  floors.forEach((l, i) => {
    assert.equal(core.levels[i].userData.levelIdentifier, l.identifier)
    assert.equal(core.levels[i].userData.referenceCode, l.referenceCode)
    assert.deepEqual(core.levels[i].userData.spatialAddress, l.spatialAddress)
    assert.equal(core.spatial.resolveEntity(l.identifier), core.entities.get(l.legacyKey!))
    assert.equal(core.spatial.resolveEntity(l.referenceCode)?.levelIdentifier, l.identifier)
    assert.equal(levelEntries[i].level, l)
    assert.equal(
      core.spatial.locate({ x: 9.41, y: 0, z: l.elevationM }).levelIdentifier,
      l.identifier,
    )
  })
  assert.equal(core.spatial.locate({ x: 9.41, y: 0, z: 7.5 }).levelIdentifier, undefined)
  assert.equal(
    core.spatial.locate({ x: 0, y: -44, z: -1.5 }).levelIdentifier,
    levelsForFacility('B06')[1].identifier,
  )
  const stat = core.physics.staticShapes()
  for (const record of [
    ...core.physics.portals,
    ...core.physics.landings,
    ...stat.slabs,
    ...stat.treads,
    ...core.navigation.build().destinations,
  ]) {
    assert.equal(record.levelIdentifier, requireLevelIdentity(record.floor).identifier)
  }
  core.interact('E01', 'open')
  core.update(2)
  assert.deepEqual(session.interior('E01', floors[3].identifier, true), ['E01', 'lift:L00:L03'])
  assert.equal(session.interior('E01', floors[4].referenceCode, true), null)
  assert.ok(session.interior('E01', floors[4].identifier)?.some((id) => id.startsWith('stairs:')))
  assert.equal(session.interior('E01', levelsForFacility('B06')[0].identifier), null)
  session.weather(true)
  for (const level of levelsForFacility('B06'))
    assert.equal(session.travel('A1', level.referenceCode), null)
  assert.deepEqual(
    core.root.getObjectByName('B06')?.userData.levelIdentifiers,
    requireFacility('B06').levelIdentifiers,
  )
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
