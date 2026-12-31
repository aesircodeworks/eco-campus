// Compiles and runs every documentation example, then compares the P11 supply figures with a new
// study run. Run `npm run build:package` first.
import { spawn } from 'node:child_process'
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const failures = []
const examples = []

mkdirSync(join(root, 'build'), { recursive: true })
const dir = mkdtempSync(join(root, 'build/docs-check-'))
try {
  mkdirSync(join(dir, 'examples'))
  for (const page of globSync(['docs/**/*.md', 'packages/eco-campus/README.md'], { cwd: root }))
    extractExamples(page)
  await compileExamples()
  // Examples that do not compile would only fail again when run.
  if (!failures.length) await runExamples()
  await checkFigures()
} finally {
  rmSync(dir, { recursive: true, force: true })
}

for (const failure of failures) console.error(failure)
console.log(`${examples.length} examples checked, ${failures.length} problems`)
if (failures.length) process.exitCode = 1

function extractExamples(page) {
  const text = readFileSync(join(root, page), 'utf8')
  let previous = { code: '', extension: '' }
  let found = 0
  // A block without imports continues the block before it on the same page.
  for (const match of text.matchAll(/^```(ts|js)\n([\s\S]*?)^```$/gm)) {
    found++
    const continues = previous.code && !/^import /m.test(match[2])
    const before = continues ? previous.code : ''
    const extension = continues ? previous.extension : match[1] === 'ts' ? '.ts' : '.mjs'
    previous = { code: before + match[2], extension }
    const line = text.slice(0, match.index).split('\n').length + 1
    const inherited = before.split('\n').length - 1
    const file = `${examples.length}${extension}`
    // Mark each output that has an expected value, without moving any line.
    const code = previous.code
      .split('\n')
      .map((row, i) => (expectation(row) ? `console.log('\\n@@${i}'); ${row}` : row))
      .join('\n')
    writeFileSync(join(dir, 'examples', file), `${code}\nexport {}\n`)
    examples.push({ page, line, file, inherited, rows: previous.code.split('\n') })
  }
  const fences = text.match(
    /^\s*(?:`{3,}|~{3,})\s*(?:[tj]sx?|[mc][tj]s|typescript|javascript)\b/gim,
  )
  if ((fences?.length ?? 0) !== found)
    failures.push(`${page} has a code block this check cannot read. Use \`\`\`ts or \`\`\`js.`)
}

async function compileExamples() {
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify({
      extends: '../../packages/eco-campus/tsconfig.json',
      compilerOptions: {
        rootDir: '.',
        noEmit: true,
        declaration: false,
        noUnusedLocals: false,
        lib: ['ES2022', 'DOM', 'DOM.Iterable'],
      },
      include: ['examples/*.ts'],
    }),
  )
  const tsc = await run(join(root, 'node_modules/.bin/tsc'), ['-p', dir, '--pretty', 'false'])
  if (tsc.ok) return
  const before = failures.length
  for (const [, file, row, message] of tsc.stdout.matchAll(
    /examples\/(\d+\.ts)\((\d+),\d+\): error (.*)/g,
  )) {
    const { page, line, inherited } = examples.find((e) => e.file === file)
    // The block that owns an inherited line reports it.
    if (row > inherited) failures.push(`${page}:${line + Number(row) - inherited - 1} ${message}`)
  }
  if (failures.length === before) failures.push(`TypeScript failed\n${tsc.stdout}${tsc.stderr}`)
}

async function runExamples() {
  const queue = [...examples]
  const worker = async () => {
    for (let example; (example = queue.shift());) {
      const { page, line, file, inherited, rows } = example
      const result = await run(process.execPath, ['--import', 'tsx', join(dir, 'examples', file)])
      if (!result.ok) failures.push(`${page}:${line} failed to run\n${result.stderr.trim()}`)
      else
        for (const part of result.stdout.split('\n@@').slice(1)) {
          const row = parseInt(part)
          const output = part.slice(String(row).length)
          const missing = expectation(rows[row]).filter((value) => !hasValue(output, value))
          if (missing.length && row >= inherited)
            failures.push(
              `${page}:${line + row - inherited} expected ${missing.join(', ')} but printed${output.trimEnd()}`,
            )
        }
    }
  }
  await Promise.all([worker(), worker()])
}

