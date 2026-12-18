import allocation from '../../assets/identity/levels.json' with { type: 'json' }
import {
  facilityIdentities,
  requireFacilityIdentity,
  resolveFacilityIdentity,
} from './facilities.js'
import { identityFields, type SpatialIdentity } from './site-zones.js'
import { plates } from './site.js'

/** Reference elevation in EC-LOCAL metres. Only the Tree Building had legacy Level keys. */
export type LevelIdentity = SpatialIdentity &
  Readonly<{
    facilityIdentifier: string
    zoneIdentifier: string
    siteIdentifier: string
    elevationM: number
    legacyKey: string | null
  }>

const records: Record<string, LevelIdentity> = Object.create(null)
const lookup = new Map<string, LevelIdentity>()
const children = new Map<string, LevelIdentity[]>()
const tree = requireFacilityIdentity('B01')
const forum = requireFacilityIdentity('B06')
for (const row of allocation) {
  const { facilityIdentifier, elevationM, legacyKey } = row
  const parent = facilityIdentities[facilityIdentifier]
  if (!parent || !Number.isFinite(elevationM)) throw Error('Invalid Level ' + row.referenceCode)
  if (parent === tree) {
    const plate = plates.find((p) => p.id === legacyKey)
    if (!plate || plate.z !== elevationM) throw Error('Unmatched Tree Building Level ' + legacyKey)
  } else if (legacyKey !== null) throw Error('Unexpected legacy Level key ' + legacyKey)

  const level = Object.freeze({
    ...identityFields(row, parent),
    facilityIdentifier,
    zoneIdentifier: parent.zoneIdentifier,
    siteIdentifier: parent.siteIdentifier,
    elevationM,
    legacyKey,
  })
  for (const key of [level.identifier, level.referenceCode, legacyKey]) {
    if (key === null) continue
    if (lookup.has(key)) throw Error('Duplicate Level key ' + key)
    lookup.set(key, level)
  }
  records[level.identifier] = level
  const siblings = children.get(facilityIdentifier) ?? []
  if (siblings.some((s) => s.elevationM === elevationM))
    throw Error('Duplicate Level elevation in ' + parent.referenceCode)
  siblings.push(level)
  children.set(facilityIdentifier, siblings)
}
for (const parent of Object.values(facilityIdentities)) {
  const siblings = children.get(parent.identifier)
  const count = parent === tree ? plates.length : parent === forum ? 2 : 1
  if (siblings?.length !== count)
    throw Error('Incomplete Level register for ' + parent.referenceCode)
  Object.freeze(siblings.sort((a, b) => a.referenceCode.localeCompare(b.referenceCode)))
}

export const levelIdentities: Readonly<Record<string, LevelIdentity>> = Object.freeze(records)

/** UUID, full reference code or original Tree Building key. An optional parent constrains lookup. */
export function resolveLevelIdentity(key: string, facility?: string): LevelIdentity | undefined {
  const level = lookup.get(key)
  if (
    facility !== undefined &&
    resolveFacilityIdentity(facility)?.identifier !== level?.facilityIdentifier
  )
    return undefined
  return level
}

export function requireLevelIdentity(key: string, facility?: string): LevelIdentity {
  const level = resolveLevelIdentity(key, facility)
  if (!level) throw RangeError('Unknown Level ' + key)
  return level
}

export function levelsForFacility(key: string): readonly LevelIdentity[] {
  return children.get(requireFacilityIdentity(key).identifier)!
}

/** Match the design datum within one Facility. Intermediate stairs and ramps have no single Level. */
export function levelAtElevation(key: string, elevationM: number) {
  return levelsForFacility(key).find((level) => Math.abs(level.elevationM - elevationM) < 1e-6)
}
