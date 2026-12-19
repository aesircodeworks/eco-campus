import assert from 'node:assert/strict'
import { spatialIdentities as ids } from '../../../packages/eco-campus/src/core/identities.ts'
import { viewSchemaSet } from '../../../packages/eco-campus/src/view/schemas.ts'
import { defaultStart } from '../../../packages/eco-campus/src/view/index.ts'
import {
  interiorContext,
  exteriorContext,
} from '../../../packages/eco-campus/src/navigation/register.ts'
import { domePlan } from '../../../packages/eco-campus/src/architecture/buildings/B07/index.ts'
import {
  addr,
  angles,
  application,
  boundFields,
  cap,
  overlaps,
  page,
  resolveSupport,
  ruleSet,
  schemas,
  serial,
  validator,
} from './contracts.mjs'
import { decode, encode, reserved, tracking } from './address.mjs'
import { inventory } from './inventory.mjs'

// The test double is never part of the exported Rule Set.
export function verify() {
  const {
    revision,
    audit,
    existingPaths,
    entities,
    tree,
    dome,
    geometry,
    isolate,
    presetAngles,
    pages,
    defaults,
    rules,
    titles,
    rankCounts,
    perEntity,
    planned,
  } = inventory()
  const evidence = new Map(audit.rows.map((row) => [row.identifier, row]))
  const verifiedFixture = {
    ...planned,
    applicationBuild: 'fixture-2',
    renderingConfiguration: 'fixture-desktop',
    complete: true,
    evidenceId: 'fixture-pass-1',
  }

  const active = {
    application,
    applicationBuild: 'fixture-2',
    modelRevision: revision,
    renderingConfiguration: 'fixture-desktop',
    evidenceId: 'fixture-pass-1',
  }
  const stamp = structuredClone(verifiedFixture)
  const supports = resolveSupport(verifiedFixture, stamp, active, geometry)
  const fixture = { geometry, supports }
  const subject = rules[0].view
  const supportCases = []
  function expectSupport(label, set, currentEvidence, view, expected, runtime = active) {
    const result = validator.validate(view, {
      geometry,
      supports: resolveSupport(set, currentEvidence, runtime, geometry),
    })
    assert.equal(result.status, expected, label)
    supportCases.push({ label, expected })
  }
  expectSupport('Missing set', undefined, stamp, subject, 'unverified')
  expectSupport('Missing active evidence', verifiedFixture, undefined, subject, 'unverified')
  expectSupport(
    'Malformed active evidence',
    verifiedFixture,
    { ...stamp, rules: null },
    subject,
    'unverified',
  )
  expectSupport(
    'Incomplete active evidence',
    verifiedFixture,
    { ...stamp, complete: false },
    subject,
    'unverified',
  )
  expectSupport('Planned rules', planned, stamp, subject, 'unverified')
  expectSupport(
    'Incomplete set containing a match',
    { ...verifiedFixture, complete: false },
    stamp,
    subject,
    'unverified',
  )
  for (const k of boundFields)
    expectSupport(
      'Stale ' + k,
      verifiedFixture,
      { ...stamp, [k]: 'changed' },
      subject,
      'unverified',
    )
  expectSupport(
    'Removed rule under old evidence',
    { ...verifiedFixture, rules: rules.slice(1) },
    stamp,
    subject,
    'unverified',
  )
  expectSupport(
    'Reordered set',
    { ...verifiedFixture, rules: rules.toReversed() },
    stamp,
    subject,
    'valid',
  )
  const empty = { ...verifiedFixture, rules: [], evidenceId: 'fixture-empty' }
  expectSupport('Verified empty set', empty, empty, subject, 'unsupported', {
    ...active,
    evidenceId: empty.evidenceId,
  })
  const conflict = {
    ...verifiedFixture,
    rules: [rules[0], { ...rules[0], variableParameters: [] }],
  }
  expectSupport('Overlapping rules', conflict, conflict, subject, 'unverified')
  const wrongSubject = {
    ...verifiedFixture,
    rules: [
      {
        ...rules[0],
        view: { ...subject, entityIdentifier: '00000000-0000-7000-8000-000000000000' },
      },
    ],
  }
  expectSupport('Unregistered UUID in rule', wrongSubject, wrongSubject, subject, 'unverified')
  for (const r of rules) {
    assert(supports(r.view))
    if (r.variableParameters.length) {
      const v = structuredClone(r.view)
      v.representation.observerAzimuthDeg = 0
      v.representation.observerInclinationDeg = 0.1
      assert(supports(v))
    }
  }
  assert(validator.validateDefaults(defaults, fixture).every((s) => s.status === 'valid'))

  for (const k of boundFields) {
    expectSupport(
      'Replayed set and evidence on a different ' + k,
      verifiedFixture,
      stamp,
      subject,
      'unverified',
      { ...active, [k]: 'changed' },
    )
  }
  const untrusted = structuredClone(verifiedFixture)
  const snapshot = resolveSupport(untrusted, stamp, active, geometry)
  untrusted.rules[0].view.visualStyle = undefined
  assert(snapshot(subject))

  // A direct bearing calculation at the model's precision and the canonical literal agree.
  // The two legacy examples remain distinct explicit Views. Only the variable rule accepts both.
  const entrance = rules[titles.indexOf('Entrance-down Surface Plan')].view
  const oldDome = {
    ...entrance,
    representation: { ...entrance.representation, upAzimuthDeg: 53.13010235415595 },
  }
  const oldInclination = {
    ...subject,
    representation: { ...subject.representation, observerInclinationDeg: 35.26438968 },
  }
  const calculatedBearing = (Math.atan2(8, 6) * 180) / Math.PI
  assert(Math.abs(calculatedBearing - presetAngles.domeEntranceUpAzimuthDeg) < 1e-12)
  assert(
    supports({
      ...entrance,
      representation: { ...entrance.representation, upAzimuthDeg: 53.13010235415598 },
    }),
  )
  // Diagnostic only. Matching never uses a distance or angle tolerance.
  assert(
    Math.abs(
      (((-domePlan.yaw * 180) / Math.PI + 360) % 360) - presetAngles.domeEntranceUpAzimuthDeg,
    ) < 1e-12,
  )
  assert(supports(entrance))
  assert(!supports(oldDome))
  assert(supports(oldInclination))

  const defaultAddr = pages.map(({ entityIdentifier }) => ({ version: 1, entityIdentifier })),
    exactAddr = rules.map(({ view }) => ({ version: 1, view }))
  const addresses = [...defaultAddr, ...exactAddr],
    urls = addresses.map(encode)
  assert.equal(new Set(urls).size, 1176)
  for (const [i, url] of urls.entries()) {
    const a = decode(url)
    assert.equal(serial(a), serial(addresses[i]))
    assert.equal(encode(a), url)
  }

  for (const view of [oldDome, oldInclination]) {
    const a = { version: 1, view }
    assert.deepEqual(decode(encode(a)), a)
  }
  const bad = []
  function reject(label, test) {
    assert(!test(), label)
    bad.push(label)
  }
  const p = pages[0],
    v = defaults[0].view,
    base = urls[0],
    u = urls[pages.length],
    plan = rules[1]
  reject('Legacy key in Page', () => page({ ...p, entityIdentifier: 'B01' }))
  reject('Page parent copied', () => page({ ...p, parentIdentifier: p.entityIdentifier }))
  reject('Wrong application', () => page({ ...p, application: '@aesircodeworks/eco-campus' }))
  function acceptsDefault(page, record) {
    return (
      page.application === record.application &&
      page.entityIdentifier.toLowerCase() === record.view.entityIdentifier.toLowerCase()
    )
  }
  assert(pages.every((p, i) => acceptsDefault(p, defaults[i])))
  reject('Default View bound to the wrong Page', () => acceptsDefault(p, defaults[1]))
  const unknownId = { version: 1, entityIdentifier: '00000000-0000-7000-8000-000000000000' }
  assert(addr(unknownId))
  assert.throws(() => encode(unknownId))
  bad.push('Unregistered Entity in JSON Page Address')
  reject('Both Short Form and Exact Form', () => addr({ ...defaultAddr[0], view: v }))
  reject('Unknown codec version', () => addr({ version: 2, view: v }))
  reject('Page Address missing both forms', () => addr({ version: 1 }))
  reject('Actor in View', () => addr({ version: 1, view: { ...v, actor: 'resident' } }))
  reject('Duplicate variable', () =>
    cap({ ...rules[0], variableParameters: [angles[0], angles[0]] }),
  )
  reject('Wildcard variable', () => cap({ ...rules[0], variableParameters: ['*'] }))
  reject('Plan variable angle', () => cap({ ...plan, variableParameters: [angles[0]] }))
  reject('Surface Plan with Cutting Elevation', () =>
    cap({
      ...plan,
      view: { ...plan.view, representation: { ...plan.view.representation, cutElevationM: 0 } },
    }),
  )
  reject(
    'Overlapping fixed and variable rules',
    () => !overlaps(rules[0], { ...rules[0], variableParameters: [] }),
  )
  reject(
    'Repeated default after case normalization',
    () =>
      validator.validateDefaults(
        [
          defaults[0],
          { application, view: { ...v, entityIdentifier: v.entityIdentifier.toUpperCase() } },
        ],
        fixture,
      )[1].status !== 'invalid',
  )
  reject('Unsupported alternate framing omitted', () => {
    const { framing, ...without } = v
    return validator.validate(without, fixture).status !== 'unsupported'
  })
  reject(
    'Misrelated Walkthrough',
    () =>
      validator.validate(
        { ...rules[titles.indexOf('Walkthrough')].view, entityIdentifier: dome },
        fixture,
      ).status !== 'invalid',
  )

  for (const k of [...boundFields, 'complete', 'rules']) {
    const incomplete = { ...verifiedFixture }
    delete incomplete[k]
    reject('Rule Set missing ' + k, () => ruleSet(incomplete))
  }
  reject('Rule Set complete without evidence', () => ruleSet({ ...planned, complete: true }))
  reject('Blank rendering configuration', () =>
    ruleSet({ ...verifiedFixture, renderingConfiguration: ' ' }),
  )
  reject('Mixed application in Rule Set', () =>
    ruleSet({ ...verifiedFixture, rules: [{ ...rules[0], application: 'another-app' }] }),
  )
  reject('Rule Set with self-declared current flag', () =>
    ruleSet({ ...verifiedFixture, current: true }),
  )
  const cutURL = urls[pages.length + titles.indexOf('Cut Plan')]
  function withFraming(url, encodedValue) {
    const [path, query] = url.split('?')
    const fields = query.split('&')
    const index = fields.findIndex((field) => field.startsWith('framing='))
    assert.equal(fields[index], 'framing=%7B%22mode%22%3A%22fit%22%7D')
    fields[index] = 'framing=' + encodedValue
    return path + '?' + fields.join('&')
  }
  const mode = '%22mode%22%3A%22fit%22'
  const normalizedUrls = [
    [withFraming(cutURL, '%7b%22mode%22%3a%22fit%22%7d'), cutURL],
    [base + '?utm_source=mail&utm_medium=copy+paste', base],
    [base.replaceAll('ECO-', 'ECO%2D'), base],
    [u + '&gclid=123&fbclid=abc', u],
    [u.replaceAll('=135&', '=135.0&'), u],
    [u.replaceAll('kind=', '%6Bind='), u],
    [withFraming(u, '%7b' + mode + '%7D'), u],
    [withFraming(u, '%7B+' + mode + '%7D'), u],
    [base + '?' + u.split('?')[1].split('&').reverse().join('&'), u],
    [u.replaceAll('v=1', 'utm_content=a&v=1&utm_campaign=b&utm_term=c'), u],
  ]
  for (const [input, expected] of normalizedUrls) {
    assert.notEqual(input, expected)
    assert.equal(encode(decode(input)), expected)
  }
  for (const url of urls) {
    const decorated = url + (url.includes('?') ? '&' : '?') + 'utm_source=messages'
    assert.equal(encode(decode(decorated)), url)
  }
  const badURLs = {
    'Legacy key': '/e/B01',
    'Confusable key': '/e/B1',
    'Wrong case': base.toLowerCase(),
    'Unknown code': '/e/ECO-FAC-999999',
    'Encoded separator': base + '%2F',
    'Trailing slash': base + '/',
    Fragment: base + '#x',
    'Empty query': base + '?',
    'Missing Kind': base + '?v=1&form=cut',
    'Unsupported version': u.replaceAll('?v=1', '?v=2'),
    'Extra key': u + '&weather=rain',
    'Repeated Kind': u + '&kind=axonometric',
    'Duplicate version': u + '&v=1',
    'Malformed UTF-8': withFraming(u, '%7B%22mode%22%3A%22%FF%22%7D'),
    'Entity override': u + '&entityIdentifier=' + tree,
    'Duplicate nested key': withFraming(u, '%7B' + mode + '%2C' + mode + '%7D'),
  }

  Object.assign(badURLs, {
    'Bare UUID in URL path': '/e/' + v.entityIdentifier,
    'Malformed tracking value': base + '?utm_source=%GG',
    'Tracking prefix without allowlist entry': base + '?utm_extra=x',
    'Duplicate ignored key': base + '?utm_source=a&utm_source=b',
    'Duplicate encoded key': u + '&%6Bind=axonometric',
    'Double encoding': withFraming(u, '%257B' + mode + '%7D'),
    'Duplicate escaped nested key': withFraming(
      u,
      '%7B%22%5Cu006dode%22%3A%22fit%22%2C' + mode + '%7D',
    ),
    'Incomplete Exact Form with tracking': base + '?utm_campaign=demo&v=1',
    'Empty Reference Code': '/e/',
    'Truncated percent escape': u + '%',
    'Numeric overflow': u.replaceAll('=135&', '=1e999&'),
    'Empty query component': u + '&&utm_source=mail',
    'Unrecognized dot in key': u + '&representation.kind=axonometric',
    'Case alias for tracking': u + '&UTM_CAMPAIGN=demo',
    'Malformed query key': u + '&utm_medium',
    'Encoded path traversal': '/e/%2e%2e',
  })
  for (const [label, url] of Object.entries(badURLs)) {
    assert.throws(() => decode(url), label)
    bad.push('URL · ' + label)
  }
  const counts = {
    ranks: rankCounts,
    spatialEdges: pages.filter((p) => ids[p.entityIdentifier].spatialAddress.length > 1).length,
    shortForms: defaultAddr.length,
    exactForms: exactAddr.length,
    roundTrips: urls.length,
    negativeChecks: bad.length,
    maxUrlBytes: Math.max(...urls.map((u) => u.length)),
  }

  const rows = entities.map((e, i) => {
    const a = e.spatialAddress,
      p = ids[a.at(-2)],
      m = evidence.get(e.identifier)
    const ext = !!defaultStart(e.identifier, exteriorContext),
      intr = !!defaultStart(e.identifier, interiorContext)
    return [
      m.rank,
      e.referenceCode,
      e.name,
      e.identifier,
      a.join('/'),
      p?.referenceCode ?? '',
      entities.filter((c) => c.spatialAddress.at(-2) === e.identifier).length,
      urls[i],
      perEntity.get(e.identifier).join(' | '),
      ext,
      intr,
    ]
  })
  const csv =
    [
      [
        'Rank',
        'Reference Code',
        'Name',
        'Identifier',
        'Spatial Address (UUIDs)',
        'Parent Reference Code',
        'Direct children',
        'Short Form URL',
        'Planned Capability Rules',
        'Exterior Default Resolution',
        'Interior Default Resolution',
      ],
      ...rows,
    ]
      .map((row) => row.map((cell) => '"' + String(cell).replaceAll('"', '""') + '"').join(','))
      .join('\r\n') + '\r\n'

  const bundle = {
    status: 'Viewer contracts v1 · Planned rules only. Rendering support remains unverified.',
    baselineSource: 'https://github.com/aesircodeworks/eco-campus/commit/' + revision,
    checks: counts,
    negativeChecks: bad,
    schemas,
    dependencies: viewSchemaSet,
    pages,
    defaultViews: defaults,
    plannedRuleSet: planned,
    pageAddresses: addresses.map((pageAddress, i) => ({ pageAddress, url: urls[i] })),
    presetAngles,
    existingPaths,
    isolatedLevels: [...isolate],
    reserved,
    tracking,
    normalizedUrls,
    supportCases,
  }
  bundle.d15Evidence = {
    distanceToleranceM: 1e-6,
    multilevel: audit.summary.multilevel,
    entities: audit.rows.map(({ identifier, components, status, footprint, cutZ, cut }) => ({
      identifier,
      components,
      status,
      footprint,
      cutElevationM: cutZ,
      crossing: cut[1],
    })),
  }
  bundle.rejectedUrls = badURLs
  bundle.exampleIndex = titles
  bundle.checks.variableAngleCases = rules.filter((r) => r.variableParameters.length > 0).length
  bundle.checks.fixtureDefaults = defaults.length
  bundle.checks.frozenDependencies = viewSchemaSet.length
  bundle.checks.plannedRules = rules.length
  bundle.checks.navigationDefaultOverlap = rows.filter((a) => a[9] && a[10]).length
  bundle.checks.entitiesWithoutNavigationDefaults = rows.filter((a) => !a[9] && !a[10]).length
  bundle.checks.nonMovementExamples = rules.filter(
    (r) => validator.validate(r.view, fixture).status === 'valid',
  ).length
  bundle.checks.deferredMovement = rules.filter(
    (r) => validator.validate(r.view, fixture).reason === 'Navigation evaluation',
  ).length
  assert.equal(bundle.checks.nonMovementExamples, 783)
  assert.equal(bundle.checks.deferredMovement, 5)

  assert.equal(counts.navigationDefaultOverlap, 1)
  assert.equal(counts.entitiesWithoutNavigationDefaults, 184)
  assert.equal(rows.filter((r) => r[9]).length, 130)
  assert.equal(rows.filter((r) => r[10]).length, 75)
  assert.equal(counts.spatialEdges, 387)
  assert.equal(counts.variableAngleCases, 390)
  assert.equal(counts.frozenDependencies, 23)
  Object.assign(counts, {
    rejectedUrls: Object.keys(badURLs).length,
    normalizationExamples: normalizedUrls.length,
    trackingRoundTrips: urls.length,
    supportCases: supportCases.length,
  })

  assert.equal(counts.negativeChecks, 60)
  assert.equal(counts.rejectedUrls, 32)
  assert.equal(counts.normalizationExamples, 10)
  assert.equal(counts.supportCases, 21)
  assert.equal(urls.length, counts.roundTrips)
  assert.equal(counts.trackingRoundTrips, 1176)
  assert.equal(counts.exactForms, 788)
  assert.equal(counts.shortForms, 388)
  return { bundle, csv }
}
