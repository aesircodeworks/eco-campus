import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import allocation from '../assets/identity/site-zones.json' with { type: 'json' }
import schema from '../assets/identity/spatial-identity.schema.json' with { type: 'json' }
import {
  createCampus,
  siteIdentity,
  zoneIdentities,
  facilityIdentities,
  spatialIdentities,
  resolveSpatialIdentity,
  resolveSiteIdentity,
  resolveZoneIdentity,
  requireZoneIdentity,
  resolveFacilityIdentity,
} from '../src/index.js'
import {
  facilities,
  facilitiesInZone,
  findZonesByName,
  siteZones,
  resolveZone,
  siteAt,
  zoneAt,
  stops,
} from '../src/destination/index.js'
import { createExpansion, expansionPlan } from '../src/expansion/index.js'
import { createTerrainSite } from '../src/terrain/index.js'

test('Site and Zone allocations are fixed and never depend on the current drawing order', () => {
  const sorted = {
    site: allocation.site,
    zones: [...allocation.zones].sort((a, b) => a.referenceCode.localeCompare(b.referenceCode)),
  }
  assert.equal(
    createHash('sha256').update(JSON.stringify(sorted)).digest('hex'),
    '720b2ccb52d791e5378e344fe21199c2e8eea499f866407ae03958c0f9a16bf4',
  )
  assert.equal(siteIdentity.referenceCode, 'ECO-SIT-000001')
  assert.equal(siteIdentity.name, 'Eco Campus')
  for (const key of ['ECO', siteIdentity.identifier, siteIdentity.referenceCode])
    assert.equal(resolveSiteIdentity(key), siteIdentity)
  assert.deepEqual(siteIdentity.spatialAddress, [siteIdentity.identifier])
  assert.equal(Object.keys(zoneIdentities).length, 8)
  assert.equal(Object.keys(siteZones).length, 8)
  const sizes = { C: 8, A: 2, B: 2, V: 19, F: 3, S: 2, E: 2, W: 3 }
  for (const z of allocation.zones) {
    const zone = zoneIdentities[z.identifier]
    assert.equal(zone.siteIdentifier, siteIdentity.identifier)
    assert.equal(zone.legacyKey, z.legacyKey)
    assert.equal(zone.referenceCode, z.referenceCode)
    assert.equal(zone.name, z.name)
    assert.deepEqual(zone.spatialAddress, [siteIdentity.identifier, z.identifier])
    const drawing = expansionPlan.zones[zone.legacyKey]
    for (const key of [z.identifier, z.legacyKey, z.referenceCode]) {
      assert.equal(resolveZoneIdentity(key), zone)
      assert.equal(resolveZone(key), siteZones[z.identifier])
      assert.equal(facilitiesInZone(key).length, sizes[zone.legacyKey])
    }
    assert.equal(siteZones[z.identifier].legacyName, drawing.name)
    assert.deepEqual(siteZones[z.identifier].rect, drawing.rect)
    assert.deepEqual(findZonesByName(drawing.name), [siteZones[z.identifier]])
    const [w, s, e, n] = drawing.rect
    assert.equal(zoneAt((w + e) / 2, (s + n) / 2)?.identifier, z.identifier)
    for (const f of facilitiesInZone(zone.identifier)) {
      assert.equal(f.zoneIdentifier, z.identifier)
      assert.equal(f.zoneKey, z.legacyKey)
      assert.equal(f.siteIdentifier, siteIdentity.identifier)
      assert.deepEqual(f.spatialAddress, [...zone.spatialAddress, f.identifier])
      assert.deepEqual(facilityIdentities[f.identifier].spatialAddress, f.spatialAddress)
    }
  }
  assert.equal(
    new Set(Object.values(zoneIdentities).flatMap((z) => facilitiesInZone(z.identifier))).size,
    41,
  )
})

