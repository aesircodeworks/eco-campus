import {
  requireSpaceIdentity,
  requireSubspaceIdentity,
  spacesForLevel,
  subspacesForSpace,
} from '../core/spaces.js'
import { levelsForFacility, requireLevelIdentity } from '../core/levels.js'
import { siteIdentity, requireZoneIdentity } from '../core/site-zones.js'
import type { Object3D } from 'three'
import { requireFacilityIdentity } from '../core/facilities.js'

export function tagSite(object: Object3D) {
  object.userData.siteIdentifier = siteIdentity.identifier
  object.userData.referenceCode = siteIdentity.referenceCode
  object.userData.spatialAddress = siteIdentity.spatialAddress
}

export function tagZone(object: Object3D, key: string) {
  const zone = requireZoneIdentity(key)
  object.userData.siteIdentifier = zone.siteIdentifier
  object.userData.zoneIdentifier = zone.identifier
  object.userData.referenceCode = zone.referenceCode
  object.userData.spatialAddress = zone.spatialAddress
}

/** Keep Three.js names and picking keys stable for drawing and animation controllers. */
export function tagFacility(object: Object3D, key: string) {
  const { identifier, referenceCode, siteIdentifier, zoneIdentifier, spatialAddress } =
    requireFacilityIdentity(key)
  object.userData.siteIdentifier = siteIdentifier
  object.userData.zoneIdentifier = zoneIdentifier
  object.userData.spatialAddress = spatialAddress
  object.userData.facilityIdentifier = identifier
  object.userData.levelIdentifiers = levelsForFacility(identifier).map((level) => level.identifier)
  object.userData.spaceIdentifiers = levelsForFacility(identifier).flatMap((l) =>
    spacesForLevel(l.identifier).map((s) => s.identifier),
  )
  object.userData.referenceCode = referenceCode
}
/** The plate keeps its drawing key for animation, with a Level address for spatial consumers. */
export function tagTreeLevel(object: Object3D, key: string) {
  tagLevel(object, requireLevelIdentity(key, 'B01').identifier)
}

export function tagLevel(object: Object3D, key: string) {
  const level = requireLevelIdentity(key)
  tagFacility(object, level.facilityIdentifier)
  object.userData.levelIdentifier = level.identifier
  object.userData.levelIdentifiers = [level.identifier]
  object.userData.spaceIdentifiers = spacesForLevel(level.identifier).map((s) => s.identifier)
  object.userData.referenceCode = level.referenceCode
  object.userData.spatialAddress = level.spatialAddress
}

export function tagSpace(object: Object3D, key: string) {
  const space = requireSpaceIdentity(key)
  Object.assign(object.userData, {
    siteIdentifier: space.siteIdentifier,
    zoneIdentifier: space.zoneIdentifier,
    facilityIdentifier: space.facilityIdentifier,
    levelIdentifier: space.levelIdentifier,
    spaceIdentifier: space.identifier,
    subspaceIdentifiers: subspacesForSpace(space.identifier).map((s) => s.identifier),
    referenceCode: space.referenceCode,
    spatialAddress: space.spatialAddress,
  })
  return space
}
export function tagSubspace(object: Object3D, key: string) {
  const part = requireSubspaceIdentity(key)
  tagSpace(object, part.spaceIdentifier)
  delete object.userData.subspaceIdentifiers
  Object.assign(object.userData, {
    subspaceIdentifier: part.identifier,
    referenceCode: part.referenceCode,
    spatialAddress: part.spatialAddress,
  })
}
