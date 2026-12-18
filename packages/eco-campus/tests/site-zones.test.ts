import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import allocation from '../assets/identity/site-zones.json' with { type: 'json' }
import {
  siteIdentity,
  zoneIdentities,
  resolveSiteIdentity,
  resolveZoneIdentity,
  requireZoneIdentity,
} from '../src/core/site-zones.js'
import {
  findZonesByName,
  siteZones,
  resolveZone,
  siteAt,
  zoneAt,
} from '../src/destination/index.js'
import { expansionPlan } from '../src/expansion/index.js'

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
    }
    assert.equal(siteZones[z.identifier].legacyName, drawing.name)
    assert.deepEqual(siteZones[z.identifier].rect, drawing.rect)
    assert.deepEqual(findZonesByName(drawing.name), [siteZones[z.identifier]])
    const [w, s, e, n] = drawing.rect
    assert.equal(zoneAt((w + e) / 2, (s + n) / 2)?.identifier, z.identifier)
  }
})

test('Zone lookup rejects keys from other ranks', () => {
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
  assert.equal(resolveSiteIdentity('ECO-ZON-000001'), undefined)
  assert.equal(zoneAt(-299, 249), undefined)
  assert.equal(siteAt(-299, 249), siteIdentity)
  assert.equal(siteAt(-301, 249), undefined)
})
