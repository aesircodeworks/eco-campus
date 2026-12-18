import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import {
  resolveSpatialIdentity,
  siteIdentity,
  requireFacilityIdentity,
  requireLevelIdentity,
} from '../../src/core/identities.js'
import type { Access, Role } from '../../src/destination/places.js'

export function read<T>(name: string): T {
  return JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
}
const directory = '../../assets/navigation/'
export const ajv = new Ajv2020({ strict: true, ownProperties: true, allErrors: true })
ajv.addSchema(read<object>('../../assets/identity/spatial-identity.schema.json'))
export const spatialValidator = ajv.getSchema(
  'urn:aesircodeworks:eco-campus:spatial-identity:2026-12-18',
)!
export const validators = new Map<string, ReturnType<Ajv2020['compile']>>()
const schemas = readdirSync(new URL(directory, import.meta.url)).filter((name) =>
  name.endsWith('.schema.json'),
)
for (const file of schemas) ajv.addSchema(read<object>(directory + file))
for (const file of schemas) {
  const name = file.slice(0, -'.schema.json'.length)
  const validate = ajv.getSchema('urn:aesircodeworks:eco-campus:' + name + ':1')
  assert(validate, name)
  validators.set(name, validate)
}
export function check(schema: string, value: unknown) {
  const validate = validators.get(schema)
  assert(validate, schema)
  if (!validate(value))
    assert.fail(schema + ' ' + ajv.errorsText(validate.errors) + ' ' + JSON.stringify(value))
}

export type Ref = { subjectIdentifier: string; role: string; code?: string }
type ReferenceRow = { subject: string; role: string; code?: string }
type PointRow = ReferenceRow & {
  location: string
  at: [number, number, number]
  policy: Access
  current?: string
}
type TransitionRow =
  | { kind: 'door'; level: string; gate?: string; room?: string }
  | { kind: 'stairs' | 'elevator'; lower: string; upper: string }
type Lookup = { kind: 'door' | 'level' | 'space'; aliases: string[] }
export const rows = read<Record<string, PointRow>>('points.json')
export const passages = read<Record<string, TransitionRow>>('transitions.json')
export const outside = read<Record<string, string[]>>('exterior.json')
export const inside = read<Record<string, Lookup>>('interior.json')

export function entity(key: string) {
  const item = resolveSpatialIdentity(key)
  assert(item, 'Unknown Entity ' + key)
  return item
}
export const exterior = { graph: 'exterior', siteIdentifier: siteIdentity.identifier } as const
export const interior = {
  graph: 'interior',
  facilityIdentifier: requireFacilityIdentity('B01').identifier,
} as const
export type Context = typeof exterior | typeof interior
const matrix: Record<Access, Role[]> = {
  Public: ['visitor', 'hosted', 'resident', 'service'],
  Hosted: ['hosted', 'resident', 'service'],
  Private: ['resident'],
  Resident: ['resident'],
  Service: ['service'],
}
export function policy(accessClass: Access) {
  return {
    accessClass,
    allowedRoles: matrix[accessClass],
    requiresIndividualGrant: accessClass === 'Private',
  }
}
export function position([x, y, z]: readonly number[]) {
  return { frame: 'EC-LOCAL', unit: 'm', x, y, z }
}
export function reference({ subject, role, code }: ReferenceRow): Ref {
  return {
    subjectIdentifier: entity(subject).identifier,
    role,
    ...(code === undefined ? {} : { code }),
  }
}
export const envelope = (value: Ref, version: number | string = 1) => ({
  version,
  namespace: '@aesircodeworks/eco-campus',
  type: 'navigationReference',
  value,
})
export const signature = (r: Ref) =>
  JSON.stringify([r.subjectIdentifier.toLowerCase(), r.role, r.code ?? null])
