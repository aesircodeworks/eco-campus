// Build the API reference from the package's public entry points with `deno doc`.
// Deno reads import paths from a deno.json beside the source, so work on a copy in build/.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'

const base = fileURLToPath(new URL('../../', import.meta.url))
const source = join(base, 'build/api-source')
const output = join(base, 'build/api')
const lint = process.argv.includes('--lint')

rmSync(source, { recursive: true, force: true })
mkdirSync(source, { recursive: true })
for (const name of ['src', 'assets', 'package.json'])
  cpSync(join(base, 'packages/eco-campus', name), join(source, name), { recursive: true })

const {
  name,
  version,
  repository,
  exports: entries,
} = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
const exports = Object.fromEntries(
  Object.entries(entries).map(([path, { types }]) => [
    path,
    types.replace('./dist/', './').replace(/\.d\.ts$/, '.ts'),
  ]),
)
// The package imports compiled .js names. Sloppy imports map them back to .ts files.
writeFileSync(
  join(source, 'deno.json'),
  JSON.stringify({ name, version, exports, unstable: ['sloppy-imports'] }, null, 2),
)
// The home page is otherwise blank. Fill it with the entry point table from the package README.
const readme = readFileSync(join(base, 'packages/eco-campus/README.md'), 'utf8')
const table = readme.match(/^## Entry points\n+((?:\|.*\n)+)/m)?.[1]
if (!table) throw Error('Expected an "Entry points" table in the package README')
const linked = table.replace(/`\/([\w/]+)`/g, (code, path) =>
  './' + path in exports ? `[${code}](${path}/index.html)` : code,
)
const index = join(source, 'src/index.ts')
const intro = ['/**', ...linked.trimEnd().split('\n'), '', '@module', '*/', ''].join('\n')
writeFileSync(index, intro + readFileSync(index, 'utf8'))

if (!lint) rmSync(output, { recursive: true, force: true })
const mode = lint ? ['--lint'] : ['--html', '--name=' + name, '--output=' + output]
const { error, status } = spawnSync(
  'deno',
  ['doc', '--quiet', '--no-lock', '--no-remote', ...mode, ...Object.values(exports)],
  { cwd: source, stdio: 'inherit' },
)
rmSync(source, { recursive: true, force: true })

if (error?.code === 'ENOENT') {
  console.error('Install Deno 2 to build the API reference: https://docs.deno.com/runtime/')
  process.exit(1)
}
if (error) throw error
if (status === 0 && !lint) {
  // Deno links each symbol to the temporary copy. Send readers to the source on GitHub instead.
  const escape = (url) => url.replaceAll('/', '&#x2F;')
  const local = escape(pathToFileURL(source).href + '/')
  const remote = escape(
    repository.url.replace(/^git\+|\.git$/g, '') + '/blob/main/' + repository.directory + '/',
  )
  for (const path of readdirSync(output, { recursive: true })) {
    if (!path.endsWith('.html')) continue
    const file = join(output, path)
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll(local, remote))
  }
  console.log('Wrote ' + Object.keys(exports).length + ' entry points to build/api/index.html')
}
process.exit(status ?? 1)
