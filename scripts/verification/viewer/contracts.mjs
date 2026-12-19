// Offline reference checks. The viewer bundle does not load Ajv or the model survey.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Ajv2020 } from 'ajv/dist/2020.js'
import {
  viewSchemaSet,
  viewSchema,
  representationSchema,
  viewPresetSchema,
  defaultViewSchema,
} from '../../../packages/eco-campus/src/view/schemas.ts'

import { createViewValidator } from '../../../packages/eco-campus/src/view/index.ts'

export const application = '@aesircodeworks/architectural-viewer'
export const angles = ['observerAzimuthDeg', 'observerInclinationDeg']
export const schemaRoot = new URL('../../../apps/architectural-viewer/contracts/', import.meta.url)
export const schemas = ['viewer-capability', 'page', 'page-address', 'capability-rule-set'].map(
  (name) => {
    const record = JSON.parse(readFileSync(new URL(name + '.schema.json', schemaRoot), 'utf8'))
    assert.equal(record.$id, 'urn:aesircodeworks:eco-campus:' + name + ':1')
    return record
  },
)
const ajv = new Ajv2020({ strict: true, ownProperties: true, allErrors: true })
for (const s of [...viewSchemaSet, ...schemas]) ajv.addSchema(s)
const check = (s) => ajv.getSchema(s.$id)
export const [cap, page, addr, ruleSet] = schemas.map(check)
export const validator = createViewValidator({
  view: check(viewSchema),
  representation: check(representationSchema),
  preset: check(viewPresetSchema),
  defaultView: check(defaultViewSchema),
})

// Normalization is restricted to typed UUID fields and unordered collections.
export const norm = (v, k = '') => {
  if (Array.isArray(v)) {
    const a = v.map((x) => norm(x))
    return ['treatments', 'annotations', 'hiddenGroups', 'variableParameters'].includes(k)
      ? a.sort()
      : a
  }
  if (v !== null && typeof v === 'object')
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((key) => [key, norm(v[key], key)]),
    )
  return typeof v === 'string' && k.endsWith('Identifier') ? v.toLowerCase() : v
}
export const serial = (x) => JSON.stringify(norm(x))
const strip = (v, fields) => {
  const w = norm(v)
  for (const f of fields) delete w.representation[f]
  return serial(w)
}
export const overlaps = (a, b) => {
  const fields = [...a.variableParameters, ...b.variableParameters]
  return strip(a.view, fields) === strip(b.view, fields)
}

export const boundFields = [
  'application',
  'applicationBuild',
  'modelRevision',
  'renderingConfiguration',
  'evidenceId',
]
const canonicalRules = (set) => set.rules.map(serial).sort()
export function resolveSupport(set, currentEvidence, active, geometry) {
  const unknown = () => undefined
  if (!ruleSet(set) || !set.complete || !ruleSet(currentEvidence) || !currentEvidence.complete)
    return unknown
  // Missing or superseded release data must leave even a matching View unverified.
  if (boundFields.some((k) => set[k] !== currentEvidence[k] || set[k] !== active?.[k]))
    return unknown
  const bySubject = new Map()
  for (const rule of set.rules) {
    const id = rule.view.entityIdentifier.toLowerCase()
    if (validator.validate(rule.view, { geometry }).stage !== 'runtime') return unknown
    const list = bySubject.get(id) ?? []
    if (list.some((r) => overlaps(r, rule))) return unknown
    // Snapshot the rule so later edits cannot retroactively change the evidence.
    list.push(norm(rule))
    bySubject.set(id, list)
  }
  if (JSON.stringify(canonicalRules(set)) !== JSON.stringify(canonicalRules(currentEvidence)))
    return unknown
  return (v) =>
    (bySubject.get(v.entityIdentifier.toLowerCase()) ?? []).some(
      (r) => strip(v, r.variableParameters) === strip(r.view, r.variableParameters),
    )
}
