import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { deepStrictEqual, strictEqual } from 'node:assert'
import { join } from 'node:path'
const folder = 'apps/architectural-viewer/dist'
const files = JSON.parse(readFileSync('docs/milestones/P03.11/data-sha256.json', 'utf8'))
const actual = readdirSync(folder).filter((name) => name.endsWith('.csv') || name === 'routes.json')
deepStrictEqual(
  actual.sort(),
  Object.keys(files).sort(),
  'Run the route check and schedules after building the viewer.',
)
for (const [file, hash] of Object.entries(files)) {
  const bytes = readFileSync(join(folder, file))
  strictEqual(createHash('sha256').update(bytes).digest('hex'), hash, file + ' differs from P03.11')
}
console.log('All 27 registers and routes.json match P03.11 byte for byte.')
