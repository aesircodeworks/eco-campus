import { chromeOptions, checkRequests, serveViewer } from './preview.mjs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
const output = resolve('test-results')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  ...chromeOptions,
  headless: true,
  args: [
    '--disable-gpu-compositing',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
try {
  const baseURL = await serveViewer(browser)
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
  checkRequests(page, baseURL, errors)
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
  const wait = () => page.waitForTimeout(850)
  const checked = async (id, value = true) =>
    assert.equal(await el(id).getAttribute('aria-checked'), String(value))
  const ready = async () => page.waitForSelector('#loading', { state: 'hidden' })
  await page.goto(baseURL + '/landscape')
  await ready()
  const active = async (name) => assert.equal(await el('viewer').getAttribute('data-mode'), name)
  const change = async (id) => {
    await click(id)
    await wait()
  }
  const place = async (label) => {
    await el('deckPlaces').selectOption({ label })
    await wait()
  }
  await active('landscape')
  await snap('roof-garden')
  // Sample the WebGL canvas alone so a switch changing color cannot pass this check.
  const roofView = () =>
    el('scene').evaluate(async (canvas) => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const sample = document.createElement('canvas')
      sample.width = 160
      sample.height = 100
      sample.getContext('2d').drawImage(canvas, 0, 0, sample.width, sample.height)
      return sample.toDataURL()
    })
  const planted = await roofView()
  await click('deck-planting')
  await checked('deck-planting', false)
  assert((await roofView()) !== planted, 'Vegetation should redraw without moving the camera')
  await click('deck-planting')
  await place('B32 · Island')
  await snap('island')
  assert.match(await el('bedNote').innerText(), /Drains to RF-RW/)
  await place('Garden bay 1')
  await snap('garden-bay')
  await click('deck-beds')
  await checked('deck-planting', false)
  await click('deck-planting')
  await checked('deck-beds')
  await click('deck-furniture')
  await checked('deck-furniture', false)
  await click('deck-furniture')
  await change('deckReset')
  await change('deckPlan')
  await click('deck-drainage')
  await snap('roof-water')
  await click('deck-irrigation')
  await snap('roof-drip')
  await page.getByRole('button', { name: 'RF-RW1', exact: true }).click()
  await wait()
  await snap('outlet')
  assert.match(await el('bedNote').innerText(), /Proposed storm connection/)
  await change('deckReset')
  await change('deck-L01')
  await snap('terrace-water')
  await click('deck-drainage')
  await click('deck-irrigation')
  await change('deckOrbit')
  await snap('east-deck')
  await place('East terrace')
  await snap('east-tables')
  await change('deck-L02')
  await snap('review-deck')
  await place('Review terrace 2')
  await snap('review-table')
  await click('deckWalk')
  await active('walk')
  await snap('review-walk')
  await page.keyboard.press('g')
  await active('landscape')
  await change('deck-RF')
  await place('Lookout North')
  await snap('lookout')
  await click('deckWalk')
  await active('walk')
  assert(await el('elevator').isHidden())
  await snap('lookout-walk')
  await page.keyboard.press('g')
  await page.setViewportSize({ width: 390, height: 844 })
  await wait()
  await snap('landscape-phone')
  await click('deckToggle')
  await snap('deck-menu')
  await change('deck-L02')
  assert(await el('deckBody').isHidden())
  await snap('terrace-phone')
  await click('deckToggle')
  await place('D22 · Southwest terrace')
  await click('deckToggle')
  await click('deckWalk')
  await active('walk')
  assert.deepEqual(errors, [])
  console.log('PASS · Roof, both terraces, layers, plans, doors, walks, desktop and phone')
} finally {
  await browser.close()
}
