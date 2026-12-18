import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import allocation from '../assets/identity/facilities.json' with { type: 'json' }
import { createCampus, facilityIdentities, resolveFacilityIdentity } from '../src/index.js'
import { createExpansion } from '../src/expansion/index.js'
import {
  facilities,
  places,
  requireFacility,
  resolveFacility,
  findFacilitiesByName,
  route,
  stops,
  resolveStop,
  destinationSession,
  closedInRain,
  placeModel,
  type LegacySnapshot,
} from '../src/destination/index.js'

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const all = Object.values(facilities)

test('Frozen allocation matches the approved 41 rows and original P12 lookup names', () => {
  // SHA-256 of the approved facilities array and of the earlier [key, sourceName] pairs.
  // Sort before hashing so neither a display order nor a drawing order can reassign an identity.
  const sorted = [...allocation].sort((a, b) => a.referenceCode.localeCompare(b.referenceCode))
  assert.equal(digest(sorted), '1c579fb59d631b33c930f304b930deedc790d5ae1704a1abd265afb4d61bd472')
  assert.equal(
    digest(all.map((f) => [f.legacyKey, f.legacyName]).sort()),
    '25de8463e726bfcd9ba37a063377fa90cf89e3c31b8f09b57098867ab054d893',
  )
  assert.equal(sorted.length, 41)
  assert.equal(all.length, 41)
  assert.equal(Object.keys(facilityIdentities).length, 41)
  assert.equal(new Set(all.map((f) => f.zone)).size, 8)
  assert.ok(Object.isFrozen(facilities) && Object.isFrozen(facilityIdentities))
  for (const { identifier, referenceCode, name, legacyKey, zoneKey } of sorted) {
    assert.match(
      identifier,
      /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    )
    assert.match(referenceCode, /^ECO-FAC-\d{6}$/)
    const f = facilities[identifier]
    assert.ok(Object.isFrozen(f) && Object.isFrozen(facilityIdentities[identifier]))
    assert.equal(f.name, name)
    assert.equal(f.zone, zoneKey)
    assert.equal(f.legacyKey, legacyKey)
    assert.equal(places[legacyKey].identifier, identifier)
    assert.ok(findFacilitiesByName(f.legacyName).includes(f))
    for (const key of [identifier, referenceCode, legacyKey]) {
      assert.equal(resolveFacilityIdentity(key), facilityIdentities[identifier])
      assert.equal(resolveFacility(key), f)
      assert.equal(resolveStop(key), stops.get(legacyKey))
      assert.equal(resolveStop(key)?.facilityIdentifier, identifier)
    }
    assert.equal(
      route(identifier, referenceCode, { role: f.access === 'Service' ? 'service' : 'resident' })
        ?.length,
      0,
    )
  }
})

test('Keys are scoped and exact, and names can belong to many Facilities', () => {
  assert.equal(requireFacility('B1').name, 'Rain Laboratory')
  assert.equal(requireFacility('B01').name, 'Tree Building')
  assert.notEqual(requireFacility('B2'), requireFacility('B02'))
  assert.equal(requireFacility('W1').name, 'Water Treatment Plant')
  assert.equal(findFacilitiesByName('Paired home').length, 17)
  assert.deepEqual(findFacilitiesByName('Focus Zone'), [requireFacility('B02')])
  for (const key of [
    'W01',
    'B001',
    'b01',
    ' B01',
    'E01',
    'cargo',
    'Tree Building',
    '__proto__',
    'constructor',
    'ECO-FAC-1',
    'ECO-FAC-000042',
  ]) {
    assert.equal(resolveFacility(key), undefined)
    assert.throws(() => requireFacility(key), RangeError)
  }
  const apron = requireFacility('A2')
  assert.equal(apron.name, 'Aircraft Transfer Apron')
  assert.equal(stops.size, 97)
  assert.equal(resolveStop('cargo')?.facilityIdentifier, apron.identifier)
  assert.deepEqual(resolveStop('cargo')?.at, [24, -192, 1.52])
  assert.deepEqual(resolveStop(apron.identifier)?.at, [0, -192, 1.52])
})

