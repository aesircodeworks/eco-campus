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
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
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
  page.setDefaultTimeout(90000)
  const url = pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href
  const content = (id) => el(id).textContent()
  const see = async (name) => {
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
    await snap('energy-' + name)
  }
  const mode = async (name) => assert.equal(await el('viewer').getAttribute('data-mode'), name)
  const fit = async () => {
    const dims = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const acts = box('.actions'),
        id = box('.identity'),
        nav = box('#modes')
      return {
        start: acts.left,
        end: acts.right,
        width: innerWidth,
        id: id.right,
        nav: nav.right,
        row: nav.top < acts.bottom,
      }
    })
    assert(
      dims.end <= dims.width + 0.5 &&
        dims.id <= dims.start &&
        (!dims.row || dims.nav <= dims.start + 0.5),
      JSON.stringify(dims),
    )
  }
  await page.goto(url + '#energy')
  await page.waitForSelector('#scene[data-ready=true]')
  await mode('energy')
  await fit()
  assert(
    await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((n) => n.id)
      return new Set(ids).size === ids.length
    }),
  )
  const pixelSample = () =>
    el('scene').evaluate(async (canvas) => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const ctx = new OffscreenCanvas(320, 200).getContext('2d')
      ctx.drawImage(canvas, 0, 0, 320, 200)
      const data = ctx.getImageData(0, 0, 320, 200).data
      return data.reduce((v, c, j) => ((v * 31) ^ c) >>> 0, 0)
    })
  await see('section')
  assert(
    await page.evaluate(() => {
      const edge = (selector) => document.querySelector(selector).getBoundingClientRect()
      return edge('#sidebar').bottom <= edge('#scale').top
    }),
    'The study controls cover the scale bar',
  )
  const before = await pixelSample()
  await click('ecPlay')
  await page.waitForTimeout(420)
  assert.notEqual(await pixelSample(), before)
  await click('ecPlay')
  await click('energy-heat')
  await click('thermal-L02')
  await click('weather-heat')
  await see('heat')
  const heat = await content('ecMetrics')
  await el('ec-vents').fill('0')
  assert.notEqual(await content('ecMetrics'), heat)
  assert(await el('ecPlay').isDisabled())
  await el('ec-vents').fill('100')
  await click('energy-facade')
  await see('facade')
  const open = await pixelSample()
  await el('ec-vents').fill('0')
  await el('ec-shade').fill('0')
  assert.notEqual(await pixelSample(), open)
  await see('closed')
  await click('ecReset')
  await click('energy-pv')
  await see('solar')
  await el('ecShell').selectOption('closed')
  await see('enclosed')
  await click('ec-solar')
  assert.match(await content('ecMetrics'), /^0.0Solar/)
  await click('ec-solar')
  await click('energy-bank')
  await see('battery')
  await click('ec-battery')
  assert.match(await content('ecSoc'), /off/)
  await click('ec-battery')
  await click('weather-purge')
  await click('energy-air')
  await see('purge')
  await el('ec-bearing').fill('90')
  await el('ec-speed').fill('0')
  await click('ec-stack')
  assert(await el('ecPlay').isDisabled())
  await click('ecReset')
  await el('ecChart').locator('button').nth(11).click()
  assert.equal(await content('ecTime'), '11:00')
  await click('studies')
  await click('water')
  await mode('water')
  await page.keyboard.press('n')
  await mode('energy')
  await click('studies')
  await click('lighting')
  await mode('envelope')
  await click('studies')
  await click('energy')
  await mode('energy')
  for (const width of [1920, 1600, 1421, 1280, 1151, 1024, 986, 845, 800, 761, 760, 390, 320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await fit()
  }
  await see('phone')
  await click('ecFold')
  await see('controls')
  await click('energy-pv')
  await el('ecBody').waitFor({ state: 'hidden' })
  await see('phone-solar')
  await page.keyboard.press('Escape')
  await mode('orbit')
  assert.deepEqual(errors, [])
  console.log('PASS · energy controls, air motion, sashes, shade, thermal, PV, storage, phone')
} finally {
  await browser.close()
}
