import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import '../verification/baseline.mjs'

const build = 'apps/architectural-viewer/dist'
const target = 'release'
const files = ['EC-P03.11-Tree-Building.html', 'EC-P03.11-Circulation.html']
mkdirSync(target, { recursive: true })
for (const [i, file] of files.entries()) {
  copyFileSync(join(build, i ? file : 'index.html'), join(target, file))
}
const pkg = JSON.parse(readFileSync('packages/eco-campus/package.json', 'utf8'))
execFileSync(
  process.platform === 'win32' ? 'npm.cmd' : 'npm',
  ['pack', '-w', 'packages/eco-campus', '--pack-destination', target, '--silent'],
  { stdio: 'inherit' },
)
files.push(pkg.name.slice(1).replace('/', '-') + '-' + pkg.version + '.tgz')
const hashes = files.map(
  (file) =>
    createHash('sha256')
      .update(readFileSync(join(target, file)))
      .digest('hex') +
    '  ' +
    file,
)
writeFileSync(join(target, 'SHA256SUMS'), hashes.join('\n') + '\n')
console.log('Local release files in ' + target + '/')
