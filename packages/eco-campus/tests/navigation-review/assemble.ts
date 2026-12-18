import assert from 'node:assert/strict'
import { requireLevelIdentity } from '../../src/core/identities.js'
import { surfaces } from '../../src/destination/network.js'
import {
  Bindings,
  check,
  endpoint,
  entity,
  exterior,
  inside,
  insideEndpoint,
  interior,
  outside,
  passages,
  point,
  policy,
  position,
  read,
  rows,
  validateEndpoint,
  type Context,
} from './registry.js'

export const rules = read<Record<Context['graph'], Record<string, string>>>('defaults.json')

function levelSide(code: string) {
  const level = requireLevelIdentity(code, 'B01')
  return {
    levelIdentifier: level.identifier,
    policy: policy(level.legacyKey === 'L00' ? 'Public' : 'Hosted'),
  }
}
export function transition(key: string) {
  const row = passages[key]
  assert(Object.hasOwn(passages, key), 'Unknown Transition')
  const common = { context: interior, key, kind: row.kind, stepFree: row.kind !== 'stairs' }
  if (row.kind === 'door') {
    const outer = levelSide(row.level)
    const room = row.room && Object.values(rows).find((p) => p.subject === row.room)
    if (row.room) assert(room, 'Missing room point')
    const inner = room ? { ...outer, policy: policy(room.policy) } : outer
    return {
      ...common,
      sides: { outer, inner },
      policy: outer.policy,
      ...(row.gate ? { gate: point(row.gate).reference } : {}),
    }
  }
  const sides = { lower: levelSide(row.lower), upper: levelSide(row.upper) }
  return { ...common, sides, policy: policy('Hosted') }
}
export function validateTransition(candidate: ReturnType<typeof transition>) {
  check('transition', candidate)
  const row = passages[candidate.key]
  assert(Object.hasOwn(passages, candidate.key), 'Unknown Transition')
  assert.equal(row.kind, candidate.kind)
  if ('gate' in candidate && candidate.gate) {
    validateEndpoint(exterior, { kind: 'point', reference: candidate.gate })
    assert.equal(
      candidate.gate.subjectIdentifier,
      interior.facilityIdentifier,
      'Wrong gate Facility',
    )
  }
  if ('lower' in candidate.sides) {
    const from = requireLevelIdentity(candidate.sides.lower.levelIdentifier, 'B01')
    const to = requireLevelIdentity(candidate.sides.upper.levelIdentifier, 'B01')
    assert(from.elevationM < to.elevationM, 'Reversed Levels')
    if (candidate.kind === 'elevator') assert.notEqual(to.legacyKey, 'RF', 'Roof requires stairs')
  } else {
    assert.equal(
      candidate.sides.inner.levelIdentifier,
      candidate.sides.outer.levelIdentifier,
      'Door crosses Levels',
    )
  }
  assert.deepEqual(candidate, transition(candidate.key), 'Transition disagrees with its register')
}

export function bindings(context: Context) {
  const b = new Bindings(context)
  const isExterior = context.graph === 'exterior'
  for (const [code, key] of Object.entries(rules[context.graph])) {
    b.assign(entity(code).identifier, isExterior ? endpoint(key) : insideEndpoint(key))
  }
  if (isExterior) {
    for (const [key, inputs] of Object.entries(outside))
      for (const input of inputs) b.bind(input, endpoint(key))
  } else {
    for (const [key, { aliases }] of Object.entries(inside))
      for (const input of aliases) b.bind(input, insideEndpoint(key))
  }
  return b
}

function graph(context: Context) {
  const b = bindings(context)
  const points = Object.keys(rows)
    .map(point)
    .filter((p) => p.context.graph === context.graph)
  const connections =
    context.graph === 'exterior'
      ? surfaces.map((s, i) => ({
          context,
          key: String(i),
          kind: 'path',
          path: s.id,
          a: position(s.a),
          b: position(s.b),
          width: s.width,
          stepFree: !s.stairs,
          policy: policy(s.access),
        }))
      : Object.keys(passages).map(transition)
  if (context.graph === 'interior')
    for (const key of Object.keys(passages)) validateTransition(transition(key))
  return {
    context,
    points,
    connections,
    defaults: Array.from(b.defaults, ([entityIdentifier, endpoint]) => ({
      context,
      entityIdentifier,
      endpoint,
    })),
    compatibility: Array.from(b.aliases, ([legacyKey, endpoint]) => ({
      context,
      legacyKey,
      endpoint,
    })),
  }
}

export function register() {
  const doc = {
    version: 1,
    namespace: '@aesircodeworks/eco-campus',
    type: 'navigationRegister',
    value: { graphs: [graph(exterior), graph(interior)] },
  }
  check('navigation-register', doc)
  return doc
}
