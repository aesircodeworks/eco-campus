// Run from the repository root after npm run build. No server or system browser required.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright-core'

const engines = { chromium, firefox, webkit }
const engine = process.argv[2]
if (!Object.hasOwn(engines, engine)) throw Error('Choose chromium, firefox or webkit')

// On Linux, give Firefox and WebKit a virtual display and Mesa for software WebGL.
const browser = await engines[engine].launch({
  headless: process.platform !== 'linux' || engine === 'chromium',
  ...(engine === 'chromium' && {
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  }),
  ...(engine === 'firefox' && { firefoxUserPrefs: { 'webgl.force-enabled': true } }),
})
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 720 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(60000)
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('Disabled in browser tests'))
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) errors.push('Unexpected network request ' + request.url())
  })

  async function open(file, mode) {
    await page.goto(new URL('../dist/' + file, import.meta.url).href)
    await page.waitForSelector('#viewer[data-mode="' + mode + '"] #scene[data-ready=true]')
    await page.waitForSelector('#loading', { state: 'hidden' })
    // Check the WebGL canvas itself. A working toolbar can sit over a blank frame.
    const painted = await page.locator('#scene').evaluate(async (canvas) => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const gl = canvas.getContext('webgl2')
      if (!gl || gl.isContextLost()) return false
      const preview = document.createElement('canvas')
      preview.width = preview.height = 64
      const ctx = preview.getContext('2d')
      ctx.drawImage(canvas, 0, 0, 64, 64)
      const pixels = ctx.getImageData(0, 0, 64, 64)
      return new Set(new Uint32Array(pixels.data.buffer)).size > 16
    })
    assert.ok(painted, file + ' did not render a WebGL 2 scene')
    assert.deepEqual(errors, [])
    console.log(engine, file, 'rendered')
  }

  try {
    await open('index.html', 'climate')
    assert.equal(await page.textContent('#cwClock'), '09:00')
    await page.fill('#cwSeek', '72')
    assert.equal(await page.textContent('#cwClock'), '12:00')

    await open('MP-X01.html', 'expansion')
    assert.equal(await page.locator('[data-zone]').count(), 8)
    await page.click('#mp-plan')
    assert.equal(await page.getAttribute('#mp-plan', 'aria-pressed'), 'true')

    await open('MP-X02.html', 'terrain')
    await page.click('#tx-open')
    await page.click('#tx-low')
    assert.match(await page.textContent('#tx-waterline'), /-1\.38/)
    await page.click('#tx-close')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.click('#mp-walk')
    await page.fill('#mp-seek', '50')
    assert.match(await page.textContent('#tx-elevation'), /^T1\s+\/\s+Z 0\.80 m/)
    await page.click('#tx-exit')
    assert.equal(await page.getAttribute('#mp-walk', 'aria-pressed'), 'false')
    assert.deepEqual(errors, [])
    console.log(engine, 'climate, plan, wetland and mobile walk passed')
  } catch (error) {
    console.error(engine, page.url(), errors)
    await mkdir('test-results', { recursive: true })
    await page
      .screenshot({ path: 'test-results/' + engine + '.png', timeout: 10000 })
      .catch(console.warn)
    throw error
  }
} finally {
  await browser.close()
}