test('All Facility models and spatial lookups link to the same identifier', (t) => {
  const core = createCampus()
  const expansion = createExpansion()
  t.after(() => {
    core.dispose()
    expansion.dispose()
  })
  for (const f of all) {
    if (f.zone === 'C') {
      const entity = core.spatial.resolveEntity(f.identifier)
      assert.equal(entity, core.entities.get(f.legacyKey))
      assert.equal(entity?.facilityIdentifier, f.identifier)
      assert.equal(entity?.name, f.name)
      assert.equal(entity?.referenceCode, f.referenceCode)
    } else {
      const lot = expansion.resolveFootprint(f.referenceCode)
      assert.equal(lot, expansion.resolveFootprint(f.identifier))
      assert.equal(lot?.userData.facilityIdentifier, f.identifier)
    }
    if (f.legacyKey === 'B01') {
      assert.throws(() => placeModel(f.identifier), RangeError)
      assert.ok(core.levels.every((level) => level.userData.facilityIdentifier === f.identifier))
      continue
    }
    const m = placeModel(f.identifier)
    try {
      assert.equal(m.root.userData.facilityIdentifier, f.identifier)
      assert.equal(m.root.userData.referenceCode, f.referenceCode)
      assert.deepEqual(m.root.position.toArray(), f.center)
    } finally {
      m.dispose()
    }
  }
  assert.equal(core.entities.get('W01')?.facilityIdentifier, undefined)
  assert.equal(
    core.spatial.resolveEntity('E01')?.facilityIdentifier,
    requireFacility('B01').identifier,
  )
})

test('All 41 legacy reservations upgrade atomically and round-trip as UUIDs', (t) => {
  const core = createCampus()
  const session = destinationSession(core)
  t.after(() => {
    session.dispose()
    core.dispose()
  })
  const old: LegacySnapshot = {
    ...session.snapshot(),
    schema: 'EC-P11/1',
    reservations: all.map((f) => ({
      actor: f.legacyKey,
      place: f.legacyKey,
      count: 1,
      role: f.access === 'Service' ? 'service' : 'resident',
    })),
  }
  session.restore(old)
  const current = session.snapshot()
  assert.equal(current.schema, 'EC-P11/2')
  assert.deepEqual(
    current.reservations.map((r) => r.place),
    all.map((f) => f.identifier),
  )
  assert.deepEqual(
    old.reservations.map((r) => r.place),
    all.map((f) => f.legacyKey),
  )
  session.restore(JSON.parse(JSON.stringify(current)))
  for (const bad of [
    { ...old, reservations: [{ ...old.reservations[0], place: 'B001' }] },
    { ...old, wet: true, devices: { ...old.devices, 'D01.vents': false } },
    { ...current, reservations: old.reservations },
    { ...current, reservations: [{ ...current.reservations[0], place: all[0].referenceCode }] },
  ]) {
    assert.throws(() => session.restore(bad), RangeError)
    assert.deepEqual(session.snapshot(), current)
  }
})

test('Aliases share capacity and restrictions, including interior paths and weather', (t) => {
  const core = createCampus()
  const s = destinationSession(core)
  t.after(() => {
    s.dispose()
    core.dispose()
  })
  const lounge = requireFacility('B04')
  assert.ok(s.reserve('a', lounge.identifier, 'visitor', 6))
  assert.ok(s.reserve('b', lounge.referenceCode, 'visitor', 6))
  assert.equal(s.reserve('c', 'B04', 'visitor'), false)
  const arrival = requireFacility('A1')
  const dome = requireFacility('B07')
  assert.deepEqual(
    s.travel(arrival.identifier, dome.referenceCode + '.inside', { role: 'hosted' })?.points,
    route('A1', 'B07.inside', { role: 'hosted' })?.points,
  )
  assert.ok(s.travel(arrival.identifier, dome.referenceCode + '.inside', { role: 'hosted' }))
  assert.equal(
    s.travel('A1', 'B07.inside', { role: 'hosted', blocked: [dome.identifier + '.inside'] }),
    null,
  )
  for (const key of ['B05', 'B06']) {
    const f = requireFacility(key)
    assert.ok(s.reserve(key, f.referenceCode, 'visitor'))
    assert.ok(s.travel(arrival.identifier, f.identifier))
    assert.ok(closedInRain(f.identifier))
    assert.ok(closedInRain(f.referenceCode))
  }
  s.weather(true)
  assert.deepEqual(
    s.snapshot().reservations.map((r) => r.place),
    [lounge.identifier, lounge.identifier],
  )
  for (const key of ['B05', 'B06']) {
    const f = requireFacility(key)
    assert.equal(s.reserve(key, f.identifier, 'visitor'), false)
    assert.equal(s.travel(arrival.identifier, f.referenceCode), null)
  }
})
