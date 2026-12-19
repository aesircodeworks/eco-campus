import {
  resolveSpatialIdentity,
  spatialIdentities,
  spaceIdentities,
  type SpatialIdentity,
} from '@aesircodeworks/eco-campus/core'
import { createViewValidator, type DefaultView, type View } from '@aesircodeworks/eco-campus/view'
import { checks } from './checks'

export const application = '@aesircodeworks/architectural-viewer'
export type Page = Readonly<{ application: typeof application; entityIdentifier: string }>
export type PageAddress = { version: 1; entityIdentifier: string } | { version: 1; view: View }
export const validator = createViewValidator(checks)

function freezeRecord<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freezeRecord(item)
    Object.freeze(value)
  }
  return value
}

const isolated = new Set(
  Object.values(spaceIdentities)
    .filter((s) => s.spans.length > 1)
    .flatMap((s) => s.spans),
)
const ranks = ['Site', 'Zone', 'Facility', 'Level', 'Space', 'Subspace'] as const
export function rankOf(entity: SpatialIdentity) {
  return ranks[entity.spatialAddress.length - 1]
}

function initialView({ identifier }: SpatialIdentity): DefaultView {
  return {
    application,
    view: {
      entityIdentifier: identifier,
      representation: {
        kind: 'axonometric',
        observerAzimuthDeg: 135,
        observerInclinationDeg: 35.264389682754654,
      },
      framing: { mode: 'fit' },
      ...(isolated.has(identifier)
        ? { visibility: { scope: 'viewSubject', treatments: ['isolateLevel'] } }
        : {}),
      visualStyle: 'whiteModel',
    },
  }
}

// Only the two frozen fields are persisted in a Page. All relationships use the
// registered Spatial Address. Spans determines visibility, never parentage.
function register() {
  const pages = new Map<string, Page>()
  const defaults = new Map<string, DefaultView>()
  const children = new Map<string, Page[]>()
  const parents = new Map<string, Page>()
  const records = Object.values(spatialIdentities)
  for (const entity of records) {
    const id = entity.identifier
    const page = { application, entityIdentifier: id } as const
    const record = initialView(entity)
    if (
      pages.has(id) ||
      !checks.page(page) ||
      !checks.defaultView(record) ||
      record.application !== application ||
      record.view.entityIdentifier !== id ||
      validator.validate(record.view).status === 'invalid'
    )
      throw Error('Invalid Page binding ' + entity.referenceCode)
    pages.set(id, Object.freeze(page))
    defaults.set(id, freezeRecord(record))
    children.set(id, [])
  }
  for (const { identifier, spatialAddress } of records) {
    if (spatialAddress.at(-1) !== identifier || spatialAddress.length > ranks.length)
      throw Error('Invalid Spatial Address')
    if (spatialAddress.length === 1) continue
    const parent = pages.get(spatialAddress.at(-2)!)
    if (!parent) throw Error('Missing parent Page')
    const ancestry = spatialIdentities[parent.entityIdentifier].spatialAddress
    if (
      ancestry.length !== spatialAddress.length - 1 ||
      ancestry.some((id, i) => spatialAddress[i] !== id)
    )
      throw Error('Inconsistent parent Page')
    parents.set(identifier, parent)
    children.get(parent.entityIdentifier)!.push(pages.get(identifier)!)
  }
  if (pages.size - parents.size !== 1) throw Error('Expected one Site Page')
  for (const items of children.values()) Object.freeze(items)
  return Object.freeze({
    pages: Object.freeze([...pages.values()]),
    byIdentifier: (id: string) => pages.get(id.toLowerCase()),
    byCode(code: string) {
      const entity = resolveSpatialIdentity(code)
      return entity?.referenceCode === code ? pages.get(entity.identifier) : undefined
    },
    parent: (page: Page) => parents.get(page.entityIdentifier),
    children: (page: Page): readonly Page[] => children.get(page.entityIdentifier) ?? [],
    defaultView: (page: Page) => defaults.get(page.entityIdentifier),
  })
}
export const pageRegister = register()
