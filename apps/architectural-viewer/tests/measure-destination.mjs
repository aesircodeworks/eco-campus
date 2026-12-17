// Run after the viewer build. Measures drawing and teardown with a temporary browser profile.
import { checkRequests, serveViewer } from './preview.mjs'
import { chromium } from 'playwright-core'
import { cpus, platform, arch, release } from 'node:os'
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const baseURL = await serveViewer(browser)
  const page = await browser.newPage({
    viewport: { width: 1024, height: 720 },
    reducedMotion: 'reduce',
  })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('Disabled for tests'))
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  checkRequests(page, baseURL, errors)
  await page.goto(baseURL + '/handoff')
  await page.waitForSelector('#scene[data-ready=true]', { timeout: 90000 })
  const result = await page.evaluate(async () => {
    const canvas = document.querySelector('#scene')
    const gl = canvas.getContext('webgl2')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = info
      ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER)
    const time = () => performance.now()
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
    const flush = async () => {
      await frame()
      await frame()
      gl.finish()
    }
    const heap = () => performance.memory?.usedJSHeapSize ?? null
    await flush()
    const readyMs = time(),
      heapAtReady = heap(),
      moveMs = []
    for (let i = 0; i < 8; i++) {
      const start = time()
      canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
      await flush()
      moveMs.push(time() - start)
    }
    async function click(cmd) {
      const start = time()
      document.querySelector('[data-cmd="' + cmd + '"]').click()
      await flush()
      return time() - start
    }
    const switchMs = [
      await click('tab:places'),
      await click('tab:journey'),
      await click('tab:handoff'),
    ]
    const sizeBytes = performance
      .getEntriesByType('resource')
      .reduce(
        (total, resource) => total + resource.encodedBodySize,
        performance.getEntriesByType('navigation')[0].encodedBodySize,
      )
    const beforeExit = heap()
    const start = time()
    document.querySelector('a.identity').click()
    while (!document.querySelector('#viewer[data-mode="home"] #scene[data-ready=true]')) {
      if (time() - start > 60000) throw Error('Home failed to load')
      await frame()
    }
    await frame()
    return {
      renderer,
      sizeBytes,
      readyMs,
      moveMs,
      switchMs,
      backHomeMs: time() - start,
      oldContextLost: gl.isContextLost(),
      heapAtReady,
      beforeExit,
      heapAtHome: heap(),
    }
  })
  if (errors.length) throw Error(errors.join(', '))
  console.log(
    JSON.stringify(
      {
        system: [platform(), release(), arch(), cpus()[0].model],
        browser: browser.version(),
        ...result,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
