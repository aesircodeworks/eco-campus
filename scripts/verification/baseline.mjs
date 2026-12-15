import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { deepStrictEqual, strictEqual } from 'node:assert'
import { join } from 'node:path'

const archive = 'docs/milestones/P03.11'
const build = 'apps/architectural-viewer/dist'
const hashes = JSON.parse(readFileSync(join(archive, 'data-sha256.json'), 'utf8'))
const registers = Object.keys(hashes).filter((file) => file.endsWith('.csv'))

function verify(folder, expected, message) {
  const actual = readdirSync(folder).filter(
    (file) => file.endsWith('.csv') || file === 'routes.json',
  )
  deepStrictEqual(actual.sort(), [...expected].sort(), message)
  for (const file of expected) {
    const path = join(folder, file)
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex')
    strictEqual(hash, hashes[file], path + ' differs from P03.11')
  }
}

// Only the CSVs are archived. The viewer generates routes.json from the model.
verify(archive, registers, 'The archived P03.11 registers differ from the manifest.')
verify(build, Object.keys(hashes), 'Run the route check and schedules after building the viewer.')
console.log(
  `All ${registers.length} archived and generated registers and routes.json match P03.11.`,
)