test('388 portable identities have exactly the schema fields and a valid address at every prefix', () => {
  const all = Object.values(spatialIdentities)
  assert.equal(all.length, 388)
  assert.equal(new Set(all.map((r) => r.identifier)).size, 388)
  assert.equal(new Set(all.map((r) => r.referenceCode)).size, 388)
  assert.ok(Object.isFrozen(spatialIdentities))
  for (const r of all) {
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.spatialAddress))
    assert.equal(resolveSpatialIdentity(r.identifier), r)
    assert.equal(resolveSpatialIdentity(r.referenceCode), r)
    assert.deepEqual(Object.keys(r).sort(), [...schema.required].sort())
    assert.match(r.identifier, new RegExp(schema.$defs.identifier.pattern))
    assert.match(r.referenceCode, new RegExp(schema.$defs.referenceCode.pattern))
    assert.match(r.name, new RegExp(schema.$defs.name.pattern))
    assert.doesNotMatch(r.name, new RegExp(schema.$defs.name.not.pattern))
    const rank = schema.oneOf.find((s) =>
      new RegExp(s.properties.referenceCode.pattern).test(r.referenceCode),
    )
    assert.ok(rank)
    assert.equal(r.spatialAddress.length, rank.properties.spatialAddress.minItems)
    assert.equal(new Set(r.spatialAddress).size, r.spatialAddress.length)
    assert.equal(r.spatialAddress.at(-1), r.identifier)
    r.spatialAddress.forEach((id, i) =>
      assert.deepEqual(spatialIdentities[id].spatialAddress, r.spatialAddress.slice(0, i + 1)),
    )
  }
})

test('Site, Zone, Facility and room keys cannot substitute for one another', () => {
  for (const key of [
    'C',
    'ECO',
    'zone-54',
    'B01',
    'B1',
    'Central Campus',
    'EC-LOCAL',
    '__proto__',
  ]) {
    assert.equal(resolveSpatialIdentity(key), undefined)
  }
  for (const key of [
    'c',
    'C ',
    'ECO',
    'B01',
    'B1',
    siteIdentity.identifier,
    'ECO-ZON-000009',
    'ECO-FAC-000001',
  ]) {
    assert.equal(resolveZoneIdentity(key), undefined)
    assert.throws(() => requireZoneIdentity(key), RangeError)
  }
  assert.equal(resolveFacilityIdentity('B'), undefined)
  assert.equal(resolveSiteIdentity('ECO-ZON-000001'), undefined)
  assert.equal(zoneAt(-299, 249), undefined)
  assert.equal(siteAt(-299, 249), siteIdentity)
  assert.equal(siteAt(-301, 249), undefined)
  for (const stop of stops.values()) {
    assert.equal(stop.siteIdentifier, siteIdentity.identifier)
    if (stop.facilityIdentifier)
      assert.equal(stop.zoneIdentifier, facilities[stop.facilityIdentifier].zoneIdentifier)
  }
  assert.equal(stops.get('cargo')?.zoneIdentifier, requireZoneIdentity('A').identifier)
})

test('The same Site and Zone identifiers follow both master plans and the central model', (t) => {
  const core = createCampus()
  t.after(() => core.dispose())
  const central = requireZoneIdentity('C')
  assert.equal(core.root.userData.siteIdentifier, siteIdentity.identifier)
  assert.equal(core.root.getObjectByName('Campus')?.userData.zoneIdentifier, central.identifier)
  assert.equal(core.entities.get('zone-54')?.zoneIdentifier, central.identifier)
  assert.equal(
    core.spatial.locate({ x: -120, y: -132, z: 0 }).zoneIdentifier,
    requireZoneIdentity('B').identifier,
  )
  assert.equal(core.spatial.locate({ x: 301, y: 0, z: 0 }).siteIdentifier, undefined)
  for (const build of [createExpansion, createTerrainSite]) {
    const model = build()
    try {
      assert.equal(model.root.userData.siteIdentifier, siteIdentity.identifier)
      assert.equal(model.footprints.size, 33)
      for (const [key, node] of model.footprints) {
        const f = resolveFacilityIdentity(key)!
        assert.equal(node.userData.zoneIdentifier, f.zoneIdentifier)
        assert.deepEqual(node.userData.spatialAddress, f.spatialAddress)
        assert.equal(node.userData.siteIdentifier, siteIdentity.identifier)
      }
    } finally {
      model.dispose()
    }
  }
})
