// Build the API reference from the package's public entry points with `deno doc`.
// Deno reads import paths from a deno.json beside the source, so work on a copy in build/.
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, posix } from 'node:path'
import vm from 'node:vm'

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
function writeDenoConfig(map) {
  writeFileSync(
    join(source, 'deno.json'),
    JSON.stringify({ name, version, exports: map, unstable: ['sloppy-imports'] }, null, 2),
  )
}
writeDenoConfig(exports)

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

function runDeno(args, map = exports) {
  writeDenoConfig(map)
  const result = spawnSync(
    'deno',
    ['doc', '--quiet', '--no-lock', '--no-remote', ...args, ...Object.values(map)],
    { cwd: source, stdio: 'inherit' },
  )
  if (result.error?.code === 'ENOENT') {
    console.error('Install Deno 2 to build the API reference: https://docs.deno.com/runtime/')
    process.exit(1)
  }
  if (result.error) throw result.error
  return result.status ?? 1
}

function loadSearchIndex(dir) {
  const ctx = { window: {} }
  vm.runInNewContext(readFileSync(join(dir, 'search_index.js'), 'utf8'), ctx)
  return ctx.window.DENO_DOC_SEARCH_INDEX
}

function symbolRelPath(file, symName, ext = '.html') {
  return (file === '.' ? '' : file + '/') + '~/' + symName + ext
}

function isTypeKind(kinds) {
  return kinds.length > 0 && kinds.every((k) => k === 'interface' || k === 'typeAlias')
}

