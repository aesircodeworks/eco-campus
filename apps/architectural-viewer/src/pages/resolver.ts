import { spatialIdentities, type SpatialIdentity } from '@aesircodeworks/eco-campus/core'
import type { Assessment, Environment, View } from '@aesircodeworks/eco-campus/view'
import {
  AddressError,
  decodePageAddress,
  encodePageAddress,
  identifierOf,
  readPageAddress,
} from './address'
import { bindSupport, type Release } from './capability'
import { pageRegister, validator, type Page, type PageAddress } from './register'

type Resolved = {
  kind: 'resolved'
  page: Page
  entity: SpatialIdentity
  address: PageAddress
  canonicalURL: string
  view: View
  assessment: Assessment
}
export type Resolution =
  | Resolved
  | { kind: 'malformed' | 'unknownEntity' | 'missingPage' }
  | { kind: 'missingDefault'; page: Page; entity: SpatialIdentity }

type Runtime = Pick<Environment, 'geometry' | 'movement'> & { release?: Release }

export function createPageResolver({ geometry, movement, release }: Runtime = {}) {
  const environment = { geometry, movement, supports: bindSupport(release, geometry) }

  function resolve(read: () => PageAddress): Resolution {
    let address: PageAddress
    try {
      address = read()
    } catch (error) {
      if (error instanceof AddressError) return { kind: error.kind }
      throw error
    }
    const id = identifierOf(address)
    const entity = spatialIdentities[id]
    const page = pageRegister.byIdentifier(id)
    if (!page) return { kind: 'missingPage' }
    const view = 'view' in address ? address.view : pageRegister.defaultView(page)?.view
    if (!view) return { kind: 'missingDefault', page, entity }
    return {
      kind: 'resolved',
      page,
      entity,
      address,
      canonicalURL: encodePageAddress(address),
      view,
      assessment: validator.validate(view, environment),
    }
  }
  const resolveURL = (url: string) => resolve(() => decodePageAddress(url))
  const resolveAddress = (value: unknown) => resolve(() => readPageAddress(value))

  // A change is a complete new request. Never carry an old Level's cut or
  // Endpoint forward implicitly. The router owns the actual history write.
  function navigate(address: PageAddress, currentURL: string, push: (url: string) => void) {
    const next = resolveAddress(address)
    if (
      next.kind === 'resolved' &&
      next.assessment.status !== 'invalid' &&
      next.canonicalURL !== currentURL
    )
      push(next.canonicalURL)
    return next
  }
  return { resolveURL, resolveAddress, navigate }
}

export const pageResolver = createPageResolver()
