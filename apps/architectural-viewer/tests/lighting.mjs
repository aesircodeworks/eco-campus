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
  args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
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
  page.setDefaultTimeout(60000)
  const url = pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href
  const wait = () => page.waitForTimeout(850)
  const checked = async (id, value = true) =>
    assert.equal(await el(id).getAttribute('aria-checked'), String(value))
  const ready = async () => page.waitForSelector('#loading', { state: 'hidden' })
  await page.goto(url + '#lighting')
  await ready()
  const pressed = async (id, on = true) =>
    assert.equal(await el(id).getAttribute('aria-pressed'), String(on), id)
  const done = async (id, time) => {
    await click(id)
    await page.waitForFunction((time) => document.getElementById('sunTime')?.textContent === time, time)
    await pressed(id)
  }
  const view = async (name) => {
    await el('lightView').selectOption(name)
    await wait()
  }
  const scrub = async (hour) => {
    await el('solarTime').fill(String(Math.round(hour * 60)))
    await page.waitForTimeout(140)
  }
  const pixels = async () =>
    page.evaluate(() => {
      const c = document.getElementById('scene'),
        small = document.createElement('canvas')
      small.width = 96
      small.height = 64
      const ctx = small.getContext('2d')
      ctx.drawImage(c, 0, 0, 96, 64)
      return Array.from(ctx.getImageData(0, 0, 96, 64).data).filter((_, i) => i % 4 !== 3)
    })
  function compare(a, c, name, min) {
    const diff = c.map((v, i) => Math.abs(v - a[i])).reduce((a, b) => a + b, 0) / c.length
    console.log(name, diff)
    assert(diff > min, name + ' should change rendered pixels')
  }
  assert.equal(await page.getAttribute('header', 'data-page'), 'lighting')
  await wait()
  await snap('sunrise')
  assert.deepEqual(errors, [])
  const day = await pixels()
  await click('showShadow')
  await checked('showShadow', false)
  await page.waitForTimeout(250)
  compare(day, await pixels(), 'building shadows', 1)
  await click('showShadow')
  await click('showPath')
  await snap('sun-arc')
  await el('season').selectOption('june')
  await snap('june')
  await el('season').selectOption('december')
  await snap('december')
  await el('season').selectOption('equinox')
  await click('showPath')
  await done('light-dusk', '17:51')
  await snap('dusk')
  await done('light-night', '20:00')
  await snap('evening')
  const night = await pixels()
  compare(day, night, 'sunset', 20)
  await click('lamp-off')
  await page.waitForTimeout(200)
  compare(night, await pixels(), 'electric light', 1)
  await click('lamp-auto')
  await view('entry')
  await snap('entry-lights')
  await view('atrium')
  await snap('uplights')
  await view('gallery')
  await snap('gallery')
  await view('stairs')
  await snap('step-lights')
  await view('garden')
  await snap('garden-lights')
  await view('east')
  await snap('terrace-lights')
  await view('review')
  await snap('review-lights')
  await view('garden')
  await done('light-day', '08:30')
  await snap('sun-garden')
  await click('showExposure')
  await snap('garden-exposure')
  assert(await el('showShadow').isDisabled())
  await scrub(12)
  await snap('midday')
  await view('interior')
  await snap('interior-exposure')
  await click('showExposure')
  await scrub(7)
  await snap('lobby-light')
  await view('atrium')
  await scrub(12)
  await snap('atrium-light')
  await view('exterior')
  await scrub(20)
  await click('circuitToggle')
  await snap('lighting-groups')
  await click('circuitToggle')
  await page.setViewportSize({ width: 390, height: 844 })
  await el('lightBody').waitFor({ state: 'hidden' })
  await snap('lighting-phone')
  await click('lightFold')
  await snap('lighting-menu')
  await click('light-studio')
  await click('lightClose')
  assert.notEqual(await page.getAttribute('header', 'data-page'), 'lighting')
  assert.deepEqual(errors, [])
  console.log(
    'PASS · presets, time, shadows, seasonal arcs, artificial lighting, exposure, nine views and phone',
  )
} finally {
  await browser.close()
}
