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
  page.setDefaultTimeout(120000)
  const phase = async (value) => page.waitForSelector('#journey[data-phase="' + value + '"]')
  const level = async (id) => assert.equal(await el('floor-' + id).getAttribute('aria-pressed'), 'true')
  const pos = async () => el('position').textContent()
  const route = async (re) => assert.match(await el('routeStatus').textContent(), re)
  const url = pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href
  const ready = async () => page.waitForSelector('#loading', { state: 'hidden' })
  await page.goto(url + '#stairs')
  await ready()
  await phase('landing')
  await snap('stair')
  assert(await el('seeBelow').isDisabled())
  await click('floor-RF')
  await page.waitForTimeout(720)
  assert(await el('elevator').isHidden())
  assert(await el('roofNote').isVisible())
  await click('seeBelow')
  assert.equal(await el('seeBelow').getAttribute('aria-checked'), 'true')
  assert.match(await el('seeBelow').getAttribute('title'), /L03/)
  await snap('stair-below')
  await click('mode-orbit')
  await page.waitForTimeout(800)
  await snap('roof-below')
  await click('seeBelow')
  await snap('roof')
  await click('mode-plan')
  await page.waitForTimeout(1000)
  const before = await el('scene').evaluate((canvas) => canvas.toDataURL())
  await click('seeBelow')
  await snap('roof-openings')
  // Compare the bare WebGL images so labels and sidebar changes never count.
  const changes = await el('scene').evaluate(async (canvas, before) => {
    const { width, height } = canvas
    const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
    const image = new Image()
    image.src = before
    await image.decode()
    const pixels = (source) => {
      ctx.drawImage(source, 0, 0)
      return ctx.getImageData(0, 0, width, height).data
    }
    const off = pixels(image),
      on = pixels(canvas)
    const rect = (id) => document.getElementById(id).getBoundingClientRect()
    const center = (rect('storeys').right + rect('zoom').left) / 2
    const unit =
      parseFloat(document.getElementById('scale').style.width) /
      parseFloat(document.getElementById('distance').textContent)
    const changed = { tree: 0, stair: 0, outside: 0 }
    for (let j = 0; j < on.length; j += 4) {
      if (Math.abs(on[j + 1] - off[j + 1]) < 22) continue
      const x = (((j / 4) % width) - center) / unit
      const y = (Math.floor(j / 4 / width) - height / 2) / unit
      const r = Math.hypot(x, y),
        angle = Math.abs(Math.atan2(y, x))
      if (r < 7.9) changed.tree++
      if (r > 8.4 && r < 10.4 && angle < 0.53) changed.stair++
      // Leave a narrow margin for antialiasing and contact shadows.
      if (r > 8.5 && (angle > 0.6 || r > 11)) changed.outside++
    }
    return changed
  }, before)
  console.log('Plan pixels changed', changes)
  assert(changes.tree > 1000 && changes.stair > 100 && changes.outside < 30)
  await click('floor-L02')
  await page.waitForTimeout(900)
  await snap('plan-below')
  await click('floor-L01')
  await page.waitForTimeout(720)
  assert.match(await el('seeBelow').getAttribute('title'), /L00/)
  await click('seeBelow')
  await click('floor-L00')
  await click('stairs')
  // The half landing lasts less than one second. Dispatch the pause button
  // on the actual UI signal before a slow software-rendered screenshot can
  // return after the stair controls have already switched to the next floor.
  await page.evaluate(() => {
    const journey = document.getElementById('journey')
    const observer = new MutationObserver(() => {
      if (journey.dataset.half !== 'true') return
      observer.disconnect()
      const pause = document.getElementById('pauseStair')
      if (pause.hidden || pause.disabled) throw new Error('Pause unavailable at half landing')
      pause.click()
    })
    observer.observe(journey, { attributes: true, attributeFilter: ['data-half'] })
  })
  await click('upStair')
  await phase('climbing')
  await page.waitForTimeout(970)
  await snap('ascent')
  await page.waitForSelector('#journey[data-half=true]')
  await phase('paused')
  await route(/Half landing/)
  await snap('landing')
  assert.match(await pos(), /Z 4.2/)
  await click('pauseStair')
  await phase('landing')
  await level('L01')
  await click('downStair')
  await phase('climbing')
  await page.waitForTimeout(1500)
  await snap('descent')
  await phase('landing')
  await level('L00')
  await click('elevator')
  await phase('open')
  assert.equal(await page.locator('#stops button').count(), 4)
  assert.equal(await el('stop-RF').count(), 0)
  await snap('lobby')
  await click('rideAction')
  await phase('inside')
  await snap('car')
  // Pick the actual top button in the 3D car, projected at the desktop test size.
  await page.mouse.click(1076, 503)
  await phase('travel')
  await snap('ride')
  await page.waitForFunction(() => document.querySelector('#routeReading').textContent.match(/\+1[0-9]/))
  assert.equal(await el('stop-L02').isDisabled(), true)
  await phase('inside')
  await route(/Offices/)
  await level('L03')
  assert.match(await pos(), /X -12.2.*Z 16.7/)
  await snap('L03-elevator')
  await click('rideAction')
  await page.waitForSelector('#journey', { state: 'hidden' })
  assert.match(await pos(), /X -9.6.*Z 16.7/)
  await click('storeyToggle')
  await click('floor-RF')
  await phase('climbing')
  await phase('landing')
  await level('RF')
  assert(await el('elevator').isHidden())
  assert(await el('liftCall').isHidden())
  await snap('roof-arrival')
  await click('downStair')
  await phase('climbing')
  await phase('landing')
  await level('L03')
  await click('mode-orbit')
  await click('floor-L02')
  await click('elevator')
  await phase('travel')
  await route(/Calling car to L02/)
  await snap('call')
  await phase('open')
  await click('stop-L01')
  await phase('boarding')
  await phase('travel')
  await phase('inside')
  await level('L01')
  assert.match(await pos(), /X -12.2.*Z 6.7/)
  // Capture the actual mid-trip height and switch view in the same browser
  // turn. Waiting for the layout to settle before clicking can miss the ride.
  await click('stop-L03')
  const interrupted = await page.waitForFunction(() => {
    const panel = document.getElementById('journey')
    const height = parseFloat(document.getElementById('routeReading').textContent)
    if (panel.dataset.phase !== 'travel' || !(height > 5.1 && height < 14.9)) return false
    const plan = document.getElementById('mode-plan')
    if (!plan.getClientRects().length || plan.disabled) throw new Error('Plan is unavailable in transit')
    plan.click()
    return height
  })
  console.log('Interrupted L01 to L03 at', await interrupted.jsonValue(), 'm')
  await page.waitForSelector('#viewer[data-mode="plan"]')
  await page.waitForSelector('#floor-L01[aria-pressed="true"]')
  await level('L01')
  assert.equal(await el('journey').isVisible(), false)
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(new URL(page.url()).hash, '#plan')
  await page.goto('about:blank')
  await page.goto(url + '#stairs')
  await ready()
  await snap('stair-phone')
  await click('elevator')
  await phase('open')
  await snap('elevator-phone')
  await click('stop-L01')
  await phase('inside')
  await level('L01')
  await snap('arrival-phone')
  await click('rideAction')
  await page.waitForSelector('#journey', { state: 'hidden' })
  assert(await el('seeBelow').isHidden())
  await click('stairs')
  await click('seeBelow')
  await page.waitForTimeout(900)
  await snap('below-phone')
  await click('downStair')
  await phase('climbing')
  await click('freeWalk')
  assert(await el('stick').isVisible())
  assert.deepEqual(errors, [])
  console.log(
    'Elevator call, boarding, multi-floor rides, exits, stair ascent, landing, descent, interruption and phone passed.',
  )
} finally {
  await browser.close()
}
