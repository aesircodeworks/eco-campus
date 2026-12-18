import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import allocation from '../assets/identity/facilities.json' with { type: 'json' }
import { facilityIdentities, resolveFacilityIdentity } from '../src/core/facilities.js'

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
test('Frozen allocation matches the approved 41 rows and their drawing keys', () => {
  // SHA-256 of the approved facilities array and of the earlier [key, sourceName] pairs.
  // Sort before hashing so neither a display order nor a drawing order can reassign an identity.
  const sorted = [...allocation].sort((a, b) => a.referenceCode.localeCompare(b.referenceCode))
  assert.equal(digest(sorted), '1c579fb59d631b33c930f304b930deedc790d5ae1704a1abd265afb4d61bd472')
  assert.equal(sorted.length, 41)
  assert.equal(Object.keys(facilityIdentities).length, 41)
  for (const { identifier, referenceCode, name, legacyKey, zoneKey } of sorted) {
    assert.match(
      identifier,
      /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    )
    assert.match(referenceCode, /^ECO-FAC-\d{6}$/)
    const f = facilityIdentities[identifier]
    assert.equal(f.name, name)
    assert.equal(f.legacyKey, legacyKey)
    assert.equal(f.zoneKey, zoneKey)
    for (const key of [identifier, referenceCode, legacyKey]) {
      assert.equal(resolveFacilityIdentity(key), facilityIdentities[identifier])
    }
  }
})
