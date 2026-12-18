import { navigationSchemas, spatialIdentitySchema } from '../../src/navigation/schemas.js'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  exteriorContext,
  interiorContext,
  getNavigationRegister,
  resolveNavigationEndpoint,
  resolveNavigationPoint,
  resolveStop,
  route,
  type NavigationInput,
} from '../../src/destination/index.js'
import { register as reviewedRegister } from './assemble.js'
import { ajv, check, read } from './registry.js'

const digest = (input: string) => createHash('sha256').update(input).digest('hex')
const frozen = read<{ registerSha256: string; sha256: Record<string, string> }>(
  '../../assets/navigation/baseline-v1.json',
)
const bytes = (file: string) =>
  readFileSync(new URL('../../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const live = getNavigationRegister()
const [exterior, interior] = live.value.graphs

test('Navigation v1 freeze · dictionary, relationships, 17 schemas, five mappings and six spatial files', () => {
  assert.equal(
    digest(bytes('assets/navigation/baseline-v1.json')),
    '5e5b4cb84e1371db502b9d297f528f2a967f354e64fce278f31d8def28466113',
  )
  assert.equal(Object.keys(frozen.sha256).length, 29)
  for (const [file, hash] of Object.entries(frozen.sha256))
    assert.equal(digest(bytes(file)), hash, file)
})

test('Live register matches the complete pre-migration document and passes all schemas', () => {
  check('navigation-register', live)
  assert.deepEqual(live, reviewedRegister())
  assert.equal(digest(JSON.stringify(live)), frozen.registerSha256)
  assert.equal(getNavigationRegister(), live)
  for (const graph of live.value.graphs) {
    assert(Object.isFrozen(graph.points))
    assert(Object.isFrozen(graph.compatibility))
    assert(Object.isFrozen(graph.connections))
    for (const p of graph.points) {
      assert(Object.isFrozen(p.reference))
      assert(Object.isFrozen(p.policy.allowedRoles))
    }
  }
})

test('Both production resolvers round-trip 681 scoped aliases, 205 defaults and all 167 typed references', () => {
  for (const graph of live.value.graphs) {
    const { context } = graph
    const other = context.graph === 'exterior' ? interiorContext : exteriorContext
    for (const { endpoint, legacyKey } of graph.compatibility) {
      assert.deepEqual(resolveNavigationEndpoint(context, legacyKey), endpoint, legacyKey)
      assert.deepEqual(
        resolveNavigationEndpoint(context, structuredClone(endpoint)),
        endpoint,
        legacyKey,
      )
    }
    for (const { entityIdentifier, endpoint } of graph.defaults) {
      assert.deepEqual(resolveNavigationEndpoint(context, entityIdentifier), endpoint)
    }
    for (const point of graph.points) {
      const ref = point.reference
      const mixed = { ...ref, subjectIdentifier: ref.subjectIdentifier.toUpperCase() }
      const doc = {
        version: 1,
        namespace: live.namespace,
        type: 'navigationReference',
        value: mixed,
      } as const
      check('navigation-reference', doc)
      for (const input of [ref, mixed, doc, { kind: 'point', reference: ref } as const]) {
        assert.equal(resolveNavigationPoint(context, input), point)
        assert.equal(resolveNavigationEndpoint(other, input), undefined)
        if (context.graph === 'exterior') assert.equal(resolveStop(input)?.reference, ref)
      }
    }
  }
  assert.equal(resolveStop('A2')?.kind, 'transfer')
  assert.equal(resolveStop('ECO-LVL-000015'), resolveStop('A2'))
  assert.equal(resolveStop('ECO-FAC-000003.sample'), resolveStop('B03.sample'))
  assert.equal(resolveNavigationEndpoint(exteriorContext, 'L00')?.kind, 'point')
  assert.equal(resolveNavigationEndpoint(interiorContext, 'L00')?.kind, 'level')
  assert.equal(resolveNavigationEndpoint(interiorContext, 'E08')?.kind, 'side')
})

test('Live graphs reject wrong scopes, unregistered identities, partial references and malformed documents', () => {
  const ref = resolveStop('E08')!.reference
  const doc = { version: 1, namespace: live.namespace, type: 'navigationReference', value: ref }
  for (const bad of [
    null,
    {},
    { ...ref, code: null },
    { ...ref, code: 'wrong' },
    { role: ref.role, subjectIdentifier: ref.subjectIdentifier },
    { ...ref, role: 'inside' },
    { ...ref, role: 'interior' },
    { ...ref, code: 'E08' },
    { ...ref, x: 1 },
    { ...doc, type: 'navigationPoint' },
    { ...doc, namespace: 'other' },
    { ...doc, version: 2 },
    { ...doc, extra: true },
    { kind: 'point', reference: ref, region: 0 },
    { kind: 'point', reference: null },
    'E08.foo',
    'B03.SAMPLE',
    'B05.inside.fake',
    'ECO-FAC-000001.north',
    '__proto__',
    'toString',
  ])
    assert.equal(resolveNavigationEndpoint(exterior.context, bad as NavigationInput), undefined)
  assert.equal(
    resolveNavigationEndpoint(
      { ...interiorContext, facilityIdentifier: resolveStop('B07')!.reference.subjectIdentifier },
      'E01',
    ),
    undefined,
  )
  for (const [transitionKey, side] of [
    ['E01', 'upper'],
    ['stairs:L01:up', 'inner'],
    ['lift:L03:RF', 'upper'],
    ['missing', 'outer'],
  ] as const)
    assert.equal(
      resolveNavigationEndpoint(interior.context, { kind: 'side', transitionKey, side }),
      undefined,
    )
  assert.equal(
    resolveNavigationEndpoint(interior.context, {
      kind: 'level',
      levelIdentifier: resolveStop('A2')!.levelIdentifier!,
    }),
    undefined,
  )
  assert.equal(resolveNavigationEndpoint(interior.context, 'lift:L00'), undefined)
  assert.equal(resolveNavigationEndpoint(interior.context, 'stairs:L01:up'), undefined)
})

test('Typed exterior routes preserve role restrictions, path geometry and blocking', () => {
  const start = resolveStop('A1')!.reference,
    gate = resolveStop('E01')!.reference
  assert.deepEqual(route(start, gate), route('A1', 'E01'))
  assert.equal(route(start, gate, { blocked: [gate] }), null)
  assert.equal(route(start, gate, { blocked: ['P02'] }), null)
  assert.equal(route(start, resolveStop('E08')!.reference), null)
  assert.equal(route(resolveStop('E08')!.reference, resolveStop('E08')!.reference)?.length, 0)
  assert.equal(route(start, interior.points[0].reference), null)
})

test('All published schemas match the frozen definitions by ID', () => {
  const published = [spatialIdentitySchema, ...navigationSchemas]
  assert.equal(new Set(published.map((schema) => schema.$id)).size, 18)
  for (const schema of published) {
    assert.deepEqual(schema, ajv.getSchema(schema.$id)?.schema)
    assert(Object.isFrozen(schema))
  }
})
