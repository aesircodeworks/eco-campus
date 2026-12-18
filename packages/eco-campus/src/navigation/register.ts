import {
  requireFacilityIdentity,
  requireLevelIdentity,
  resolveSpatialIdentity,
  siteIdentity,
} from '../core/identities.js'
import { freezeData, type Frozen } from '../core/register.js'
import { accessPolicy } from './policy.js'
import {
  exteriorDefaults,
  exteriorPoints,
  interiorDefaults,
  interiorPoints,
  passages,
} from './allocation.js'

export type NavigationRole = 'entry' | 'gate' | 'activity' | 'transfer' | 'waypoint'
export type NavigationReference = Readonly<{
  subjectIdentifier: string
  role: NavigationRole
  code?: string
}>
export type NavigationReferenceDocument = Readonly<{
  version: 1
  namespace: '@aesircodeworks/eco-campus'
  type: 'navigationReference'
  value: NavigationReference
}>
export type NavigationContext =
  | Readonly<{ graph: 'exterior'; siteIdentifier: string }>
  | Readonly<{ graph: 'interior'; facilityIdentifier: string }>
export type NavigationEndpoint =
  | Readonly<{ kind: 'point'; reference: NavigationReference }>
  | Readonly<{ kind: 'level'; levelIdentifier: string }>
  | Readonly<{ kind: 'side'; transitionKey: string; side: 'outer' | 'inner' | 'lower' | 'upper' }>
export type NavigationInput =
  string | NavigationEndpoint | NavigationReference | NavigationReferenceDocument

export const exteriorContext = Object.freeze({
  graph: 'exterior',
  siteIdentifier: siteIdentity.identifier,
} as const)
export const interiorContext = Object.freeze({
  graph: 'interior',
  facilityIdentifier: requireFacilityIdentity('B01').identifier,
} as const)
export function physicalPosition([x, y, z]: readonly number[]) {
  return { frame: 'EC-LOCAL', unit: 'm', x, y, z } as const
}
export type NavigationPoint = Frozen<{
  context: NavigationContext
  reference: NavigationReference
  target: ReturnType<typeof physicalPosition>
  containingIdentifier: string
  policy: ReturnType<typeof accessPolicy>
}>

function entity(code: string) {
  const row = resolveSpatialIdentity(code)
  if (!row) throw Error('Unknown navigation Entity ' + code)
  return row
}
const referenceKey = (ref: NavigationReference) =>
  JSON.stringify([ref.subjectIdentifier.toLowerCase(), ref.role, ref.code ?? null])
const references = new Map<string, NavigationEndpoint>()
const sources = new Map<NavigationEndpoint, string>()
const points = new Map<NavigationEndpoint, NavigationPoint>()
const exterior = new Map<string, NavigationEndpoint>()
const interior = new Map<string, NavigationEndpoint>()
const sides = new Map<string, Map<string, NavigationEndpoint>>()
const levels = new Map<string, NavigationEndpoint>()
const ranks: Record<NavigationRole, readonly string[]> = {
  entry: ['FAC'],
  gate: ['FAC'],
  activity: ['SPC', 'SUB'],
  transfer: ['SPC'],
  waypoint: ['SIT', 'ZON', 'SPC'],
}
function allocate(
  context: NavigationContext,
  allocations: typeof exteriorPoints,
  keys: Map<string, NavigationEndpoint>,
) {
  return allocations.map(([key, subject, role, code, containing, at, access]) => {
    const subjectIdentifier = entity(subject).identifier
    const location = entity(containing)
    const scope = context.graph === 'interior' ? context.facilityIdentifier : context.siteIdentifier
    if (
      !ranks[role].includes(subject.slice(4, 7)) ||
      !entity(subject).spatialAddress.includes(scope) ||
      !location.spatialAddress.includes(subjectIdentifier)
    )
      throw Error('Invalid navigation Subject ' + key)
    const reference = { subjectIdentifier, role, ...(code === null ? {} : { code }) }
    const signature = referenceKey(reference)
    if (keys.has(key) || references.has(signature)) throw Error('Duplicate Navigation Point ' + key)
    const point = freezeData({
      context,
      reference,
      target: physicalPosition(at),
      containingIdentifier: location.identifier,
      policy: accessPolicy(access),
    })
    const endpoint = Object.freeze({ kind: 'point', reference } as const)
    references.set(signature, endpoint)
    sources.set(endpoint, key)
    points.set(endpoint, point)
    keys.set(key, endpoint)
    return point
  })
}
const outside = allocate(exteriorContext, exteriorPoints, exterior)
const inside = allocate(interiorContext, interiorPoints, interior)