// The numbers, booleans, Reference Codes and quoted keys in `console.log(…) // comment`.
function expectation(row) {
  const comment = row.match(/^console\.log\(.*\) \/\/ (.*)$/)?.[1]
  const values = comment?.match(
    /'[^']+'|ECO-[A-Z]+-\d+|(?<![\w-])-?\d+(?:\.\d+)?(?!\w)|true|false/g,
  )
  return values?.map((value) => value.replaceAll("'", ''))
}

function hasValue(text, value) {
  return new RegExp(`(?<![\\w.,-])${RegExp.escape(value)}(?![\\w])(?!\\.\\d)`).test(text)
}

async function checkFigures() {
  const study = join(dir, 'study')
  const result = await run(process.execPath, ['scripts/verification/destination.mjs', study])
  if (!result.ok) return void failures.push(`The P11 study failed\n${result.stderr.trim()}`)

  const page = 'docs/P11.md'
  // Ignore table padding and separator rows.
  const text = readFileSync(join(root, page), 'utf8')
    .replace(/^\|[ :|-]+\|\n/gm, '')
    .replace(/ +/g, ' ')
  const read = (name) => {
    const [header, ...rows] = readFileSync(join(study, `EC-P10.8-${name}.csv`), 'utf8')
      .trim()
      .split('\n')
      .map((row) => row.split(','))
    // `backup` appears twice, first as a true/false input. The later amount wins.
    const records = rows.map((row) => Object.fromEntries(header.map((key, i) => [key, row[i]])))
    return Object.fromEntries(records.map((record) => [record.month, record]))
  }
  const reference = read('reference')
  const outage = read('outage')
  const { Year: year, Mar: march, Aug: august, ...others } = reference
  const thousands = (value, digits) => (value / 1000).toFixed(digits)
  const whole = (value) => Math.round(value).toLocaleString('en-US')
  const caseRow = (label, { Year: { peak, backup, import: shortfall } }) =>
    `| ${label} | ${Number(peak).toFixed(1)} kW | ${Number(backup) ? thousands(backup, 1) : 0} MWh | ${thousands(shortfall, 1)} MWh |`
  const worst = [march, august, ...Object.values(others)].reduce((a, b) =>
    Number(b.import) > Number(a.import) ? b : a,
  )
  const monthName = new Date(`${worst.month} 1, 2024`).toLocaleString('en-US', { month: 'long' })
  const expected = [
    [
      '| Case | Peak | Standby | Remaining shortfall |',
      caseRow('Reference', reference),
      caseRow('Residents only', read('quiet')),
      caseRow('70% solar and 65% crop yield', read('shade')),
      caseRow('Backup lost', outage),
    ].join('\n'),
    `March has ${march.rain_mm} mm of rain and ${thousands(march.import, 2)} MWh shortfall`,
    `August has ${august.rain_mm} mm and ${thousands(august.import, 2)} MWh shortfall`,
    `${monthName} is the worst month, with ${thousands(worst.import, 2)} MWh`,
    `leaves a ${thousands(outage.Year.criticalGap, 1)} MWh critical gap`,
    `${thousands(year.load, 2)} MWh against ${thousands(year.pv, 2)} MWh PV generation`,
    `${thousands(year.annual_crop_kg, 2)} t of crops`,
    `${thousands(year.annual_food_imports_kg, 2)} t requires imports`,
    `farm irrigation is ${whole(year.irrigation)} m³ and farm electricity is ${thousands(year.farmKWh, 1)} MWh`,
    `Domestic demand is ${whole(year.water)} m³`,
  ]
  if ([march, august].every((month) => Number(month.endStorage) === 0) && !Number(year.fullHours))
    expected.push('Storage ends March and August empty and never fully recharges')
  else failures.push(`${page} says storage ends March and August empty and never fully recharges`)
  for (const figure of expected)
    if (!new RegExp(`(?<![\\d.,])${RegExp.escape(figure)}`).test(text))
      failures.push(`${page} should say: ${figure}`)
}

function run(command, args) {
  return new Promise((done) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 120_000,
      killSignal: 'SIGKILL',
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => (stdout += chunk))
    child.stderr.on('data', (chunk) => (stderr += chunk))
    child.on('error', (error) => done({ ok: false, stdout, stderr: String(error) }))
    child.on('close', (code, signal) => {
      if (signal) stderr += `\nStopped by ${signal}. Each command has two minutes to finish.`
      done({ ok: code === 0, stdout, stderr })
    })
  })
}
