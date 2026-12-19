// VP-04 and VP-07. This codec handles the application-relative URL only.
// The caller separately evaluates the decoded View through all four v1 stages.
import assert from 'node:assert/strict'
import {
  spatialIdentities as ids,
  resolveSpatialIdentity as byKey,
} from '../../../packages/eco-campus/src/core/identities.ts'
import { representationSchema } from '../../../packages/eco-campus/src/view/schemas.ts'
import { addr, norm, serial } from './contracts.mjs'

const strings = ['kind', 'form', 'movementMethod', 'visualStyle'],
  outer = ['framing', 'visibility', 'visualStyle']
const enc = (s) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (a) => '%' + a.charCodeAt(0).toString(16).toUpperCase())

export const reserved = ['v', ...outer]
export const tracking = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
]
const allowed = new Set()
for (const def of Object.values(representationSchema.$defs)) {
  for (const key of Object.keys(def.properties ?? {})) {
    assert(![...reserved, ...tracking, 'entityIdentifier'].includes(key), 'Reserved key ' + key)
    allowed.add(key)
  }
}
export function encode(a) {
  assert(addr(a), JSON.stringify(addr.errors))
  const id = (a.entityIdentifier ?? a.view.entityIdentifier).toLowerCase()
  assert(ids[id])
  const url = '/e/' + ids[id].referenceCode
  if (!a.view) return url
  const { entityIdentifier, representation, ...opts } = norm(a.view)
  assert(Object.keys(representation).every((k) => allowed.has(k)))
  const fields = { ...representation, ...opts }
  return (
    url +
    '?v=1' +
    Object.keys(fields)
      .sort()
      .map((k) => '&' + k + '=' + enc(strings.includes(k) ? fields[k] : serial(fields[k])))
      .join('')
  )
}

// JSON.parse collapses duplicate fields. Count syntactic keys and compare with
// retained keys, including escaped spellings and fields inside nested objects.
function parseField(text) {
  let retained = 0
  const value = JSON.parse(text, (_, v) => {
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) retained += Object.keys(v).length
    if (typeof v === 'number') assert(Number.isFinite(v))
    return v
  })
  const tokens = text.match(/"(?:[^"\\]|\\.)*"\s*:?/g) ?? []
  assert.equal(tokens.filter((t) => t.endsWith(':')).length, retained, 'Duplicate JSON key')
  return value
}
export function decode(url) {
  assert(!/[\u0000-\u0020\u007f#]/.test(url))
  const parsed = /^\/e\/([^/?]+)(?:\?(.+))?$/.exec(url)
  assert(parsed)
  const code = decodeURIComponent(parsed[1])
  assert(/^[A-Z]{3}-(?:SIT|ZON|FAC|LVL|SPC|SUB)-[0-9]{6}$/.test(code))
  const id = byKey(code)?.identifier
  assert(id)
  const fields = new Map()
  if (parsed[2]) {
    for (const pair of parsed[2].split('&')) {
      const split = pair.indexOf('=')
      assert(split > 0)
      const name = decodeURIComponent(pair.slice(0, split))
      const value = decodeURIComponent(pair.slice(split + 1).replaceAll('+', ' '))
      assert(!fields.has(name), 'Duplicate key ' + name)
      fields.set(name, value)
    }
  }
  for (const name of tracking) fields.delete(name)
  if (!fields.size) {
    const short = { version: 1, entityIdentifier: id }
    assert(addr(short))
    return short
  }
  assert.equal(fields.get('v'), '1')
  fields.delete('v')
  const view = { entityIdentifier: id, representation: Object.create(null) }
  for (const [key, value] of fields) {
    assert(outer.includes(key) || allowed.has(key), 'Unknown key ' + key)
    const field = strings.includes(key) ? value : parseField(value)
    if (outer.includes(key)) view[key] = field
    else view.representation[key] = field
  }
  const a = { version: 1, view }
  assert(addr(a))
  return norm(a)
}