export function point(k: string) {
  const row = rows[k]
  assert(Object.hasOwn(rows, k), 'Unknown point ' + k)
  return {
    context: row.current ? exterior : interior,
    reference: reference(row),
    target: position(row.at),
    containingIdentifier: entity(row.location).identifier,
    policy: policy(row.policy),
  }
}
export const endpoint = (key: string) => ({
  kind: 'point' as const,
  reference: point(key).reference,
})
export function insideEndpoint(key: string) {
  const { kind } = inside[key]
  if (kind === 'door') return { kind: 'side' as const, transitionKey: key, side: 'outer' }
  if (kind === 'level')
    return { kind: 'level' as const, levelIdentifier: requireLevelIdentity(key, 'B01').identifier }
  return endpoint(key)
}
export type Endpoint = ReturnType<typeof insideEndpoint>
const ranks: Record<string, string[]> = {
  entry: ['FAC'],
  gate: ['FAC'],
  activity: ['SPC', 'SUB'],
  transfer: ['SPC'],
  waypoint: ['SIT', 'ZON', 'SPC'],
}
export function indexPoints(points: [string, ReturnType<typeof point>][]) {
  const index = new Map<string, string>()
  const groups = new Map<string, Ref[]>()
  for (const [key, p] of points) {
    check('navigation-point', p)
    const ref = p.reference
    const subject = entity(ref.subjectIdentifier.toLowerCase())
    const address = entity(p.containingIdentifier.toLowerCase()).spatialAddress
    assert(
      ranks[ref.role].includes(subject.referenceCode.slice(4, 7)),
      'Invalid Subject rank ' + key,
    )
    assert(address.includes(subject.identifier), 'Outside Subject ' + key)
    const scope =
      p.context.graph === 'interior' ? p.context.facilityIdentifier : p.context.siteIdentifier
    assert(subject.spatialAddress.includes(scope), 'Wrong context ' + key)
    const canonical = signature(ref)
    assert(!index.has(canonical), 'Duplicate reference ' + key)
    index.set(canonical, key)
    const group = subject.identifier + '/' + ref.role
    groups.set(group, [...(groups.get(group) ?? []), ref])
  }
  for (const [group, refs] of groups)
    for (const ref of refs)
      assert.equal(ref.code !== undefined, refs.length > 1, 'Discriminator mismatch ' + group)
  return index
}
export const index = indexPoints(Object.keys(rows).map((k) => [k, point(k)]))
export function validateEndpoint(context: Context, e: Endpoint) {
  check('navigation-context', context)
  check('endpoint', e)
  if (e.kind === 'point') {
    const key = index.get(signature(e.reference))
    assert(key, 'Unregistered reference')
    assert.deepEqual(context, point(key).context, 'Wrong graph')
    return key
  }
  assert.deepEqual(context, interior, 'Requires Tree Building')
  if (e.kind === 'level')
    return requireLevelIdentity(e.levelIdentifier.toLowerCase(), 'B01').legacyKey!
  const t = passages[e.transitionKey]
  assert(Object.hasOwn(passages, e.transitionKey), 'Unknown Transition')
  const sides = t.kind === 'door' ? ['outer', 'inner'] : ['lower', 'upper']
  assert(sides.includes(e.side), 'Wrong side')
  return e.transitionKey
}
export class Bindings {
  readonly defaults = new Map<string, Endpoint>()
  readonly aliases = new Map<string, Endpoint>()
  constructor(readonly context: Context) {}
  bind(legacyKey: string, endpoint: Endpoint) {
    check('compatibility', { context: this.context, legacyKey, endpoint })
    validateEndpoint(this.context, endpoint)
    assert(!this.aliases.has(legacyKey), 'Duplicate Legacy Key')
    this.aliases.set(legacyKey, endpoint)
  }
  assign(id: string, endpoint: Endpoint) {
    const entityIdentifier = entity(id.toLowerCase()).identifier
    check('default-resolution', { context: this.context, entityIdentifier, endpoint })
    const key = validateEndpoint(this.context, endpoint)
    assert(!this.defaults.has(entityIdentifier), 'Duplicate default')
    if (endpoint.kind === 'level')
      assert.equal(endpoint.levelIdentifier.toLowerCase(), entityIdentifier)
    else {
      assert.equal(endpoint.kind, 'point')
      assert(
        entity(point(key).containingIdentifier).spatialAddress.includes(entityIdentifier),
        'Unrelated default',
      )
    }
    this.defaults.set(entityIdentifier, endpoint)
  }
}