function levelSide(code: string) {
  const level = requireLevelIdentity(code, 'B01')
  return {
    levelIdentifier: level.identifier,
    policy: accessPolicy(level.legacyKey === 'L00' ? 'Public' : 'Hosted'),
  }
}
function transition(key: string, row: (typeof passages)[string]) {
  const context = interiorContext
  if (row.kind === 'door') {
    const outer = levelSide(row.level)
    const room = row.room ? entity(row.room) : undefined
    const activity = room && inside.find((p) => p.reference.subjectIdentifier === room.identifier)
    if (room && (!activity || !room.spatialAddress.includes(outer.levelIdentifier)))
      throw Error('Invalid door Space ' + key)
    const inner = activity ? { ...outer, policy: activity.policy } : outer
    const gate = row.gate ? exterior.get(row.gate) : undefined
    if (
      row.gate &&
      (gate?.kind !== 'point' ||
        gate.reference.role !== 'gate' ||
        gate.reference.subjectIdentifier !== context.facilityIdentifier)
    )
      throw Error('Invalid gate link ' + key)
    return freezeData({
      context,
      key,
      kind: row.kind,
      stepFree: true,
      sides: { outer, inner },
      policy: outer.policy,
      ...(gate?.kind === 'point' ? { gate: gate.reference } : {}),
    } as const)
  }
  const lower = requireLevelIdentity(row.lower, 'B01'),
    upper = requireLevelIdentity(row.upper, 'B01')
  if (lower.elevationM >= upper.elevationM || (row.kind === 'elevator' && upper.legacyKey === 'RF'))
    throw Error('Invalid vertical transition ' + key)
  return freezeData({
    context,
    key,
    kind: row.kind,
    stepFree: row.kind === 'elevator',
    sides: { lower: levelSide(row.lower), upper: levelSide(row.upper) },
    policy: accessPolicy('Hosted'),
  } as const)
}
export type NavigationTransition = ReturnType<typeof transition>
const transitions = new Map<string, NavigationTransition>()
for (const [key, row] of Object.entries(passages)) {
  const link = transition(key, row)
  transitions.set(key, link)
  const ends = new Map<string, NavigationEndpoint>()
  const names = link.kind === 'door' ? (['outer', 'inner'] as const) : (['lower', 'upper'] as const)
  for (const side of names)
    ends.set(side, Object.freeze({ kind: 'side', transitionKey: key, side }))
  sides.set(key, ends)
}
export function navigationTransition(key: string) {
  return transitions.get(key)
}

// Register all Level and door aliases separately from point identity. A Level
// endpoint selects available regions only when the current mesh is queried.
for (const [code, key] of Object.entries(interiorDefaults)) {
  if (!code.startsWith('ECO-LVL-')) continue
  const level = requireLevelIdentity(code, 'B01')
  if (level.legacyKey !== key || interior.has(key)) throw Error('Invalid Level key ' + key)
  const endpoint = Object.freeze({ kind: 'level', levelIdentifier: level.identifier } as const)
  levels.set(level.identifier, endpoint)
  interior.set(key, endpoint)
}
for (const [key, link] of transitions) {
  if (link.kind !== 'door') continue
  if (interior.has(key)) throw Error('Duplicate door key ' + key)
  interior.set(key, sides.get(key)!.get('outer')!)
}

