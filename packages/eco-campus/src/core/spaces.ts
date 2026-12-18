import spaces from '../../assets/identity/spaces.json' with { type: 'json' }
import subdivisions from '../../assets/identity/subspaces.json' with { type: 'json' }
import { levelIdentities, requireLevelIdentity, resolveLevelIdentity } from './levels.js'
import { identityFields, type SpatialIdentity } from './site-zones.js'

type Location = SpatialIdentity &
  Readonly<{
    siteIdentifier: string
    zoneIdentifier: string
    facilityIdentifier: string
    levelIdentifier: string
    legacyKey: string | null
    stopKey: string | null
  }>
export type SpaceIdentity = Location & Readonly<{ spans: readonly string[] }>
export type SubspaceIdentity = Location & Readonly<{ spaceIdentifier: string }>

// Drawing aliases belong only to their rank. Neither names nor graph stops are identity keys.
function index<T extends Location>() {
  const byId: Record<string, T> = Object.create(null)
  const byKey = new Map<string, T>()
  const children = new Map<string, T[]>()
  const empty: readonly T[] = Object.freeze([])
  function insert(record: T, parent: string) {
    for (const key of [record.identifier, record.referenceCode, record.legacyKey]) {
      if (key === null) continue
      if (!key || byKey.has(key)) throw Error('Duplicate spatial key ' + key)
      byKey.set(key, record)
    }
    byId[record.identifier] = record
    const list = children.get(parent) ?? []
    list.push(record)
    children.set(parent, list)
  }
  function finish() {
    for (const list of children.values()) Object.freeze(list)
    return Object.freeze(byId)
  }
  return {
    insert,
    finish,
    resolve: (key: string) => byKey.get(key),
    children: (id: string): readonly T[] => children.get(id) ?? empty,
  }
}

const rooms = index<SpaceIdentity>()
const parts = index<SubspaceIdentity>()
for (const row of spaces) {
  const { levelIdentifier, spans, legacyKey, stopKey } = row
  const level = levelIdentities[levelIdentifier]
  if (
    !level ||
    spans[0] !== levelIdentifier ||
    new Set(spans).size !== spans.length ||
    spans.some(
      (id, i) =>
        levelIdentities[id]?.facilityIdentifier !== level.facilityIdentifier ||
        (i > 0 && levelIdentities[id].elevationM <= levelIdentities[spans[i - 1]].elevationM),
    )
  )
    throw Error('Invalid Level span for ' + row.referenceCode)
  const { siteIdentifier, zoneIdentifier, facilityIdentifier } = level
  rooms.insert(
    Object.freeze({
      ...identityFields(row, level),
      siteIdentifier,
      zoneIdentifier,
      facilityIdentifier,
      levelIdentifier,
      spans: Object.freeze([...spans]),
      legacyKey,
      stopKey,
    }),
    levelIdentifier,
  )
}
export const spaceIdentities = rooms.finish()
for (const level of Object.values(levelIdentities)) {
  if (!rooms.children(level.identifier).length) throw Error('No Space for ' + level.referenceCode)
}
for (const row of subdivisions) {
  const { spaceIdentifier, legacyKey, stopKey } = row
  const parent = spaceIdentities[spaceIdentifier]
  if (!parent) throw Error('Unknown Space for ' + row.referenceCode)
  const { siteIdentifier, zoneIdentifier, facilityIdentifier, levelIdentifier } = parent
  parts.insert(
    Object.freeze({
      ...identityFields(row, parent),
      siteIdentifier,
      zoneIdentifier,
      facilityIdentifier,
      levelIdentifier,
      spaceIdentifier,
      legacyKey,
      stopKey,
    }),
    spaceIdentifier,
  )
}
export const subspaceIdentities = parts.finish()

export function resolveSpaceIdentity(key: string, level?: string) {
  const record = rooms.resolve(key)
  if (level !== undefined && resolveLevelIdentity(level)?.identifier !== record?.levelIdentifier)
    return undefined
  return record
}
export function requireSpaceIdentity(key: string, level?: string) {
  const record = resolveSpaceIdentity(key, level)
  if (!record) throw RangeError('Unknown Space ' + key)
  return record
}
export function resolveSubspaceIdentity(key: string, space?: string) {
  const record = parts.resolve(key)
  if (space !== undefined && resolveSpaceIdentity(space)?.identifier !== record?.spaceIdentifier)
    return undefined
  return record
}
export function requireSubspaceIdentity(key: string, space?: string) {
  const record = resolveSubspaceIdentity(key, space)
  if (!record) throw RangeError('Unknown Subspace ' + key)
  return record
}

/** Only direct children. A spanning Space appears under its base Level once. */
export function spacesForLevel(key: string) {
  return rooms.children(requireLevelIdentity(key).identifier)
}
export function subspacesForSpace(key: string) {
  return parts.children(requireSpaceIdentity(key).identifier)
}
