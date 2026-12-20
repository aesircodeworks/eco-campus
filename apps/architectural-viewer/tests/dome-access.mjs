// One disposable browser and page. VIEWER_URL can point at an idle preview.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { chromeOptions, serveViewer, checkRequests } from './preview.mjs'

const browser = await chromium.launch({
  ...chromeOptions,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--renderer-process-limit=1'],
})
try {
  const url = await serveViewer(browser)
  const errors = []
  const page = await browser.newPage({
    reducedMotion: 'reduce',
    viewport: { width: 393, height: 852 },
  })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  checkRequests(page, url, errors)
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(Error('Disabled in tests'))
  })
  const click = (id) => page.locator('#' + id).click()
  const capture = async (name) => {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
    if (process.env.DOME_PREVIEWS)
      await page.screenshot({ path: process.env.DOME_PREVIEWS + '/' + name + '.png' })
    assert.deepEqual(errors, [])
  }
  await page.goto(url + '/dome')
  await page.waitForSelector('#scene[data-ready=true]')
  await click('access')
  await page.waitForSelector('.access-plan')
  assert.equal(await page.locator('#domeStop option').count(), 13)
  await capture('mobile')
  for (const width of [320, 393, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 852 : 940 })
    const widths = await page.evaluate(() =>
      ['#viewer', '.sp-board', '#spPanel', '#spStage'].map((s) => {
        const el = document.querySelector(s)
        return [s, el.scrollWidth - el.clientWidth]
      }),
    )
    assert.ok(
      widths.every(([, delta]) => delta < 2),
      width + ' ' + JSON.stringify(widths),
    )
  }
  await capture('seated')
  await click('clear')
  await page.getByText('All 12 chairs stored').waitFor()
  await capture('open')
  await click('orbit')
  await capture('fitout')
  await click('plan')
  await click('seated')
  await page.selectOption('#domeStop', 'E1 docking')
  await page.getByText(/reverse into E1/).waitFor()
  await capture('docking')
  await click('returning')
  await page.selectOption('#domeStop', 'Display 6')
  await page.selectOption('#domeCondition', 'closed')
  await page.getByText(/No route in either direction/).waitFor()
  await capture('blocked')
  const csv = async () =>
    decodeURIComponent(await page.getAttribute('.access-panel a[download]', 'href'))
      .split('\r\n')
      .slice(1)
  assert.equal((await csv()).length, 26)
  assert.ok((await csv()).every((r) => r.split(',')[3] === 'false'))
  await click('moveChairs')
  for (const [i, count] of [1, 3, 7, 12, 12].entries()) {
    if (i) await click('nextStep')
    assert.equal(await page.locator('.access-panel dd').nth(1).textContent(), String(count))
    if (i === 2) await capture('changeover')
  }
  await click('previousStep')
  await click('nextStep')
  await click('finishChange')
  assert.equal(await page.getAttribute('#clear', 'aria-pressed'), 'true')
  await page.selectOption('#domeStop', 'E1 docking')
  const openRows = await csv()
  await click('moveChairs')
  await click('previousStep')
  assert.equal(await page.locator('.access-step strong').textContent(), 'Step 4 of 5')
  assert.equal(await page.locator('.access-panel dd').nth(1).textContent(), '12')
  await click('finishChange')
  assert.equal(await page.getAttribute('#clear', 'aria-pressed'), 'true')
  await page.getByText('All 12 chairs stored').waitFor()
  assert.deepEqual(await csv(), openRows)
  await click('show')
  await click('play')
  await click('access')
  assert.equal(await page.inputValue('#domeCondition'), 'interrupted')
  assert.equal(await page.getAttribute('#returning', 'aria-pressed'), 'true')
  assert.ok((await csv()).every((r) => r.split(',')[3] === 'true'))
  await click('reset')
  for (const id of ['garden', 'orbit', 'seated', 'cut'])
    assert.equal(await page.getAttribute('#' + id, 'aria-pressed'), 'true')
  assert.equal(await page.locator('.access-plan').count(), 0)
  await click('show')
  await click('seat')
  await click('clear')
  assert.equal(await page.textContent('#seat'), 'Floor')
  assert.deepEqual(errors, [])
  console.log('PASS occupied plans, responsive fit, changeover, closure, interruption and reset')
} finally {
  await browser.close()
}
