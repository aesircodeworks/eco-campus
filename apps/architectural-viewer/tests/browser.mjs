// Uses an ephemeral Playwright profile. No pointer lock is necessary for looking around.
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const output = resolve(process.env.TEST_RESULTS || 'test-results')
await mkdir(output, { recursive: true })
const errors = []
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: [
    '--disable-gpu-compositing',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected external request ' + req.url())
  })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () =>
      Promise.reject(new Error('Pointer lock disabled in test'))
  })
  const location = pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href
  await page.goto(location)
  await page.waitForSelector('#viewer[data-mode="home"] #scene[data-ready=true]')
  const snap = async (name) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: resolve(output, name + '.png') })
    console.log('Checked', name)
  }
  const el = (id) => page.locator('#' + id)
  const click = async (id) => el(id).click()
  const paint = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
        ),
    )
  const pos = () => el('position').textContent()
  const heading = () => el('needle').getAttribute('transform')
  const scale = () => el('scale').evaluate((e) => e.offsetWidth + ' ' + e.innerText)
  const show = async (mode) => {
    await click('mode-' + mode)
    await page.waitForTimeout(825)
    await paint()
    assert.equal(await el('mode-' + mode).getAttribute('aria-pressed'), 'true')
  }
  const active = async (code) =>
    assert.equal(await el('floor-' + code).getAttribute('aria-pressed'), 'true')
  const settled = async () => page.waitForFunction(() => !document.querySelector('.previous-floor'))
  // Sample the actual camera output, so a spinning reset icon alone cannot pass.
  const reset = await el('scene').evaluate(async (scene) => {
    const thumbnail = document.createElement('canvas')
    thumbnail.width = thumbnail.height = 64
    const sample = () => {
      thumbnail.getContext('2d').drawImage(scene, 0, 0, 64, 64)
      return thumbnail.toDataURL()
    }
    const start = sample()
    scene.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await new Promise(requestAnimationFrame)
    const rotated = sample()
    // A software WebGL draw can outlast the flight. Step just the reset frames.
    const schedule = window.requestAnimationFrame
    let frame
    try {
      window.requestAnimationFrame = (callback) => {
        frame = callback
        return 1
      }
      document.getElementById('homeReset').click()
      const now = performance.now()
      frame(now + 320)
      const mid = sample()
      frame(now + 700)
      return start !== rotated && mid !== rotated && mid !== start && sample() === start
    } finally {
      window.requestAnimationFrame = schedule
    }
  })
  assert(reset, 'Reset should draw intermediate poses and restore the original view')
  await page.setViewportSize({ width: 1440, height: 900 })
  await paint()

  const origin = await page.evaluate(() => {
    window.arrivals = []
    document.addEventListener('animationstart', (event) => {
      if (event.pseudoElement !== '::view-transition-new(root)') return
      window.arrivals.push({
        mode: document.getElementById('viewer').dataset.mode,
        drawn:
          document.getElementById('loading').hidden &&
          document.getElementById('scene').dataset.ready === 'true',
      })
    })
    return performance.timeOrigin
  })
  let arrivals = 0
  async function travel(action, mode) {
    await action()
    await page.waitForSelector('#viewer[data-mode="' + mode + '"] #scene[data-ready=true]')
    assert.equal(await page.evaluate(() => performance.timeOrigin), origin, 'Navigation reloaded')
    await page.waitForFunction((n) => window.arrivals.length === n, ++arrivals)
    assert.deepEqual(await page.evaluate(() => window.arrivals.at(-1)), { mode, drawn: true })
    await page.waitForFunction(
      () =>
        !document
          .getAnimations()
          .some((a) => a.effect?.pseudoElement === '::view-transition-new(root)'),
    )
  }
  await travel(() => page.click('.home-open'), 'campus')
  await travel(() => page.goBack(), 'home')
  await travel(() => page.goForward(), 'campus')
  await travel(() => page.getByRole('link', { name: 'Eco Campus home' }).click(), 'home')
  await travel(() => page.click('.home-index a[href="#interior"]'), 'orbit')
  await snap('P03.11-L00-lobby')
  const initial = await heading()
  await page.mouse.move(710, 610)
  await page.mouse.down()
  await page.mouse.move(834, 630, { steps: 3 })
  await page.mouse.up()
  await paint()
  assert.notEqual(await heading(), initial, 'drag must rotate')
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(792, 585, { steps: 3 })
  await page.mouse.up({ button: 'right' })
  await click('plus')
  await paint()
  const orbitHeading = await heading(),
    orbitScale = await scale()
  await page.screenshot({ path: resolve(output, 'floor-before.png') })
  await click('floor-L03')
  await page.waitForSelector('.previous-floor', { state: 'attached' })
  await page.evaluate(async () => {
    for (const a of document.getAnimations()) {
      const id = a.effect.target?.id
      if (id === 'scene' || id === 'labels' || a.effect.target?.classList.contains('previous-floor')) {
        a.pause()
        await a.ready
        a.currentTime = 175
      }
    }
  })
  await paint()
  const fading = await page.locator('.previous-floor').evaluate((e) => {
    const scene = document.getElementById('scene')
    const rect = (el) => el.getBoundingClientRect().toJSON()
    return {
      opacity: parseFloat(getComputedStyle(e).opacity),
      aligned: JSON.stringify(rect(e)) === JSON.stringify(rect(scene)),
    }
  })
  assert(fading.opacity > 0 && fading.opacity < 1 && fading.aligned, JSON.stringify(fading))
  console.log('Transition in progress', fading)
  await page.screenshot({ path: resolve(output, 'floor-mid.png') })
  await active('L03')
  assert.equal(await heading(), orbitHeading)
  assert.equal(await scale(), orbitScale)
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.playState === 'paused') a.play()
  })
  await settled()
  await page.screenshot({ path: resolve(output, 'floor-after.png') })
  await click('floor-L02')
  await paint()
  await click('floor-RF')
  await click('floor-L00')
  await paint()
  await settled()
  await active('L00')
  assert.equal(await heading(), orbitHeading)
  assert.equal(await scale(), orbitScale)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await click('floor-L01')
  await paint()
  assert.equal(await page.locator('.previous-floor').count(), 0)
  await click('floor-L00')
  await paint()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await click('reset')
  await page.waitForTimeout(760)
  await paint()
  const start = await scale()
  await click('plus')
  await paint()
  assert.notEqual(await scale(), start)
  await click('minus')
  await paint()
  assert.equal(await scale(), start)
  const find = async (label) => {
    await el('spaces').selectOption({ label })
    await page.waitForTimeout(850)
    await paint()
  }
  const tag = (text) => page.locator('#labels .tag:visible').filter({ hasText: text }).first()
  await tag('Community café').click()
  assert.match(await el('inspector').innerText(), /six café tables/)
  await click('focus')
  await page.waitForTimeout(850)
  await paint()
  assert.notEqual(await scale(), start)
  await snap('P03.11-cafe-detail')
  await click('enter')
  await paint()
  assert.equal(await el('viewer').getAttribute('data-mode'), 'walk')
  assert.match(await pos(), /X 11.3|X 11.4/)
  await snap('P03.11-cafe-walk')
  await click('storeyToggle')
  await click('floor-L01')
  await paint()
  await active('L01')
  assert.match(await pos(), /X -9.6.*Z 6.7/)
  assert(await el('liftCall').isVisible())
  await click('storeyToggle')
  await find('East terrace')
  assert.match(await pos(), /X 19.4/)
  await show('orbit')
  let spaces = 0
  for (const id of ['L00', 'L01', 'L02', 'L03', 'RF']) {
    await click('floor-' + id)
    await paint()
    await active(id)
    spaces += await page.locator('#spaces option:not([disabled])').count()
    await settled()
    if (id !== 'L00') await snap('P03.11-' + id)
  }
  assert.equal(spaces, 70)
  await page.keyboard.press('[')
  await paint()
  await active('L03')
  await show('plan')
  await snap('P03.11-L03-plan')
  await click('studies')
  await click('services')
  await snap('P03.11-networks')
  await click('sys-air')
  await snap('P03.11-air')
  await click('riser')
  await page.waitForTimeout(920)
  await click('sys-all')
  await snap('P03.11-risers')
  await click('sys-plumbing')
  await click('northShaft')
  await page.waitForTimeout(910)
  await snap('P03.11-plumbing')
  await click('sys-water')
  assert.equal(await el('sys-water').getAttribute('aria-pressed'), 'true')
  await click('floormap')
  await page.waitForTimeout(815)
  await click('closeServices')
  await active('L03')
  await click('supportOnly')
  await paint()
  assert.equal(await page.locator('#spaces option:not([disabled])').count(), 4)
  await page.waitForTimeout(740)
  await snap('P03.11-support')
  await find('North restroom')
  assert.match(await el('inspector').innerText(), /2.60 × 2.98/)
  await snap('P03.11-restroom')
  await click('enter')
  await paint()
  await snap('P03.11-restroom-walk')
  await show('orbit')
  await find('Records storage')
  await snap('P03.11-storage')
  await click('enter')
  await paint()
  await snap('P03.11-storage-walk')
  await show('orbit')
  await find('Floor services')
  await snap('P03.11-services')
  await click('allSpaces')
  await show('plan')
  await find('Meeting room 1')
  await snap('P03.11-meeting-plan')
  await click('dismiss')
  await click('reset')
  await page.waitForTimeout(790)
  for (const layer of ['furniture', 'people', 'trees', 'labels']) {
    await click('layer-' + layer)
    assert.equal(await el('layer-' + layer).getAttribute('aria-checked'), 'false')
  }
  await paint()
  assert.equal(await page.locator('#labels button:visible').count(), 0)
  await snap('P03.11-partitions')
  for (const layer of ['furniture', 'people', 'trees', 'labels']) await click('layer-' + layer)
  await find('Meeting room 2')
  assert.match(await el('inspector').innerText(), /Six seats/)
  await click('enter')
  await paint()
  await snap('P03.11-meeting-walk')
  await show('exploded')
  await page.waitForFunction(
    () => document.querySelectorAll('#labels .tag.active:not([hidden])').length === 5,
  )
  await page.waitForTimeout(1200)
  await paint()
  assert(await el('layer-dome').isHidden())
  assert.equal(await page.locator('#labels button:visible').count(), 5)
  await snap('P03.11-exploded')
  await page.locator('#labels .tag:visible').filter({ hasText: 'L02' }).click()
  assert.match(await el('inspector').innerText(), /\+10.00 m/)
  assert.match(await el('inspector').innerText(), /-3, -2 m/)
  await click('enter')
  await paint()
  await active('L02')
  await click('layer-facade')
  await paint()
  assert.equal(await el('layer-facade').getAttribute('aria-checked'), 'false')
  await click('layer-facade')
  await click('floor-L00')
  await show('walk')
  await snap('P03.11-walk')
  const home = await pos()
  await page.keyboard.down('w')
  await page.waitForFunction((home) => document.getElementById('position').textContent !== home, home)
  await page.keyboard.up('w')
  await paint()
  assert.notEqual(await pos(), home)
  await page.keyboard.press('r')
  await paint()
  assert.equal(await pos(), home)
  const eye = await heading()
  await page.mouse.move(640, 415)
  await page.mouse.down()
  await page.mouse.move(690, 400, { steps: 2 })
  await page.mouse.up()
  await paint()
  assert.notEqual(await heading(), eye)
  await page.keyboard.press('Escape')
  await paint()
  assert.equal(await el('viewer').getAttribute('data-mode'), 'orbit')
  await click('iso')
  await page.waitForTimeout(820)
  await paint()
  assert.match(await heading(), /rotate\(4[45]/)
  await snap('P03.11-isometric')
  const download = page.waitForEvent('download')
  await click('capture')
  const saved = await download
  const image = await readFile(await saved.path())
  assert.equal(image.toString('ascii', 1, 4), 'PNG')
  assert.equal(image.readUInt32BE(16), 1440)
  const canvasHeight = await el('scene').evaluate((canvas) => canvas.clientHeight)
  assert.equal(image.readUInt32BE(20), canvasHeight)
  assert(image.length > 100000)
  await click('help')
  assert(await el('guide').isVisible())
  await page.keyboard.press('Escape')
  assert(!(await el('guide').isVisible()))
  await show('campus')
  await click('layer-dome')
  await paint()
  await page.getByRole('button', { name: 'Circular forum', exact: true }).click()
  assert.match(await el('inspector').innerText(), /-1.50 m/)
  await snap('P03.11-labels')
  await click('dismiss')
  await click('layer-trees')
  await paint()
  await tag('Tree building').click()
  await click('enter')
  await paint()
  await active('L00')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await page.waitForSelector('#loading', { state: 'hidden' })
  await paint()
  await snap('P03.11-mobile')
  await click('studies')
  await click('services')
  await snap('P03.11-mobile-services')
  await click('closeServices')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  await click('storeyToggle')
  await click('floor-L01')
  await paint()
  await active('L01')
  await click('storeyToggle')
  await find('Project room')
  assert(await el('inspector').isVisible())
  await click('dismiss')
  await click('layersToggle')
  await click('layer-labels')
  await paint()
  assert.equal(await page.locator('#labels button:visible').count(), 0)
  await show('walk')
  const stick = await el('stick').boundingBox()
  const old = await pos()
  await page.mouse.move(stick.x + 50, stick.y + 20)
  await page.mouse.down()
  await page.waitForFunction((old) => document.getElementById('position').textContent !== old, old)
  await page.mouse.up()
  await paint()
  assert.notEqual(await pos(), old)
  await snap('P03.11-mobile-walk')
  assert.deepEqual(errors, [])
  console.log(
    'PASS · 5 levels, 70 spaces, 5 modes, orbit, zoom, reset, selection, dimensions, focus, layers, walk controls, camera preset, offline PNG, help, mobile pad',
  )
} finally {
  await browser.close()
}
