import { requireZoneIdentity } from '@aesircodeworks/eco-campus'
import { chromeOptions, checkRequests, serveViewer } from './preview.mjs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

// Playwright launches an ephemeral profile. No system pointer capture.
const dir = resolve(process.env.TEST_RESULTS || 'test-results')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  ...chromeOptions,
  headless: true,
  args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const baseURL = await serveViewer(browser)
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  checkRequests(p, baseURL, errors)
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
    await p.screenshot({ path: resolve(dir, 'mp-' + name + '.png') })
    console.log('Checked', name)
  }
  const click = async (selector) => p.locator(selector).click()
  const press = async (id, val) =>
    assert.equal(await p.locator('#mp-' + id).getAttribute('aria-pressed'), String(val))
  await p.goto(baseURL + '/expansion')
  await load('expansion')
  assert.equal(await p.locator('[data-zone]').count(), 8)
  await shot('site')
  await click('#mp-pins button[title="Forest Village"]')
  assert.equal(await p.locator('[data-lot]').count(), 19)
  await shot('village')
  await click('[data-lot=H04]')
  assert.match(await p.innerText('#mp-content'), /ECO-FAC-000018/)
  assert.match(await p.innerText('#mp-content'), /120 m²/)
  await click('#mp-plan')
  await press('plan', true)
  await click('#mp-places')
  await shot('plan')
  await click('#mp-orbit')
  for (const key of ['dome', 'roofs', 'forest', 'labels']) {
    await click('#mp-' + key)
    await press(key, false)
  }
  await shot('uncovered')
  for (const key of ['dome', 'roofs', 'forest', 'labels']) await click('#mp-' + key)
  await click('[data-zone="' + requireZoneIdentity('A').identifier + '"]')
  await shot('arrival')
  await click('#mp-routes')
  for (const [route, length] of [
    ['visitor', '189.3'],
    ['resident', '208.1'],
    ['freight', '778'],
    ['field', '73'],
  ]) {
    await click('[data-trip=' + route + ']')
    const seek = p.locator('#mp-seek')
    if (route === 'visitor') {
      await click('#mp-play')
      await p.waitForFunction(() => Number(document.querySelector('#mp-seek').value) > 0)
      await click('#mp-plan')
      await click('#mp-play')
      await click('#mp-orbit')
      await seek.fill('110')
      await shot('journey')
      await click('#mp-follow')
      await press('follow', true)
      await click('#mp-follow')
    }
    await seek.fill(await seek.getAttribute('max'))
    assert.equal(await p.innerText('#mp-distance'), length + ' / ' + length + ' m')
    await click('#mp-back')
  }
  await click('#mp-places')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await click('#mp-open')
  await click('#mp-routes')
  await click('[data-trip=freight]')
  await shot('mobile-journey')
  await click('#mp-back')
  await click('#mp-close')
  await click('#studies')
  await click('#studyMenu a[href="/interior"]')
  await load('orbit')
  await click('a.identity')
  await load('home')
  await click('.home-places a[href="/expansion"]')
  await load('expansion')
  await p.goto(baseURL)
  await load('home')
  assert.deepEqual(errors, [])
  console.log('Verified all paths, mobile controls and links to the tree building and Home.')
} finally {
  await browser.close()
}
