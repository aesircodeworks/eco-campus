import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchRoutes } from 'react-router'
import { levelsForFacility, spatialIdentities as ids } from '@aesircodeworks/eco-campus/core'
import { verify } from '../../../scripts/verification/viewer/verify.mjs'
import { viewerRoutes } from '../src/router.ts'
import { pageRegister as register, rankOf } from '../src/pages/register.ts'
import { encodePageAddress, decodePageAddress } from '../src/pages/address.ts'
import { createPageResolver, pageResolver } from '../src/pages/resolver.ts'

// Keep the frozen offline codec independent of the one used by the browser.
const { bundle } = verify()
const routes = viewerRoutes({ id: 'scene' })
const route = (url) => matchRoutes(routes, url)?.at(-1).route
const level = '/e/ECO-LVL-000003'
const example = pageResolver.resolveURL(level)

test('one Page and one static Default View per Entity, including every single Level', () => {
  assert.deepEqual(register.pages, bundle.pages)
  assert.deepEqual(register.pages.map(register.defaultView), bundle.defaultViews)
  const counts = {}
  let edges = 0
  for (const page of register.pages) {
    const entity = ids[page.entityIdentifier]
    const rank = rankOf(entity)
    counts[rank] = (counts[rank] ?? 0) + 1
    assert.equal(register.byCode(entity.referenceCode), page)
    assert.equal(register.byIdentifier(entity.identifier.toUpperCase()), page)
    assert.equal(register.parent(page)?.entityIdentifier, entity.spatialAddress.at(-2))
    assert.ok(Object.isFrozen(page) && Object.isFrozen(register.children(page)))
    assert.ok(Object.isFrozen(register.defaultView(page).view.representation))
    if (rank === 'Facility') assert.ok(register.children(page).length >= 1)
    for (const child of register.children(page)) {
      edges++
      assert.deepEqual(ids[child.entityIdentifier].spatialAddress, [
        ...entity.spatialAddress,
        child.entityIdentifier,
      ])
      assert.equal(register.parent(child), page)
    }
  }
  assert.deepEqual(counts, { Site: 1, Zone: 8, Facility: 41, Level: 46, Space: 202, Subspace: 90 })
  assert.equal(edges, 387)
  assert.equal(register.byCode('B01'), undefined)
})

test('29 original paths still select the scene loader and never the Page route', () => {
  assert.equal(bundle.existingPaths.length, 29)
  for (const url of bundle.existingPaths) assert.equal(route(url).id, 'scene', url)
  assert.equal(route('/other/path').path, '*')
})

test('388 Short and 788 Exact Forms resolve the frozen View with and without tracking', () => {
  for (const { pageAddress, url } of bundle.pageAddresses) {
    assert.equal(route(url).path, '/e/*')
    assert.equal(encodePageAddress(pageAddress), url)
    assert.deepEqual(decodePageAddress(url), pageAddress)
    const result = pageResolver.resolveURL(url)
    assert.equal(result.kind, 'resolved')
    assert.equal(result.canonicalURL, url)
    assert.deepEqual(result.view, pageAddress.view ?? register.defaultView(result.page).view)
    assert.equal(result.view.entityIdentifier, result.page.entityIdentifier)
    assert.equal(result.assessment.status, 'unverified')
    assert.deepEqual(pageResolver.resolveAddress(pageAddress), result)
    assert.deepEqual(
      pageResolver.resolveURL(url + (url.includes('?') ? '&' : '?') + 'utm_source=messages'),
      result,
    )
  }
  for (const [input, expected] of bundle.normalizedUrls)
    assert.equal(pageResolver.resolveURL(input).canonicalURL, expected)
  for (const [label, input] of Object.entries(bundle.rejectedUrls))
    assert.equal(
      pageResolver.resolveURL(input).kind,
      label === 'Unknown code' ? 'unknownEntity' : 'malformed',
      label,
    )
})

