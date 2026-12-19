// Run with node --import tsx after building the package. The release record
// comes from the independent frozen inventory and actual WebGL draws. It is
// never produced by opening a Page or by accepting its own capability rules.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { chromium } from 'playwright-core'
import { chromeOptions } from './preview.mjs'
import { activeBuild } from '../scripts/page-release.ts'
import { inventory } from '../../../scripts/verification/viewer/inventory.mjs'

const stamp = activeBuild()
const { defaults, existingPaths } = inventory()
assert.equal(defaults.length, 388)
assert.equal(existingPaths.length, 29)
const profiles = new Map()
const isolatedSubjects = []
for (const { view } of defaults) {
  const { entityIdentifier, ...parameters } = view
  const profile = parameters.visibility ? 'isolated' : 'standard'
  if (profiles.has(profile)) assert.deepEqual(parameters, profiles.get(profile))
  else profiles.set(profile, parameters)
  if (profile === 'isolated') isolatedSubjects.push(entityIdentifier)
}
assert.equal(isolatedSubjects.length, 5)
const bundle = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    target: 'es2022',
    lib: {
      entry: fileURLToPath(new URL('page-capture.js', import.meta.url)),
      formats: ['iife'],
      name: 'capture',
    },
  },
})
const source = [bundle].flat()[0].output.find((o) => o.type === 'chunk').code
const browser = await chromium.launch({
  // The Chromium job installs Playwright's locked headless shell.
  ...(process.env.VIEWER_BROWSER === 'chromium' && !process.env.CHROMIUM_PATH ? {} : chromeOptions),
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--renderer-process-limit=1'],
})
try {
  const page = await browser.newPage({ viewport: { width: 700, height: 600 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('Disabled in tests'))
  })
  await page.goto('about:blank')
  await page.addScriptTag({ content: source })
  const ids = await page.evaluate(() => {
    window.audit = window.capture.start(192, 164)
    return window.audit.ids
  })
  assert.deepEqual(new Set(ids), new Set(defaults.map((d) => d.view.entityIdentifier)))
  let smallest = Infinity
  for (const [i, id] of ids.entries()) {
    const r = await page.evaluate((id) => window.audit.draw(id), id)
    assert.ok(
      r.changed > 30 && r.changed < 192 * 164 * 0.95,
      r.code + ' produced ' + r.changed + ' foreground pixels',
    )
    assert.deepEqual(errors, [])
    smallest = Math.min(smallest, r.changed)
    if (i < 6 || (i + 1) % 50 === 0)
      console.log(i + 1, r.code, r.parts, 'meshes,', r.changed, 'foreground pixels')
    if (
      process.env.ISOMETRIC_PREVIEWS &&
      (i < 6 ||
        [
          'ECO-LVL-000001',
          'ECO-LVL-000003',
          'ECO-FAC-000001',
          'ECO-SPC-000014',
          'ECO-SPC-000070',
          'ECO-SPC-000173',
        ].includes(r.code))
    ) {
      await page.evaluate((id) => window.audit.draw(id, 600, 460), id)
      await page
        .locator('canvas')
        .screenshot({ path: process.env.ISOMETRIC_PREVIEWS + '/' + r.code + '.png' })
    }
  }
  await page.evaluate(() => window.audit.dispose())
  console.log('All', ids.length, 'WebGL frames passed. Minimum foreground pixels', smallest)
} finally {
  await browser.close()
}
assert.deepEqual(activeBuild(), stamp, 'Build changed during audit')
const record = {
  ...stamp,
  subjects: defaults.length,
  isolatedSubjects,
  ...Object.fromEntries(profiles),
}
const path = new URL('../verification/isometric.json', import.meta.url)
if (process.argv.includes('--record')) writeFileSync(path, JSON.stringify(record, null, 2) + '\n')
else assert.deepEqual(record, JSON.parse(readFileSync(path, 'utf8')))
