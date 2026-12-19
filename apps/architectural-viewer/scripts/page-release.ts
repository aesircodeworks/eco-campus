import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative, sep } from 'node:path'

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
    modelRevision: revision(model, ['dist/src/', 'dist/assets/', 'package.json']),
    renderingConfiguration: 'webgl2-white-model-isometric-se-1',
  }
  return {
    ...fields,
    evidenceId: 'iso-' + createHash('sha256').update(JSON.stringify(fields)).digest('hex'),
  }
}