test('Page Address errors stay separate from invalid Views and missing evidence', () => {
  const id = example.entity.identifier
  const short = { version: 1, entityIdentifier: id.toUpperCase() }
  assert.deepEqual(pageResolver.resolveAddress(short), example)
  assert.equal(
    pageResolver.resolveAddress({
      ...short,
      entityIdentifier: '11111111-1111-7111-a111-111111111111',
    }).kind,
    'unknownEntity',
  )
  assert.equal(pageResolver.resolveAddress({ ...short, view: example.view }).kind, 'malformed')
  assert.equal(pageResolver.resolveAddress({ ...short, level: 2 }).kind, 'malformed')
  const exact = { version: 1, view: { ...example.view, entityIdentifier: id.toUpperCase() } }
  assert.notEqual(pageResolver.resolveAddress(exact).canonicalURL, level)
  assert.deepEqual(pageResolver.resolveAddress(exact).view, example.view)
  const invalid = {
    version: 1,
    view: { ...example.view, visibility: { scope: 'ancestor', ancestorIdentifier: id } },
  }
  const result = pageResolver.resolveURL(encodePageAddress(invalid))
  assert.equal(result.assessment.stage, 'register')
  assert.equal(result.assessment.status, 'invalid')
  assert.deepEqual(result.view, invalid.view)
  const cut = level + '?v=1&cutElevationM=90&form=cut&kind=plan&upAzimuthDeg=0'
  const failed = createPageResolver({
    geometry: () => ({ nonempty: true, crosses: () => false }),
  }).resolveURL(cut)
  assert.equal(failed.assessment.stage, 'geometry')
  assert.equal(failed.assessment.status, 'invalid')
  assert.equal(failed.canonicalURL, cut)
  const writes = []
  const push = (url) => writes.push(url)
  pageResolver.navigate(invalid, level, push)
  pageResolver.navigate(short, level, push)
  pageResolver.navigate(exact, level, push)
  pageResolver.navigate(short, cut, push)
  assert.deepEqual(writes, [encodePageAddress(exact), level])
})

test('release data is independent, matched exactly and rechecked for movement', () => {
  const planned = bundle.plannedRuleSet
  const walk = planned.rules.find((rule) => rule.view.representation.kind === 'walkthrough')
  const first = planned.rules[0]
  const active = {
    application: planned.application,
    applicationBuild: 'test',
    modelRevision: planned.modelRevision,
    renderingConfiguration: 'desktop',
    evidenceId: 'verified-test',
  }
  const set = { ...active, complete: true, rules: [first, walk] }
  const release = {
    active,
    ruleSet: set,
    currentEvidence: structuredClone({ ...set, rules: [walk, first] }),
  }
  const geometry = () => ({ nonempty: true, footprint: true })
  const address = { version: 1, view: first.view }
  const status = (options) =>
    createPageResolver({ geometry, release: { ...release, ...options } }).resolveAddress(address)
      .assessment.status
  assert.equal(status({}), 'valid')
  assert.equal(status({ active: { ...active, modelRevision: 'different' } }), 'unverified')
  assert.equal(status({ currentEvidence: { ...set, rules: [] } }), 'unverified')
  assert.equal(status({ ruleSet: planned }), 'unverified')
  const overlap = { ...set, rules: [first, { ...first, variableParameters: [] }] }
  assert.equal(
    status({ ruleSet: overlap, currentEvidence: structuredClone(overlap) }),
    'unverified',
  )
  const empty = { ...set, rules: [] }
  assert.equal(status({ ruleSet: empty, currentEvidence: structuredClone(empty) }), 'unsupported')
  let available = true
  const resolver = createPageResolver({ geometry, release, movement: () => ({ available }) })
  const url = encodePageAddress({ version: 1, view: walk.view })
  assert.equal(resolver.resolveURL(url).assessment.status, 'valid')
  available = false
  assert.equal(resolver.resolveURL(url).assessment.status, 'unavailable')
  const changed = structuredClone(address)
  changed.view.representation.observerInclinationDeg = 10
  assert.equal(resolver.resolveAddress(changed).assessment.status, 'valid')
  delete changed.view.framing
  assert.equal(resolver.resolveAddress(changed).assessment.status, 'unsupported')
})

