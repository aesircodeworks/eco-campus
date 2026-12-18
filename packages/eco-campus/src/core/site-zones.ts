import allocation from '../../assets/identity/site-zones.json' with { type: 'json' }
import schema from '../../assets/identity/spatial-identity.schema.json' with { type: 'json' }
import type { ZoneId } from '../expansion/plan.js'

/** Exactly the four fields in the frozen spatial identity schema. */
export type SpatialIdentity = Readonly<{
  identifier: string
  referenceCode: string
  name: string
  spatialAddress: readonly string[]
}>
export type SiteIdentity = SpatialIdentity & Readonly<{ code: string }>
export type ZoneIdentity = SpatialIdentity & Readonly<{ legacyKey: ZoneId; siteIdentifier: string }>

const uuid = new RegExp(schema.$defs.identifier.pattern)
const code = new RegExp(schema.$defs.referenceCode.pattern)
const title = new RegExp(schema.$defs.name.pattern)
const reserved = new RegExp(schema.$defs.name.not.pattern)

/** Only the immediate parent supplies the address prefix. No address is persisted in the allocation. */
export function identityFields(
  { identifier, referenceCode, name }: Omit<SpatialIdentity, 'spatialAddress'>,
  parent?: SpatialIdentity,
): SpatialIdentity {
  const prefix = parent?.spatialAddress ?? []
  const rank = ['SIT', 'ZON', 'FAC', 'LVL', 'SPC', 'SUB'][prefix.length]
  if (
    !rank ||
    !uuid.test(identifier) ||
    prefix.includes(identifier) ||
    !code.test(referenceCode) ||
    !referenceCode.startsWith('ECO-' + rank + '-') ||
    typeof name !== 'string' ||
    !title.test(name) ||
    reserved.test(name)
  )
    throw Error('Invalid spatial identity ' + referenceCode)
  const spatialAddress = Object.freeze([...prefix, identifier])
  return Object.freeze({ identifier, referenceCode, name, spatialAddress })
}

if (allocation.site.code !== 'ECO') throw Error('Unexpected Site code')
export const siteIdentity: SiteIdentity = Object.freeze({
  ...identityFields(allocation.site),
  code: allocation.site.code,
})

export function resolveSiteIdentity(key: string): SiteIdentity | undefined {
  const s = siteIdentity
  return key === s.identifier || key === s.referenceCode || key === s.code ? s : undefined
}

const lookup = new Map<string, ZoneIdentity>()
const records: Record<string, ZoneIdentity> = Object.create(null)
for (const row of allocation.zones) {
  const legacyKey = row.legacyKey as ZoneId
  const zone = Object.freeze({
    ...identityFields(row, siteIdentity),
    legacyKey,
    siteIdentifier: siteIdentity.identifier,
  })
  for (const key of [zone.identifier, zone.referenceCode, legacyKey]) {
    if (!key || lookup.has(key)) throw Error('Invalid or duplicate Zone key ' + key)
    lookup.set(key, zone)
  }
  records[zone.identifier] = zone
}
export const zoneIdentities: Readonly<Record<string, ZoneIdentity>> = Object.freeze(records)

export function resolveZoneIdentity(key: string): ZoneIdentity | undefined {
  return lookup.get(key)
}

export function requireZoneIdentity(key: string): ZoneIdentity {
  const zone = resolveZoneIdentity(key)
  if (!zone) throw RangeError('Unknown Zone ' + key)
  return zone
}
