import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, posix, relative, sep } from 'node:path'
import { parseSync } from 'vite'

// Stamp the actual viewer and workspace package inputs. Neither a Git branch
// name nor an unchanged npm version identifies a particular model build.
function revision(base: string, paths: string[]) {
  const hash = createHash('sha256')
  function add(file: string) {
    hash.update(relative(base, file).split(sep).join('/') + '\0')
    hash.update(readFileSync(file, 'utf8').replaceAll('\r\n', '\n') + '\0')
  }
  function visit(dir: string) {
    for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : 1,
    )) {
      const file = join(dir, item.name)
      if (item.isDirectory()) visit(file)
      else if (/\.(tsx?|css|js|json|mjs)$/.test(file) && !file.endsWith('.d.ts')) add(file)
    }
  }
  for (const path of paths) {
    const file = join(base, path)
    if (path.endsWith('/')) visit(file)
    else add(file)
  }
  return hash.digest('hex')
}

// The package compiles src/**/*.ts with rootDir "." and copies imported JSON.
// tsc leaves obsolete outputs in dist, so enumerate from the current sources
// but hash the compiled bytes that the viewer actually consumes.
export function modelRevision(base: string) {
  const scripts: string[] = []
  const assets = new Set<string>()
  for (const name of readdirSync(join(base, 'src'), { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.ts') || name.endsWith('.d.ts')) continue
    const source = posix.join('src', name.split(sep).join('/'))
    scripts.push(posix.join('dist', source.slice(0, -3) + '.js'))
    const text = readFileSync(join(base, source), 'utf8')
    if (!text.includes('.json')) continue
    const { staticImports, staticExports } = parseSync(source, text).module
    for (const { moduleRequest } of [...staticImports, ...staticExports.flatMap((e) => e.entries)]) {
      const specifier = moduleRequest?.value
      if (specifier?.startsWith('.') && specifier.endsWith('.json'))
        assets.add(posix.join('dist', posix.dirname(source), specifier))
    }
  }
  return revision(base, scripts.sort().concat([...assets].sort(), 'package.json'))
}

export function activeBuild() {
  const base = fileURLToPath(new URL('../', import.meta.url))
  const model = join(base, '../../packages/eco-campus')
  const fields = {
    application: '@aesircodeworks/architectural-viewer',
    applicationBuild: revision(base, [
      'src/',
      'scripts/',
      'contracts/',
      'vite.config.ts',
      'package.json',
      '../../package-lock.json',
    ]),
    modelRevision: modelRevision(model),
    renderingConfiguration: 'webgl2-white-model-isometric-se-1',
  }
  return {
    ...fields,
    evidenceId: 'iso-' + createHash('sha256').update(JSON.stringify(fields)).digest('hex'),
  }
}
