import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// Playwright launches an ephemeral profile. No system pointer capture.
const dir = resolve(process.env.TEST_RESULTS || 'test-results')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 820 },
    reducedMotion: 'reduce',
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  await p.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('No pointer lock in tests'))
  })
  p.setDefaultTimeout(55000)
  const load = async (mode) => {
    await p.waitForSelector('#viewer[data-mode="' + mode + '"] #scene[data-ready=true]')
    await p.waitForSelector('#loading', { state: 'hidden' })
  }
  const shot = async (name) => {
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
    await p.screenshot({ path: resolve(dir, 'x2-' + name + '.png') })
    console.log('Checked', name)
  }
  const click = async (selector) => p.locator(selector).click()
  const press = async (id, val) =>
    assert.equal(await p.locator('#mp-' + id).getAttribute('aria-pressed'), String(val))
  p.on('pageerror', (e) => console.log('ERROR', e.message))
  const html = pathToFileURL(resolve(process.argv[2] || 'dist/MP-X02.html')).href
  await p.goto(html)
  await load('terrain')
  await shot('overview')
  await click('#tx-open')
  await click('#tx-contours')
  await click('#tx-canopy')
  await click('#tx-wetland')
  await shot('wetland')
  await click('#tx-open')
  await click('#tx-low')
  assert.match(await p.innerText('#tx-waterline'), /-1.38/)
  await shot('dry')
  await click('#tx-high')
  await click('#tx-canopy')
  await click('#tx-contours')
  await click('#tx-approach')
  await shot('approach')
  await click('#mp-walk')
  await press('walk', true)
  await shot('arrival')
  await p.fill('#mp-seek', '50')
  await shot('rainwalk')
  await click('#tx-free')
  const prior = await p.innerText('#tx-elevation')
  await p.keyboard.down('KeyW')
  await p.waitForFunction((v) => document.querySelector('#tx-elevation').textContent !== v, prior)
  await p.keyboard.up('KeyW')
  await click('#tx-free')
  await click('#tx-exit')
  await click('#mp-back')
  for (const [route, at, lane] of [
    ['resident', '169', 'resident'],
    ['freight', '733', 'freight'],
    ['field', '26', 'T2'],
  ]) {
    await click('[data-trip=' + route + ']')
    await click('#mp-walk')
    await p.fill('#mp-seek', at)
    assert.ok((await p.innerText('#tx-elevation')).startsWith(lane))
    await shot(route)
    await p.keyboard.press('Escape')
    await press('walk', false)
    await click('#mp-back')
  }
  await click('#mp-places')
  await click('[data-zone=V]')
  await shot('village')
  await p.setViewportSize({ width: 390, height: 844 })
  await click('#mp-open')
  await click('#mp-close')
  assert(await p.locator('#mp-open').evaluate((button) => button === document.activeElement))
  await click('#tx-open')
  await shot('mobile')
  await click('#tx-close')
  await click('#mp-walk')
  await shot('mobile-walk')
  await click('#tx-exit')
  await click('#studies')
  await click('#studyMenu a[href="#interior"]')
  await load('orbit')
  await click('a.identity')
  await load('home')
  await click('.home-places a[href="#terrain"]')
  await load('terrain')
  await p.goto(pathToFileURL(resolve('dist/MP-X01.html')).href)
  await load('expansion')
  await p.goto(pathToFileURL(resolve('dist/index.html')).href)
  await load('home')
  assert.deepEqual(errors, [])
  console.log('MP-X02, MP-X01 and P03.11 OK')
} finally {
  await browser.close()
}
