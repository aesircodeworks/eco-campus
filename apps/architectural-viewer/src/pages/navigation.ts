import { siteIdentity, spatialIdentities, type SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import { encodePageAddress } from './address'
import { pageRegister, rankOf, type Page } from './register'

const identity = (page: Page) => spatialIdentities[page.entityIdentifier]

export function pageURL(entity: SpatialIdentity) {
  return encodePageAddress({ version: 1, entityIdentifier: entity.identifier })
}

export function childPages(entity: SpatialIdentity) {
  const page = pageRegister.byIdentifier(entity.identifier)!
  return pageRegister.children(page).map(identity)
}

export function ancestors(entity: SpatialIdentity) {
  return entity.spatialAddress.slice(0, -1).map((id) => spatialIdentities[id])
}

// On an ascent (including Back), reveal the direct child we just left.
export function returningChild(entity: SpatialIdentity, previous?: SpatialIdentity) {
  const depth = entity.spatialAddress.length
  if (previous?.spatialAddress[depth - 1] === entity.identifier)
    return previous.spatialAddress[depth]
}

export function groupStart(index: number, columns: number) {
  return Math.floor(Math.max(0, index) / columns) * columns
}

export function childRank(first: SpatialIdentity) {
  const rank = rankOf(first)
  return rank === 'Facility' ? 'Facilities' : rank + 's'
}

const normalize = (s: string) =>
  s.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

const index = pageRegister.pages.map((page) => {
  const entity = identity(page)
  return { entity, keys: [normalize(entity.name), normalize(entity.referenceCode)] }
})

export function searchPages(text: string) {
  if (!text.trim()) return childPages(siteIdentity)
  const query = normalize(text)
  if (!query) return []
  const matches: SpatialIdentity[][] = [[], [], []]
  for (const { entity, keys } of index) {
    if (keys.includes(query)) matches[0].push(entity)
    else if (keys.some((key) => key.startsWith(query))) matches[1].push(entity)
    else if (keys.some((key) => key.includes(query))) matches[2].push(entity)
  }
  return matches.flat()
}
