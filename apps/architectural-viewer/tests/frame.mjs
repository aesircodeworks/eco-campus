import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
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
  const active = async (id) => assert.equal(await el(id).getAttribute('aria-pressed'), 'true', id)
  const settled = async () => {
    await page.waitForTimeout(820)
    await page.waitForFunction(() => !document.querySelector('.previous-floor'))
  }
  await page.goto(pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href + '#structure')
  await el('loading').waitFor({ state: 'hidden', timeout: 20000 })
  await snap('assembly')
  assert.equal(await page.getAttribute('header', 'data-page'), 'structure')
  await active('frame-assembly')
  await click('bay1')
  await settled()
  assert.match(await el('memberText').innerText(), /4.69 m run/)
  await click('bay2')
  await settled()
  assert.match(await el('memberText').innerText(), /7.96 m run/)
  await snap('bay')
  await click('closeMember')
  await click('frame-exploded')
  await settled()
  await snap('frame-exploded')
  await click('floor-L02')
  await settled()
  await active('frame-orbit')
  await snap('floor-frame')
  await click('only-tips')
  await snap('cantilevers')
  await click('frameReset')
  await click('frame-plan')
  await click('floor-L01')
  await settled()
  assert(await page.locator('#frameDrawing circle').isVisible())
  await click('floor-L02')
  await settled()
  await snap('frame-plan')
  assert.equal(await page.locator('#frameDrawing text').textContent(), '7.28 m')
  await click('floor-L00')
  await settled()
  await snap('ground-frame')
  await click('show-beams')
  await click('show-slabs')
  await click('show-rings')
  await snap('foundations')
  await page.mouse.click(820, 480)
  await snap('inspection')
  assert.match(await el('memberText').innerText(), /Tree root reserve/)
  await click('memberLevel')
  await settled()
  await active('frame-assembly')
  await click('closeMember')
  await click('frameReset')
  await click('slabFinish')
  await snap('solid')
  const download = page.waitForEvent('download')
  await click('capture')
  const saved = await download
  const img = await readFile(await saved.path())
  assert(img.length > 100000)
  assert.match(saved.suggestedFilename(), /Structure-assembly/)
  await click('studies')
  await click('services')
  assert(await el('servicePanel').isVisible())
  assert(await el('framePanel').isHidden())
  await click('studies')
  await click('structure')
  assert(await el('servicePanel').isHidden())
  await click('backModel')
  await active('mode-orbit')
  await page.keyboard.press('s')
  assert.equal(await page.getAttribute('header', 'data-page'), 'structure')
  await page.keyboard.press('Escape')
  await active('mode-orbit')
  for (const width of [
    1761, 1701, 1561, 1530, 1441, 1440, 1280, 1241, 1120, 1111, 1041, 1024, 910, 861, 800, 761, 390, 320,
  ]) {
    await page.setViewportSize({ width, height: 844 })
    const clear = await page.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect()
      const [a, b, c] = ['.identity', '#modes', '.actions'].map(rect)
      return (
        a.right <= c.left &&
        c.right <= innerWidth &&
        (b.top > a.bottom || (a.right <= b.left && b.right <= c.left))
      )
    })
    assert(clear, 'Header overlap at ' + width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(new URL(page.url()).hash, '#interior')
  await click('studies')
  await click('structure')
  await page.waitForSelector('header[data-page="structure"]')
  await page.reload()
  await el('loading').waitFor({ state: 'hidden' })
  await snap('mobile-assembly')
  await click('frameToggle')
  await snap('mobile-layers')
  await click('only-columns')
  await click('storeyToggle')
  await click('floor-RF')
  await settled()
  await snap('mobile-frame')
  await active('floor-RF')
  assert.deepEqual(errors, [])
  console.log('PASS · Structure, floors, filters, member inspection, offline export, modes and phone')
} finally {
  await browser.close()
}
