import allocation from '../../assets/identity/facilities.json' with { type: 'json' }
import { identityFields, requireZoneIdentity, type SpatialIdentity } from './site-zones.js'

/** The issued codes and UUIDs stay unchanged as the parent chain becomes available. */
export type FacilityIdentity = SpatialIdentity &
  Readonly<{
    legacyKey: string
    zoneKey: string
    zoneIdentifier: string
    siteIdentifier: string
  }>

const lookup = new Map<string, FacilityIdentity>()
const records: Record<string, FacilityIdentity> = Object.create(null)
for (const row of allocation) {
  const { identifier, referenceCode, legacyKey, zoneKey } = row
  const zone = requireZoneIdentity(zoneKey)
  if (!legacyKey || zone.legacyKey !== zoneKey) throw Error('Invalid allocation for ' + legacyKey)
  const record = Object.freeze({
    ...identityFields(row, zone),
    legacyKey,
    zoneKey,
    zoneIdentifier: zone.identifier,
    siteIdentifier: zone.siteIdentifier,
  })
  for (const key of [identifier, referenceCode, legacyKey]) {
    if (lookup.has(key)) throw Error('Duplicate Facility key ' + key)
    lookup.set(key, record)
  }
  records[identifier] = record
}

/** UUIDv7 is the sole primary key. Raw drawing and navigation keys have separate namespaces. */
export const facilityIdentities: Readonly<Record<string, FacilityIdentity>> = Object.freeze(records)

/** Exact match in the Facility register only. Names and unrelated object keys are never IDs. */
export function resolveFacilityIdentity(key: string): FacilityIdentity | undefined {
  return lookup.get(key)
}

export function requireFacilityIdentity(key: string): FacilityIdentity {
  const record = resolveFacilityIdentity(key)
  if (!record) throw RangeError('Unknown Facility ' + key)
  return record
}
