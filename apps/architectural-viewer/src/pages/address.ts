import { resolveSpatialIdentity, spatialIdentities } from '@aesircodeworks/eco-campus/core'
import { representationSchema } from '@aesircodeworks/eco-campus/view/schemas'
import { checks } from './checks'
import type { PageAddress } from './register'

const strings = new Set(['kind', 'form', 'movementMethod', 'visualStyle'])
const outer = new Set(['framing', 'visibility', 'visualStyle'])
const tracking = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
])
const parameters = new Set<string>()
const definitions = representationSchema.$defs as Record<string, { properties?: object }>
for (const definition of Object.values(definitions)) {
  for (const name of Object.keys(definition.properties ?? {})) {
    if (outer.has(name) || tracking.has(name) || name === 'entityIdentifier' || name === 'v')
      throw Error('Reserved Representation field ' + name)
    parameters.add(name)
  }
}

export class AddressError extends Error {
  constructor(readonly kind: 'malformed' | 'unknownEntity' = 'malformed') {
    super(kind === 'unknownEntity' ? 'Unknown Entity' : 'Invalid Page Address')
  }
}

// Normalize only after validation. In particular a duplicate Visibility value is
// an error and an omitted optional parameter must stay absent.
export function canonical<T>(value: T, key = ''): T {
  if (Array.isArray(value)) {
    const items = value.map((item) => canonical(item))
    if (['treatments', 'hiddenGroups', 'annotations', 'variableParameters'].includes(key))
      items.sort()
    return items as T
  }
  if (value !== null && typeof value === 'object') {
    const data = value as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(data)
        .sort()
        .map((k) => [k, canonical(data[k], k)]),
    ) as T
  }
  if (typeof value === 'string' && key.endsWith('Identifier')) return value.toLowerCase() as T
  return Object.is(value, -0) ? (0 as T) : value
}

export function identifierOf(address: PageAddress) {
  return 'view' in address ? address.view.entityIdentifier : address.entityIdentifier
}

export function readPageAddress(input: unknown) {
  if (!checks.address(input)) throw new AddressError()
  const address = canonical(input as PageAddress)
  if (!spatialIdentities[identifierOf(address)]) throw new AddressError('unknownEntity')
  return address
}

function escapeValue(s: string) {
  return encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  )
}

export function encodePageAddress(input: PageAddress) {
  const address = readPageAddress(input)
  const path = '/e/' + spatialIdentities[identifierOf(address)].referenceCode
  if (!('view' in address)) return path
  const { entityIdentifier, representation, ...options } = address.view
  const fields: Record<string, unknown> = { ...representation, ...options }
  return (
    path +
    '?v=1' +
    Object.keys(fields)
      .sort()
      .map((name) => {
        const value = strings.has(name) ? String(fields[name]) : JSON.stringify(fields[name])
        return '&' + name + '=' + escapeValue(value)
      })
      .join('')
  )
}

function decode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    throw new AddressError()
  }
}

// JSON.parse retains just the last occurrence of a duplicate key. Compare
// retained keys against syntactic keys, including nested and escaped aliases.
function parseField(text: string): unknown {
  let retained = 0
  try {
    const field = JSON.parse(text, (_, value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new AddressError()
      if (value !== null && typeof value === 'object' && !Array.isArray(value))
        retained += Object.keys(value).length
      return value
    })
    const tokens = text.match(/"(?:[^"\\]|\\.)*"\s*:?/g) ?? []
    if (tokens.filter((t) => t.endsWith(':')).length !== retained) throw new AddressError()
    return field
  } catch {
    throw new AddressError()
  }
}

// Work on the raw, application-relative URL. URLSearchParams would repair
// malformed escapes, erase a bare '?' and turn '+' into space in names.
export function decodePageAddress(url: string): PageAddress {
  const path = /^\/e\/([^/?]+)(?:\?(.+))?$/.exec(url)
  if (!path || /[\u0000-\u0020\u007f#]/.test(url)) throw new AddressError()
  const code = decode(path[1])
  if (!/^[A-Z]{3}-(?:SIT|ZON|FAC|LVL|SPC|SUB)-[0-9]{6}$/.test(code)) throw new AddressError()
  const entityIdentifier = resolveSpatialIdentity(code)?.identifier
  if (!entityIdentifier) throw new AddressError('unknownEntity')
  const fields = new Map<string, string>()
  for (const pair of path[2]?.split('&') ?? []) {
    const split = pair.indexOf('=')
    if (split <= 0) throw new AddressError()
    const name = decode(pair.slice(0, split))
    if (fields.has(name)) throw new AddressError()
    fields.set(name, decode(pair.slice(split + 1).replaceAll('+', ' ')))
  }
  for (const key of tracking) fields.delete(key)
  if (!fields.size) return readPageAddress({ version: 1, entityIdentifier })
  if (fields.get('v') !== '1') throw new AddressError()
  fields.delete('v')
  const representation: Record<string, unknown> = {}
  const options: Record<string, unknown> = {}
  for (const [name, text] of fields) {
    if (!outer.has(name) && !parameters.has(name)) throw new AddressError()
    const record = outer.has(name) ? options : representation
    record[name] = strings.has(name) ? text : parseField(text)
  }
  return readPageAddress({ version: 1, view: { entityIdentifier, representation, ...options } })
}
