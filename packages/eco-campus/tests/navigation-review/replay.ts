import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ajv,
  check,
  envelope,
  read,
  reference,
  rows,
  signature,
  validators,
  type Ref,
} from './registry.js'

// Replay the exact two historical populations independently of today's point index.
// Draft.2 used legacy gate and waypoint codes. Its successor included 12 landings.
const draft = ajv.compile(read<object>('draft-2.schema.json'))
const revised = validators.get('navigation-reference')!
const first = new Set<string>()
const second = new Set<string>()
for (const [key, row] of Object.entries(rows)) {
  const value = reference(row)
  if (row.current) {
    const old: Ref = { subjectIdentifier: value.subjectIdentifier, role: value.role }
    if (['gate', 'waypoint'].includes(old.role)) old.code = key
    assert(draft(envelope(old, '0.1.0-draft.2')), key)
    first.add(signature(old))
  }
  check('navigation-reference', envelope(value))
  second.add(signature(value))
}
const landings = read<Record<string, Parameters<typeof reference>[0]>>('historical-landings.json')
for (const row of Object.values(landings)) {
  const value = reference(row)
  check('navigation-reference', envelope(value))
  second.add(signature(value))
}
type Case = {
  suite: 'draft.2' | '179'
  reason: string
  reject: 'registry' | 'schema'
  input: { value: Ref }
}
const cases = read<Case[]>('rejections.json')
test('Historical controls · 97 and 179 valid references, 24 + 6 and 4 + 8 failures', () => {
  assert.equal(first.size, 97)
  assert.equal(second.size, 179)
  assert.equal(new Set(cases.map((c) => c.suite + '/' + c.reason)).size, 42)
  assert.deepEqual(
    ['draft.2', '179'].flatMap((s) =>
      ['schema', 'registry'].map(
        (r) => cases.filter((c) => c.suite === s && c.reject === r).length,
      ),
    ),
    [24, 6, 4, 8],
  )
})
for (const [i, { suite, reason, reject, input }] of cases.entries()) {
  test('Historical ' + (i + 1) + ' · ' + suite + ' · ' + reason + ' → ' + reject, () => {
    const [shape, registry] =
      suite === 'draft.2' ? ([draft, first] as const) : ([revised, second] as const)
    const result = !shape(input)
      ? 'schema'
      : registry.has(signature(input.value))
        ? 'accepted'
        : 'registry'
    assert.equal(result, reject)
  })
}
