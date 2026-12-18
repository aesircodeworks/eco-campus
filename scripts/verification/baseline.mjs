import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { deepStrictEqual, strictEqual } from 'node:assert'
import { join } from 'node:path'

const archive = 'docs/milestones/P03.11'
const build = 'apps/architectural-viewer/dist'
const hashes = JSON.parse(readFileSync(join(archive, 'data-sha256.json'), 'utf8'))
const registers = Object.keys(hashes).filter((file) => file.endsWith('.csv'))

// Updated room approaches and separate atrium finishes change only these outputs.
// Always verify the historical CSVs against the unmodified P03.11 manifest.
const generated = {
  ...hashes,
  'EC-P03.11-Route-Checks.csv': '5f880faf1ed8bcdfd973b941b828b2027c37ef6d315e9a9c1b43ddbbfa17765d',
  'EC-P03.11-Spaces.csv': 'c18d4bb0c0e1b1c6239008ba44e10cd63a6d41835d6e17df5f10e91be4e48237',
  'EC-P03.11-Tree.csv': '840d0115cee226a7c898fbc53a8b6f6847bd838952593b9c6e92271ac631a4d9',
  'routes.json': '42c2ef5582768e46008fe09ad5c24c2cba5dbfde6f754920c5bdc4ccdb998fc0',
}

function verify(folder, expected, checksums, message) {
  const actual = readdirSync(folder).filter(
    (file) => file.endsWith('.csv') || file === 'routes.json',
  )
  deepStrictEqual(actual.sort(), [...expected].sort(), message)
  for (const file of expected) {
    const path = join(folder, file)
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex')
    strictEqual(hash, checksums[file], path + ' differs from its baseline')
  }
}

// Only the CSVs are archived. The viewer generates routes.json from the model.
verify(archive, registers, hashes, 'The archived P03.11 registers differ from the manifest.')
verify(build, Object.keys(hashes), generated, 'Run the route check and schedules after building the viewer.')
console.log(
  `All ${registers.length} archived and generated registers and routes.json match their respective baselines.`,
)
