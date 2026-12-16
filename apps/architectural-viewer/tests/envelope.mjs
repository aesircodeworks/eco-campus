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
  const url = pathToFileURL(resolve(process.argv[2] || 'dist/index.html')).href
  const wait = () => page.waitForTimeout(850)
  const status = async (state) =>
    page.waitForFunction((state) => document.getElementById('doorStatus').textContent === state, state)
  const checked = async (id, value = true) =>
    assert.equal(await el(id).getAttribute('aria-checked'), String(value))
  const ready = async () => page.waitForSelector('#loading', { state: 'hidden' })
  await page.goto(url + '#envelope')
  await ready()
  await snap('exterior')
  await click('entryPin')
  await wait()
  await snap('south')
  await page.mouse.click(816, 550)
  await status('Open')
  await snap('south-open')
  await click('walkDoor')
  await wait()
  await snap('approach')
  // Walking advances by at most 70 ms per frame. On software WebGL, crossing
  // the threshold can take longer than the usual two-minute action timeout.
  await page.keyboard.down('w')
  try {
    await page.waitForFunction(
      () => {
        const y = Number(document.querySelector('#position').innerText.match(/Y (-?[\d.]+)/)?.[1])
        return y > -19.5
      },
      null,
      { timeout: process.env.GITHUB_ACTIONS ? 300_000 : 120_000 },
    )
  } finally {
    await page.keyboard.up('w')
  }
  await snap('entered')
  await click('studies')
  await click('envelope')
  await wait()
  await click('entry-E08')
  await wait()
  await snap('north')
  await click('operateDoor')
  await status('Open')
  await click('operateDoor')
  await status('Closed')
  for (const id of ['D11', 'D12', 'D13', 'D21', 'D22', 'D23']) {
    await el('terraces').selectOption(id)
    await wait()
    assert.match(await el('doorCode').innerText(), new RegExp(id))
    await click('operateDoor')
    await status('Open')
    await snap(id)
  }
  await click('closeDoor')
  await wait()
  await click('skinCut')
  await click('skin-tree')
  await checked('skin-tree', false)
  await snap('cutaway')
  for (const k of ['shades', 'glass', 'frames']) {
    await click('skin-' + k)
    await checked('skin-' + k, false)
  }
  await snap('stripped')
  await click('returnInside')
  await wait()
  assert.equal(await el('mode-orbit').getAttribute('aria-pressed'), 'true')
  await click('supportOnly')
  await el('spaces').selectOption({ label: 'North restroom' })
  await wait()
  await click('roomSwitch')
  await page.waitForTimeout(1550)
  assert.match(await el('roomSwitch').innerText(), /Open room door/)
  await click('enter')
  await page.waitForSelector('#roomAction')
  assert.match(await el('roomAction').innerText(), /Open door/)
  await page.keyboard.press('e')
  await page.waitForFunction(() =>
    document.getElementById('roomAction').textContent.includes('Close door'),
  )
  await click('roomAction')
  await snap('room-control')
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(new URL(page.url()).hash, '#walk')
  await page.goto('about:blank')
  await page.goto(url + '#envelope')
  await ready()
  await snap('exterior-phone')
  await click('envelopeToggle')
  await snap('menu-phone')
  await click('entry-E01')
  await wait()
  await click('operateDoor')
  await status('Open')
  await snap('door-phone')
  await click('walkDoor')
  assert(await el('stick').isVisible())
  assert.deepEqual(errors, [])
  console.log('PASS · Envelope, 8 doors, walk-in, cutaway, filters, desktop and phone')
} finally {
  await browser.close()
}