test('the measured model reaches the runtime stage for all 1,176 requests', () => {
  const { d15Evidence, plannedRuleSet } = bundle
  const measurements = new Map(d15Evidence.entities.map((e) => [e.identifier, e]))
  const geometry = ({ entityIdentifier: id }) => {
    const row = measurements.get(id)
    const separable = d15Evidence.multilevel.some(
      ([code, result]) => code === ids[id].referenceCode && result === 'verified',
    )
    return {
      nonempty: row.status === 'measured' && row.components > 0,
      footprint: row.footprint,
      separableLevels: separable ? levelsForFacility(id).map((l) => l.identifier) : undefined,
      crosses: (plane, tolerance) =>
        plane.normal[2] === 1 &&
        plane.offset === row.cutElevationM &&
        tolerance === d15Evidence.distanceToleranceM
          ? row.crossing
          : undefined,
    }
  }
  // This controlled release is only for testing the resolver. No rendering
  // capability assertion ships with the actual route.
  const active = {
    application: plannedRuleSet.application,
    applicationBuild: 'fixture',
    renderingConfiguration: 'test',
    modelRevision: plannedRuleSet.modelRevision,
    evidenceId: 'fixture',
  }
  const ruleSet = { ...active, complete: true, rules: plannedRuleSet.rules }
  const measured = createPageResolver({ geometry })
  const verified = createPageResolver({
    geometry,
    release: { active, ruleSet, currentEvidence: structuredClone(ruleSet) },
  })
  let pending = 0
  for (const { url } of bundle.pageAddresses) {
    const { assessment } = measured.resolveURL(url)
    assert.equal(assessment.stage, 'runtime', url)
    assert.equal(assessment.status, 'unverified', url)
    const result = verified.resolveURL(url)
    if (result.view.representation.kind === 'walkthrough') {
      assert.equal(result.assessment.reason, 'Navigation evaluation')
      pending++
    } else assert.equal(result.assessment.status, 'valid', url)
  }
  assert.equal(pending, 5)
})

test('the selector declares the independent 788 rules and each Exact Form round trips', async () => {
  const { declaredRules, viewChoices, selectedChoice, viewURL } = await import('../src/pages/views.ts')
  const { activeBuild } = await import('../scripts/page-release.ts')
  const { defaultResolver } = await import('../src/pages/release.ts')
  const measured = defaultResolver(activeBuild())
  const blocked = defaultResolver(activeBuild(), () => ({ available: false }))
  const ready = defaultResolver(activeBuild(), () => ({ available: true }))
  assert.deepEqual(declaredRules, bundle.plannedRuleSet.rules)
  assert.equal(declaredRules.length, 788)
  for (const page of register.pages) {
    const choices = viewChoices(page.entityIdentifier)
    assert.equal(choices[0].name, 'Axonometric')
    assert.equal(choices[1].name, 'Surface Plan')
    assert.equal(new Set(choices.map(({ name }) => name)).size, choices.length)
    for (const option of choices) {
      const url = viewURL(option.view)
      const result = measured.resolveURL(url)
      assert.equal(result.canonicalURL, url)
      assert.equal(selectedChoice(result.view), option)
      if (option.view.representation.kind === 'walkthrough') {
        assert.equal(result.assessment.status, 'unverified')
        assert.equal(blocked.resolveURL(url).assessment.status, 'unavailable')
        assert.equal(ready.resolveURL(url).assessment.status, 'valid')
      } else assert.equal(result.assessment.status, 'valid', url)
      if (option.variableParameters.length) {
        const view = structuredClone(option.view)
        view.representation.observerAzimuthDeg = 359.875
        view.representation.observerInclinationDeg = 80
        assert.equal(measured.resolveURL(viewURL(view)).assessment.status, 'valid')
      }
    }
  }
  const cut = structuredClone(viewChoices(example.entity.identifier).find((o) => o.name.startsWith('Cut')).view)
  cut.representation.cutElevationM = 11.3
  assert.equal(measured.resolveURL(viewURL(cut)).assessment.stage, 'geometry')
  const unknown = structuredClone(viewChoices(example.entity.identifier)[1].view)
  unknown.representation.upAzimuthDeg = 12
  assert.equal(measured.resolveURL(viewURL(unknown)).assessment.status, 'unsupported')
})
