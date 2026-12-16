// Exercise the offline controls with software WebGL and a temporary profile.
// Avoid browser screenshots here. Only small canvas samples are read back.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 740 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('disabled in test'))
  })
  const byId = (id) => page.locator('#' + id)
  const click = (id) => byId(id).click()
  const is = async (id, key, value) =>
    assert.equal(await byId(id).getAttribute('aria-' + key), String(value), id)
  const sample = async () =>
    byId('scene').evaluate(async (canvas) => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const small = document.createElement('canvas')
      small.width = 40
      small.height = 30
      const ctx = small.getContext('2d')
      ctx.drawImage(canvas, 0, 0, 40, 30)
      return Array.from(ctx.getImageData(0, 0, 40, 30).data)
    })
  await page.goto(pathToFileURL(resolve('dist/index.html')).href + '#lighting')
  await page.locator('#scene[data-ready="true"]').waitFor()
  assert(await byId('lightPanel').isVisible())
  const day = await sample()
  assert(day.some((v, i) => !(i % 4) && v > 50))
  console.log('Checked day')
  await click('light-night')
  const night = await sample()
  assert.notDeepEqual(night, day)
  console.log('Checked night')
  await click('circuitToggle')
  for (const key of ['tree', 'garden', 'entry', 'rooms', 'steps']) {
    const id = 'circuit-' + key
    await click(id)
    await is(id, 'checked', false)
  }
  assert.notDeepEqual(await sample(), night)
  await click('circuitToggle')
  console.log('Checked five circuits')
  await byId('solarTime').fill('600')
  await byId('solarTime').press('ArrowRight')
  assert.equal(await byId('sunTime').innerText(), '10:01')
  await click('playSun')
  await page.waitForFunction(() => document.getElementById('sunTime').innerText !== '10:01')
  await click('playSun')
  const held = await byId('sunTime').innerText()
  await page.keyboard.press('Escape')
  assert(await byId('lightPanel').isHidden())
  await page.keyboard.press('l')
  assert.equal(await byId('sunTime').innerText(), held)
  await click('light-studio')
  await is('light-studio', 'pressed', true)
  await page.setViewportSize({ width: 390, height: 844 })
  await byId('lightBody').waitFor({ state: 'hidden' })
  await click('lightFold')
  await byId('lightView').selectOption('garden')
  await byId('lightBody').waitFor({ state: 'hidden' })
  assert.equal(await byId('viewer').getAttribute('data-mode'), 'landscape')
  await click('lightFold')
  await click('light-day')
  await click('showExposure')
  await is('showExposure', 'checked', true)
  assert(await byId('sunLegend').isVisible())
  await click('lightClose')
  assert(await byId('lightPanel').isHidden())
  assert(await byId('deckToggle').isVisible())
  assert.deepEqual(errors, [])
  console.log('PASS · offline controls, daylight, circuits, playback, studio and mobile')
} finally {
  await browser.close()
}
