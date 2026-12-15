import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const output = resolve('test-results')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--disable-gpu-compositing',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.log(msg.text())
      errors.push(msg.text())
    }
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('disabled'))
  })
  const el = (id) => page.locator('#' + id)
  const click = async (id) => el(id).click()
  const snap = async (name) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: resolve(output, 'P03.11-' + name + '.png') })
    console.log('Checked', name)
  }
  page.setDefaultTimeout(20000)
  const url = pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href
  const wait = () => page.waitForTimeout(850)
  const checked = async (id, value = true) =>
    assert.equal(await el(id).getAttribute('aria-checked'), String(value))
  const ready = async () => page.waitForSelector('#loading', { state: 'hidden' })
  await page.goto(url + '#tree')
  await ready()
  const active = async (name) => assert.equal(await el('viewer').getAttribute('data-mode'), name)
  const view = async (name) => {
    await click('tree-' + name)
    await wait()
    assert.equal(await el('tree-' + name).getAttribute('aria-pressed'), 'true')
  }
  await active('tree')
  await checked('show-foliage')
  await snap('tree')
  await view('crown')
  await snap('crown')
  await click('show-foliage')
  await checked('show-foliage', false)
  await snap('branches')
  await view('roots')
  await checked('show-planting', false)
  assert(await el('show-foliage').isHidden())
  await snap('roots')
  await click('show-roots')
  await checked('show-roots', false)
  await view('garden')
  await checked('show-roots')
  await checked('show-planting')
  await snap('atrium')
  await click('walkGarden')
  await active('walk')
  await wait()
  await snap('garden-walk')
  await page.keyboard.press('t')
  await active('tree')
  await click('treeExterior')
  await wait()
  await active('envelope')
  await checked('skin-tree')
  await click('studyTree')
  await active('tree')
  await page.setViewportSize({ width: 390, height: 844 })
  await wait()
  await snap('tree-phone')
  await click('treeToggle')
  await snap('garden-menu')
  await view('garden')
  assert(await el('treeBody').isHidden())
  await snap('garden-phone')
  await page.keyboard.press('Escape')
  await active('envelope')
  assert.deepEqual(errors, [])
  console.log('PASS · T01 views, layers, walk, envelope, phone')
} finally {
  await browser.close()
}
