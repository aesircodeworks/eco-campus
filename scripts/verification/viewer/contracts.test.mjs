import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeReport } from './report.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { addr, schemaRoot, schemas, serial } from './contracts.mjs'
import { encode, decode } from './address.mjs'
import { verify } from './verify.mjs'

test('v1 schema URNs and frozen file digests', () => {
  const pins = JSON.parse(readFileSync(new URL('v1-digests.json', import.meta.url), 'utf8'))
  assert.equal(Object.keys(pins).length, 4)
  for (const s of schemas) {
    const name = s.$id.split(':').at(-2) + '.schema.json'
    const file = readFileSync(new URL(name, schemaRoot))
    assert.equal(createHash('sha256').update(file).digest('hex'), pins[name], name)
  }
})

test('VP-01 through VP-07 · real model, evidence, defaults, address round trips and rejections', () => {
  const { bundle, csv } = verify()
  // Compare with the independently reviewed Revision 2 Page map, including all rule labels.
  assert.equal(
    createHash('sha256').update(csv).digest('hex'),
    '9e8ccf32c5654b14164aa7cb130ae0cb6d228e6e37e0e0edfe76cc418ebb9abe',
  )
  assert.equal(bundle.plannedRuleSet.complete, false)
  assert.equal(bundle.plannedRuleSet.evidenceId, null)
  assert.equal(bundle.checks.plannedRules, 788)
  assert.equal(bundle.checks.spatialEdges, 387)
  assert.equal(bundle.checks.roundTrips, 1176)
  assert.equal(bundle.checks.nonMovementExamples, 783)
  assert.equal(bundle.checks.deferredMovement, 5)
  assert.equal(bundle.existingPaths.length, 29)
})

const level = '01a2877b-dd17-7034-a750-b72e96f5a049'
const base = '/e/ECO-LVL-000003'
test('Short Form and Exact Form preserve intent with mixed-case UUID input', () => {
  const short = { version: 1, entityIdentifier: level.toUpperCase() }
  assert.equal(encode(short), base)
  assert.deepEqual(decode('/e/ECO%2DLVL-000003?utm_source=mail'), {
    version: 1,
    entityIdentifier: level,
  })
  const exact = {
    version: 1,
    view: {
      entityIdentifier: short.entityIdentifier,
      representation: { kind: 'plan', form: 'cut', cutElevationM: 11.2, upAzimuthDeg: 0 },
      visualStyle: 'whiteModel',
      framing: { mode: 'fit' },
    },
  }
  const url =
    base +
    '?v=1&cutElevationM=11.2&form=cut&framing=%7B%22mode%22%3A%22fit%22%7D&kind=plan&upAzimuthDeg=0&visualStyle=whiteModel'
  assert.equal(encode(exact), url)
  assert.equal(serial(decode(url)), serial(exact))
  assert(!addr({ ...short, view: exact.view }))
  assert.throws(() => decode(base + '?v=1&utm_source=mail'))
  assert.throws(() => decode(url + '&%76=1'))
})

test('Visibility collections normalize after validation, without losing author precision', () => {
  const value = {
    version: 1,
    view: {
      entityIdentifier: level,
      representation: {
        kind: 'axonometric',
        observerAzimuthDeg: 135,
        observerInclinationDeg: 35.26438968,
      },
      visibility: {
        scope: 'viewSubject',
        hiddenGroups: ['trees', 'people'],
        treatments: ['isolateLevel'],
      },
    },
  }
  const url = encode(value)
  const expected = decode(url)
  assert.deepEqual(expected.view.visibility.hiddenGroups, ['people', 'trees'])
  assert.equal(expected.view.representation.observerInclinationDeg, 35.26438968)
  value.view.visibility.hiddenGroups.reverse()
  assert.equal(encode(value), url)
  value.view.visibility.hiddenGroups.push('people')
  assert.throws(() => encode(value))
})

test('export both evidence files and preserve an existing report', () => {
  const directory = mkdtempSync(join(tmpdir(), 'eco-campus-viewer-v1-'))
  try {
    const report = { bundle: { version: 1 }, csv: 'header\r\n' }
    const files = writeReport(directory, report)
    assert.deepEqual(JSON.parse(readFileSync(files.jsonFile, 'utf8')), report.bundle)
    assert.equal(readFileSync(files.csvFile, 'utf8'), report.csv)
    assert.throws(() => writeReport(directory, report), /already exists/)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
