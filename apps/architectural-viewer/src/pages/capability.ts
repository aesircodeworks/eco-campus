import type { Environment, View } from '@aesircodeworks/eco-campus/view'
import { canonical } from './address'
import { checks } from './checks'
import { validator } from './register'

type Rule = { view: View; variableParameters: string[] }
type Binding = {
  application: string
  applicationBuild: string
  modelRevision: string
  renderingConfiguration: string
  evidenceId: string
}
type CompleteSet = Binding & { complete: true; rules: Rule[] }
export type Release = {
  active: Binding
  ruleSet: unknown
  // Independent verification record for the active viewer, never read from the URL.
  currentEvidence: unknown
}

function complete(value: unknown): value is CompleteSet {
  return checks.ruleSet(value) && (value as CompleteSet).complete
}

function fixed(view: View, variables: string[]) {
  const data = canonical(view)
  const representation = data.representation as Record<string, unknown>
  for (const key of variables) delete representation[key]
  return JSON.stringify(data)
}
function collection(set: CompleteSet) {
  return JSON.stringify(set.rules.map((rule) => JSON.stringify(canonical(rule))).sort())
}

// Activate once for this build, model and configuration. A missing or stale
// verification record must never produce a negative capability assertion.
export function bindSupport(
  release: Release | undefined,
  geometry: Environment['geometry'],
): Environment['supports'] {
  if (!release) return
  const { active, ruleSet: set, currentEvidence } = release
  if (!complete(set) || !complete(currentEvidence)) return
  for (const k of [
    'application',
    'applicationBuild',
    'modelRevision',
    'renderingConfiguration',
    'evidenceId',
  ] as const) {
    if (active?.[k] !== set[k] || currentEvidence[k] !== set[k]) return
  }
  if (collection(set) !== collection(currentEvidence)) return
  const bySubject = new Map<string, Rule[]>()
  for (const original of set.rules) {
    const rule = canonical(original)
    if (validator.validate(rule.view, { geometry }).stage !== 'runtime') return
    const id = rule.view.entityIdentifier
    const rules = bySubject.get(id) ?? []
    for (const other of rules) {
      const fields = [...other.variableParameters, ...rule.variableParameters]
      if (fixed(other.view, fields) === fixed(rule.view, fields)) return
    }
    rules.push(rule)
    bySubject.set(id, rules)
  }
  return (view) =>
    bySubject
      .get(view.entityIdentifier)
      ?.some(
        (rule) =>
          fixed(view, rule.variableParameters) === fixed(rule.view, rule.variableParameters),
      ) ?? false
}