function collectEntrySymbols() {
  // Query `deno doc --json` for the authoritative, un-deduplicated export list of every entry point.
  // Unlike search_index.js and all_symbols.html, this includes re-exports whose HTML pages Deno
  // still writes into each entry point's `~/` directory.
  const result = spawnSync(
    'deno',
    ['doc', '--json', '--no-lock', '--no-remote', ...Object.values(exports)],
    { cwd: source, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  if (result.error) throw result.error
  if (result.status !== 0) {
    process.stderr.write(result.stderr || '')
    process.exit(result.status ?? 1)
  }
  const doc = JSON.parse(result.stdout)
  const fileUrlToEntry = new Map(
    Object.entries(exports).map(([exportKey, relTs]) => [
      pathToFileURL(join(source, relTs)).href,
      exportKey === '.' ? '.' : exportKey.slice(2),
    ]),
  )

  const byEntry = new Map()
  const kindByKey = new Map()
  const kindByName = new Map()
  for (const [fileUrl, mod] of Object.entries(doc.nodes)) {
    const entry = fileUrlToEntry.get(fileUrl)
    if (!entry) continue
    const set = new Set()
    for (const sym of mod.symbols ?? []) {
      const exported = (sym.declarations ?? []).filter(
        (d) => d.declarationKind === 'export' && d.kind !== 'moduleDoc',
      )
      if (!exported.length || !sym.name || sym.name.includes('.')) continue
      set.add(sym.name)
      const kinds = exported.map((d) => d.kind)
      kindByKey.set(`${entry}:${sym.name}`, kinds)
      const concrete = kinds.filter((k) => k !== 'reference')
      if (concrete.length && !kindByName.has(sym.name)) kindByName.set(sym.name, concrete)
    }
    byEntry.set(entry, set)
  }
  return { byEntry, kindByKey, kindByName }
}

function resolveCaseCollisions() {
  const { byEntry, kindByKey, kindByName } = collectEntrySymbols()
  // Maps original relative HTML path (e.g. "destination/~/DestinationSession.html")
  // to its case-safe replacement path (e.g. "destination/~/DestinationSession.type.html").
  const renamedPaths = new Map()
  const renamedStemByKey = new Map()
  const collidingEntries = new Map()

  for (const [file, symbols] of byEntry) {
    const groups = new Map()
    for (const symName of symbols) {
      const low = symName.toLowerCase()
      const list = groups.get(low) ?? []
      list.push(symName)
      groups.set(low, list)
    }
    const typePick = new Set()
    const valuePick = new Set()
    for (const group of groups.values()) {
      if (group.length < 2) continue
      const types = group.filter((s) => {
        const localKinds = (kindByKey.get(`${file}:${s}`) ?? []).filter((k) => k !== 'reference')
        const kinds = localKinds.length ? localKinds : (kindByName.get(s) ?? [])
        return isTypeKind(kinds)
      })
      const values = group.filter((s) => !types.includes(s))
      if (types.length === 1 && values.length === 1) {
        typePick.add(types[0])
        valuePick.add(values[0])
        const stem = `${types[0]}.type`
        renamedStemByKey.set(`${file}:${types[0]}`, stem)
        renamedPaths.set(symbolRelPath(file, types[0]), symbolRelPath(file, stem))
      } else {
        group.sort((a, b) => a.localeCompare(b))
        valuePick.add(group[0])
        for (let i = 1; i < group.length; i++) {
          typePick.add(group[i])
          const stem = `${group[i]}.alt${i}`
          renamedStemByKey.set(`${file}:${group[i]}`, stem)
          renamedPaths.set(symbolRelPath(file, group[i]), symbolRelPath(file, stem))
        }
      }
    }
    if (typePick.size || valuePick.size) {
      collidingEntries.set(file, { symbols, typePick, valuePick })
    }
  }

  if (!collidingEntries.size) return { renamedPaths, renamedStemByKey }

  // Run two isolated passes (types-side and values-side) so neither clobbers the other on
  // case-insensitive filesystems while preserving full cross-links to all other exports.
  const makeShimMap = (side) => {
    const map = { ...exports }
    for (const [file, { symbols, typePick, valuePick }] of collidingEntries) {
      const exportKey = file === '.' ? '.' : './' + file
      const origTarget = exports[exportKey]
      const omit = side === 'types' ? valuePick : typePick
      const keep = [...symbols].filter((sym) => !omit.has(sym))
      const shimName = `./__shim_${side}_${file.replaceAll('/', '_')}.ts`
      const origImport = origTarget.replace(/\.ts$/, '.js')
      writeFileSync(
        join(source, shimName),
        `export { ${keep.join(', ')} } from ${JSON.stringify(origImport)}\n`,
      )
      map[exportKey] = shimName
    }
    return map
  }

  const typesDir = join(base, 'build/api-types')
  const valuesDir = join(base, 'build/api-values')
  rmSync(typesDir, { recursive: true, force: true })
  rmSync(valuesDir, { recursive: true, force: true })

  try {
    const st1 = runDeno(['--html', '--name=' + name, '--output=' + typesDir], makeShimMap('types'))
    if (st1 !== 0) process.exit(st1)
    const st2 = runDeno(
      ['--html', '--name=' + name, '--output=' + valuesDir],
      makeShimMap('values'),
    )
    if (st2 !== 0) process.exit(st2)

    for (const [file, { typePick, valuePick }] of collidingEntries) {
      for (const symName of valuePick) {
        const rel = symbolRelPath(file, symName)
        const dst = join(output, rel)
        if (existsSync(dst)) unlinkSync(dst)
        cpSync(join(valuesDir, rel), dst)
      }
      for (const symName of typePick) {
        const srcRel = symbolRelPath(file, symName)
        const dstRel = renamedPaths.get(srcRel)
        const oldDst = join(output, srcRel)
        // On case-sensitive filesystems, remove the original unrenamed type file.
        if (
          existsSync(oldDst) &&
          ![...valuePick].some((v) => v.toLowerCase() === symName.toLowerCase())
        ) {
          unlinkSync(oldDst)
        }
        cpSync(join(typesDir, srcRel), join(output, dstRel))
      }
    }
  } finally {
    rmSync(typesDir, { recursive: true, force: true })
    rmSync(valuesDir, { recursive: true, force: true })
  }

  return { renamedPaths, renamedStemByKey }
}

if (!lint) rmSync(output, { recursive: true, force: true })
const mode = lint ? ['--lint'] : ['--html', '--name=' + name, '--output=' + output]
const status = runDeno(mode)

if (status === 0 && !lint) {
  const searchIndex = loadSearchIndex(output)
  const { renamedPaths, renamedStemByKey } = resolveCaseCollisions()
  rmSync(source, { recursive: true, force: true })

  // Build import specifier rewrite table: "." -> "@aesircodeworks/eco-campus",
  // "destination" -> "@aesircodeworks/eco-campus/destination", etc.
  const specifierMap = new Map(
    Object.keys(exports).map((key) => {
      const raw = key === '.' ? '.' : key.slice(2)
      const pkg = key === '.' ? name : `${name}/${raw}`
      return [raw, pkg]
    }),
  )

  const escapeSlash = (url) => url.replaceAll('/', '&#x2F;')
  const local = escapeSlash(pathToFileURL(source).href + '/')
  const remote = escapeSlash(
    repository.url.replace(/^git\+|\.git$/g, '') + '/blob/main/' + repository.directory + '/',
  )

  for (const relPath of readdirSync(output, { recursive: true })) {
    if (!relPath.endsWith('.html')) continue
    const file = join(output, relPath)
    const relPosix = relPath.replaceAll('\\', '/')
    const pageDir = posix.dirname(relPosix)
    let html = readFileSync(file, 'utf8')

    // 1. Send source links to GitHub instead of the temporary build/api-source copy.
    html = html.replaceAll(local, remote)

    // 2. Rewrite Deno's bare export specifiers in Usage snippets and copy buttons to real npm imports.
    html = html.replace(/from &quot;([^&"]+)&quot;/g, (match, spec) => {
      const normalized = spec.replaceAll('&#x2F;', '/')
      const pkg = specifierMap.get(normalized)
      return pkg ? `from &quot;${pkg}&quot;` : match
    })

    // 3. Rewrite hrefs pointing to case-renamed collision pages using exact resolved paths.
    if (renamedPaths.size) {
      html = html.replace(/href="([^"]+)"/g, (match, rawHref) => {
        const decoded = rawHref.replaceAll('&#x2F;', '/')
        if (
          decoded.startsWith('http://') ||
          decoded.startsWith('https://') ||
          decoded.startsWith('#') ||
          decoded.startsWith('mailto:')
        )
          return match
        const hashIdx = decoded.indexOf('#')
        const pathPart = hashIdx === -1 ? decoded : decoded.slice(0, hashIdx)
        const hashPart = hashIdx === -1 ? '' : decoded.slice(hashIdx)
        if (!pathPart) return match
        const resolved = posix.normalize(posix.join(pageDir === '.' ? '' : pageDir, pathPart))
        const replacement = renamedPaths.get(resolved)
        if (!replacement) return match
        const relTarget = posix.relative(pageDir === '.' ? '' : pageDir, replacement)
        const encoded = rawHref.includes('&#x2F;') ? escapeSlash(relTarget) : relTarget
        return `href="${encoded}${hashPart}"`
      })
    }

    writeFileSync(file, html)
  }

  // 4. Normalize and validate every search index target:
  //    - Apply case-collision renames.
  //    - Map nested members without their own HTML page (e.g. Campus.events.on) to their
  //      existing parent HTML page (e.g. ~/Campus.events.html).
  //    - Fail the build if any indexed target does not exist on disk.
  const validatedNodes = []
  for (const node of searchIndex.nodes) {
    const renamedStem = renamedStemByKey.get(`${node.file}:${node.name}`)
    let relUrl = renamedStem
      ? symbolRelPath(node.file, renamedStem)
      : symbolRelPath(node.file, node.name)
    if (!existsSync(join(output, relUrl))) {
      const parts = node.name.split('.')
      let fallback = null
      for (let len = parts.length - 1; len >= 1; len--) {
        const parentName = parts.slice(0, len).join('.')
        const parentRenamed = renamedStemByKey.get(`${node.file}:${parentName}`)
        const candidate = symbolRelPath(node.file, parentRenamed ?? parentName)
        if (existsSync(join(output, candidate))) {
          fallback = candidate
          break
        }
      }
      if (!fallback) {
        throw Error(
          `Search index target missing HTML page: ${node.file} -> ${node.name} (${relUrl})`,
        )
      }
      relUrl = fallback
    }
    validatedNodes.push({ ...node, url: relUrl })
  }
  searchIndex.nodes = validatedNodes
  writeFileSync(
    join(output, 'search_index.js'),
    `(function () {\n  window.DENO_DOC_SEARCH_INDEX = ${JSON.stringify(searchIndex)};\n})()\n`,
  )

  // 5. Fix search.js root path calculation and use validated result.url directly.
  const searchJsPath = join(output, 'search.js')
  let searchJs = readFileSync(searchJsPath, 'utf8')
  const oldRootCalc = `const currentFile =
  document.querySelector("meta[name='doc-current-file']").attributes
    .getNamedItem("content").value;
const pathToRoot = "../".repeat(
  currentFile ? (currentFile.split("/").length + 1) : 0,
);`
  const newRootCalc = `const searchScript = document.currentScript?.getAttribute("src") ?? "search.js";
const pathToRoot = searchScript.replace(/search\\.js$/, "");`
  if (!searchJs.includes(oldRootCalc)) {
    throw Error('Unexpected search.js root calculation format')
  }
  searchJs = searchJs.replace(oldRootCalc, newRootCalc)
  const oldHref = 'href="${pathToRoot}${result.file}/~/${result.name}.html"'
  const newHref = 'href="${pathToRoot}${result.url}"'
  if (!searchJs.includes(oldHref)) {
    throw Error('Unexpected search.js result href format')
  }
  searchJs = searchJs.replace(oldHref, newHref)
  writeFileSync(searchJsPath, searchJs)

  // 6. Final integrity check: verify zero case-insensitive collisions remain among generated files.
  const seenLower = new Map()
  for (const relPath of readdirSync(output, { recursive: true })) {
    if (!relPath.endsWith('.html')) continue
    const low = relPath.toLowerCase()
    if (seenLower.has(low)) {
      throw Error(`Unresolved case-insensitive collision: ${seenLower.get(low)} vs ${relPath}`)
    }
    seenLower.set(low, relPath)
  }

  console.log('Wrote ' + Object.keys(exports).length + ' entry points to build/api/index.html')
} else {
  rmSync(source, { recursive: true, force: true })
}
process.exit(status)
