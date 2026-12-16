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
    await snap('climate-' + name)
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
  await page.goto(url + '#climate')
  await page.waitForSelector('#scene[data-ready=true]', { timeout: 25000 })
  await mode('climate')
  await see('morning')
  await fit()
  const seek = async (i) => el('cwSeek').fill(String(i))
  const check = async () =>
    await Promise.all(
      ['cwInside', 'cwVault', 'cwBattery', 'cwGallery', 'cwGrid', 'cwTank', 'cwPV', 'cwClock'].map(
        content,
      ),
    )
  assert.equal(await content('cwClock'), '09:00')
  const baseline = await check()
  await seek(72)
  await see('noon')
  await click('cwMoment1')
  await see('heat')
  await click('cw-facade')
  await see('facade')
  await click('cw-building')
  await click('cwMoment2')
  await see('storm')
  assert.match(await content('cwActions'), /Vents 0%/)
  assert.equal(await content('cwIrrigation'), 'Rain hold')
  assert.equal(await content('cwRain'), '42 mm/h')
  const capture = () => el('scene').evaluate((canvas) => canvas.toDataURL().length)
  const still = await capture()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  assert.notEqual(
    await capture(),
    still,
    'Raindrops should move while viewing the same weather interval',
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await click('cwMoment3')
  await see('evening')
  await click('cw-air')
  await see('airflow')
  await click('cw-building')
  await click('cwMoment4')
  await see('night')
  assert.equal(await content('cwPV'), '0.0')
  assert.match(await content('cwActions'), /Lights 100%/)
  await click('cwMoment0')
  assert.deepEqual(await check(), baseline)
  await click('cw48')
  await seek(287)
  assert.equal(await content('cwDay'), 'Day 2')
  assert.match(await content('cwVault'), /^81\.4 /)
  await click('cw-water')
  await see('vault')
  assert.equal(await page.locator('#viewer > .rainTag:visible').count(), 3)
  await seek(98)
  await see('collection')
  await seek(287)
  const day2 = await check()
  await seek(82)
  await seek(287)
  assert.deepEqual(await check(), day2)
  await click('cwClosed')
  assert.match(await content('cwVault'), /^10\.5 /)
  await click('cw-pv')
  await click('cwMoment0')
  await see('dome')
  await click('cwOpen')
  await el('cwStorm').selectOption('100')
  await seek(287)
  assert.match(await content('cwExcess'), /uncontained/)
  await click('cw-water')
  await el('cwSummary').locator('summary').click()
  await see('comparison')
  await el('cwSummary').locator('summary').click()
  await click('cwMoment2')
  await click('cwFixed')
  assert.match(await content('cwActions'), /Vents 80%/)
  await el('cwStorm').selectOption('0')
  assert(await el('cwMoment2').isDisabled())
  assert.equal(await content('cwRain'), '0 mm/h')
  await el('cwSeason').selectOption('june')
  await click('cwReset')
  assert.deepEqual(await check(), baseline)
  await click('cwNext')
  assert.equal(await content('cwClock'), '10:00')
  await click('cwBack')
  await el('cwSpeed').selectOption('6')
  await click('cwPlay')
  await page.waitForFunction(() => document.getElementById('cwClock').textContent !== '09:00')
  await click('cwPlay')
  assert.equal(await el('cwPlay').getAttribute('aria-pressed'), 'false')
  await seek(142)
  await click('cwPlay')
  await page.waitForFunction(
    () => document.getElementById('cwPlay').getAttribute('aria-pressed') === 'false',
  )
  assert.equal(await content('cwClock'), '23:50')
  await click('cwReset')
  await page.keyboard.press('Escape')
  await mode('orbit')
  await page.keyboard.press('c')
  await mode('climate')
  await click('studies')
  await page.keyboard.press('Escape')
  await mode('climate')
  await click('studies')
  await click('lighting')
  await mode('envelope')
  await click('studies')
  await click('climate')
  await mode('climate')
  for (const width of [
    1920, 1600, 1440, 1421, 1366, 1291, 1280, 1221, 1151, 1101, 1024, 986, 961, 891, 845, 800, 761, 760,
    704, 390, 356, 320, 390,
  ]) {
    await page.setViewportSize({ width, height: 844 })
    await fit()
    if (width === 704) await see('compact')
    const boxes = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect()
      const b = box('#cwTimeline'),
        l = box('#cwLenses')
      return [b.left, b.right, l.left, l.right, box('#cw48').right, box('#cw-water').right]
    })
    assert(
      boxes[0] >= 0 &&
        boxes[1] <= width &&
        boxes[2] >= 0 &&
        boxes[3] <= width &&
        boxes[4] <= boxes[1] &&
        boxes[5] <= boxes[3],
      [width, ...boxes].join(' '),
    )
  }
  await see('phone')
  await click('cwFold')
  await see('controls')
  for (const id of ['cw-building', 'cwPlay', 'cwSpeed', 'cw48', 'cwSeek']) {
    const exposed = await el(id).evaluate((control) => {
      const r = control.getBoundingClientRect()
      return control.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    assert(exposed, id + ' must stay usable below the open panel')
  }
  await click('cwMoment2')
  assert(await el('cwFold').evaluate((button) => button === document.activeElement))
  await see('phone-storm')
  await el('cwBody').waitFor({ state: 'hidden' })
  await click('cwClose')
  await mode('orbit')
  assert.deepEqual(errors, [])
  console.log(
    'PASS · climate timeline, weather, response, playback, two storms, comparison, replay and mobile',
  )
} finally {
  await browser.close()
}
