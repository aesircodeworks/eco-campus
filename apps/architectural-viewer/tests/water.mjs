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
    await snap('water-' + name)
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
  await page.goto(url + '#water')
  await page.waitForSelector('#scene[data-ready=true]')
  await mode('water')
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
  assert.equal(await content('rainCapture'), '10.87 m³')
  assert.equal(await content('rainReuse'), '0 L')
  await see('overview')
  const view = (v) => el('waterView').selectOption(v)
  await view('tank')
  await see('tank')
  const partial = await pixelSample()
  await click('rainDry')
  assert.equal(await content('rainReuse'), '906 L')
  await el('initialFill').fill('0')
  assert.match(await content('rainStatus'), /short by 906/)
  await see('empty')
  assert.notEqual(await pixelSample(), partial)
  await click('rainReset')
  await click('rainStorm')
  await click('flowSpill')
  assert.equal(await content('rainOverflow'), '31.40 m³')
  assert.equal(await content('surgeIn'), '23.00 m³')
  assert.equal(await content('rainExcess'), '0.00 m³')
  await see('detention')
  assert(
    await page.evaluate(() => {
      const edge = (selector) => document.querySelector(selector).getBoundingClientRect()
      return edge('#sidebar').bottom <= edge('#scale').top
    }),
    'The study controls cover the scale bar',
  )
  await el('vaultStart').fill('100')
  assert.equal(await content('rainExcess'), '23.00 m³')
  await el('vaultStart').fill('0')
  await el('dryCycles').fill('35')
  assert.match(await content('pumpNote'), /31[.]40 m³ transferred/)
  await see('recovery')
  await el('dryCycles').fill('0')
  await el('waterMore').locator('summary').click()
  await el('waterDetails').scrollIntoViewIfNeeded()
  assert.match(await content('waterDetails'), /Beyond gallery23\.00 m³/)
  await el('waterMore').locator('summary').click()
  await click('flowRain')
  await see('roof')
  await click('useDome')
  assert.equal(await content('rainReuse'), '906 L')
  assert(await el('rainHold').isDisabled())
  await see('dome')
  await click('flowDrip')
  await click('valve-L02')
  assert.equal(await content('rainReuse'), '452 L')
  await see('drip')
  await click('water-L01')
  await see('east')
  await click('water-L02')
  await click('valve-L02')
  await click('flowPlay')
  assert.equal(await content('flowText'), 'Pause')
  const firstFrame = await pixelSample()
  await see('flow')
  assert.notEqual(await pixelSample(), firstFrame)
  await click('flowPlay')
  await click('useDeck')
  assert.equal(await content('rainReuse'), '0 L')
  await click('rainHold')
  assert.equal(await content('rainReuse'), '906 L')
  await el('rainDepth').fill('2')
  assert.equal(await content('rainMM'), '2 mm')
  await page.keyboard.press('Escape')
  await mode('orbit')
  await page.keyboard.press('h')
  await mode('water')
  await click('studies')
  await click('lighting')
  await mode('envelope')
  await click('studies')
  await click('water')
  await mode('water')
  await click('rainReset')
  for (const width of [1920, 1600, 1421, 1280, 1151, 1024, 986, 845, 800, 761, 760, 390, 320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await fit()
  }
  await el('waterBody').waitFor({ state: 'hidden' })
  await see('phone')
  await click('waterFold')
  await see('controls')
  await view('tank')
  await el('waterBody').waitFor({ state: 'hidden' })
  await see('phone-tank')
  await click('waterClose')
  await mode('orbit')
  assert.deepEqual(errors, [])
  console.log('PASS · offline water, views, scenario, irrigation, flow, keyboard and phone')
} finally {
  await browser.close()
}
