import { spaceIdentities, subspaceIdentities } from './spaces.js'
import { levelIdentities } from './levels.js'
import { siteIdentity, zoneIdentities, type SpatialIdentity } from './site-zones.js'
import { facilityIdentities } from './facilities.js'

export {
  siteIdentity,
  zoneIdentities,
  resolveSiteIdentity,
  resolveZoneIdentity,
  requireZoneIdentity,
  type SiteIdentity,
  type ZoneIdentity,
  type SpatialIdentity,
} from './site-zones.js'
export * from './facilities.js'
export * from './levels.js'
export * from './spaces.js'

// The portable register contains only schema fields. Keep drawing aliases in rank-specific lookups.
const records: Record<string, SpatialIdentity> = Object.create(null)
const lookup = new Map<string, SpatialIdentity>()
for (const record of [
  siteIdentity,
  ...Object.values(zoneIdentities),
  ...Object.values(facilityIdentities),
  ...Object.values(levelIdentities),
  ...Object.values(spaceIdentities),
  ...Object.values(subspaceIdentities),
]) {
  const { identifier, referenceCode, name, spatialAddress } = record
  const identity = Object.freeze({ identifier, referenceCode, name, spatialAddress })
  for (const key of [identifier, referenceCode]) {
    if (lookup.has(key)) throw Error('Duplicate spatial identity ' + key)
    lookup.set(key, identity)
  }
  records[identifier] = identity
}

export const spatialIdentities: Readonly<Record<string, SpatialIdentity>> = Object.freeze(records)

/** Resolve a permanent UUID or a full reference code across the six spatial ranks. */
export function resolveSpatialIdentity(key: string): SpatialIdentity | undefined {
  return lookup.get(key)
}