function bind(
  context: NavigationContext,
  keys: Map<string, NavigationEndpoint>,
  rules: typeof exteriorDefaults,
) {
  const aliases = new Map<string, NavigationEndpoint>()
  const byEntity = new Map<string, NavigationEndpoint>()
  const names = new Map<NavigationEndpoint, string[]>()
  const defaults = Object.entries(rules).map(([code, key]) => {
    const endpoint = keys.get(key)
    const entityIdentifier = entity(code).identifier
    if (!endpoint || byEntity.has(entityIdentifier))
      throw Error('Invalid navigation default ' + code)
    if (
      endpoint.kind === 'level'
        ? endpoint.levelIdentifier !== entityIdentifier
        : !entity(points.get(endpoint)!.containingIdentifier).spatialAddress.includes(
            entityIdentifier,
          )
    )
      throw Error('Unrelated navigation default ' + code)
    byEntity.set(entityIdentifier, endpoint)
    const inputs = names.get(endpoint) ?? []
    inputs.push(entityIdentifier, code)
    if (context.graph === 'exterior' && code.startsWith('ECO-LVL-')) {
      const drawing = requireLevelIdentity(code).legacyKey
      if (drawing) inputs.push(drawing)
    }
    names.set(endpoint, inputs)
    return { context, entityIdentifier, endpoint }
  })
  for (const [key, endpoint] of keys) {
    const inputs = [key, ...(names.get(endpoint) ?? [])]
    // Expand only the registered suffixes once. Never split an incoming string.
    if (context.graph === 'exterior' && (key.endsWith('.inside') || key.endsWith('.sample'))) {
      const suffix = key.slice(key.lastIndexOf('.'))
      const facility = requireFacilityIdentity(key.slice(0, -suffix.length))
      inputs.push(facility.identifier + suffix, facility.referenceCode + suffix)
    }
    for (const input of inputs) {
      if (aliases.has(input)) throw Error('Duplicate navigation alias ' + input)
      aliases.set(input, endpoint)
    }
  }
  const compatibility = Array.from(aliases, ([legacyKey, endpoint]) => ({
    context,
    legacyKey,
    endpoint,
  }))
  return { aliases, byEntity, records: freezeData({ defaults, compatibility }) }
}
const siteBindings = bind(exteriorContext, exterior, exteriorDefaults)
const treeBindings = bind(interiorContext, interior, interiorDefaults)
export const exteriorRecords = freezeData({
  context: exteriorContext,
  points: outside,
  ...siteBindings.records,
})
export const interiorGraph = freezeData({
  context: interiorContext,
  points: inside,
  connections: [...transitions.values()],
  ...treeBindings.records,
})

// Match the closed v1 shapes at the package boundary. A valid UUID can still
// name the wrong Subject or graph. Keep raw legacy strings case-sensitive.
function fields(value: object, ...keys: string[]) {
  return Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k))
}
function resolveReference(context: NavigationContext, value: NavigationReference) {
  if (
    !value ||
    typeof value !== 'object' ||
    typeof value.subjectIdentifier !== 'string' ||
    typeof value.role !== 'string'
  )
    return
  if (Object.hasOwn(value, 'code')) {
    if (typeof value.code !== 'string' || !fields(value, 'subjectIdentifier', 'role', 'code'))
      return
  } else if (!fields(value, 'subjectIdentifier', 'role')) return
  const endpoint = references.get(referenceKey(value))
  if (endpoint && points.get(endpoint)?.context.graph === context.graph) return endpoint
}

/** Resolve a v1 address without testing whether a path is available right now. */
export function resolveNavigationEndpoint(
  context: NavigationContext,
  input: NavigationInput,
): NavigationEndpoint | undefined {
  if (!context || typeof context !== 'object') return
  const site = context.graph === 'exterior'
  if (site) {
    if (
      !fields(context, 'graph', 'siteIdentifier') ||
      typeof context.siteIdentifier !== 'string' ||
      context.siteIdentifier.toLowerCase() !== exteriorContext.siteIdentifier
    )
      return
  } else if (
    context.graph !== 'interior' ||
    !fields(context, 'graph', 'facilityIdentifier') ||
    typeof context.facilityIdentifier !== 'string' ||
    context.facilityIdentifier.toLowerCase() !== interiorContext.facilityIdentifier
  )
    return
  if (typeof input === 'string') {
    const bindings = site ? siteBindings : treeBindings
    const spatial = resolveSpatialIdentity(input)
    return spatial ? bindings.byEntity.get(spatial.identifier) : bindings.aliases.get(input)
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  if ('type' in input) {
    if (
      input.type === 'navigationReference' &&
      input.namespace === '@aesircodeworks/eco-campus' &&
      input.version === 1 &&
      fields(input, 'version', 'namespace', 'type', 'value')
    )
      return resolveReference(context, input.value)
    return
  }
  if (!('kind' in input)) return resolveReference(context, input)
  if (input.kind === 'point' && fields(input, 'kind', 'reference'))
    return resolveReference(context, input.reference)
  if (site) return
  if (
    input.kind === 'level' &&
    fields(input, 'kind', 'levelIdentifier') &&
    typeof input.levelIdentifier === 'string'
  )
    return levels.get(input.levelIdentifier.toLowerCase())
  if (input.kind === 'side' && fields(input, 'kind', 'transitionKey', 'side'))
    return sides.get(input.transitionKey)?.get(input.side)
}

export function resolveNavigationPoint(context: NavigationContext, input: NavigationInput) {
  const endpoint = resolveNavigationEndpoint(context, input)
  return endpoint && points.get(endpoint)
}

export function navigationSourceKey(context: NavigationContext, input: NavigationInput) {
  const endpoint = resolveNavigationEndpoint(context, input)
  return endpoint && sources.get(endpoint)
}
