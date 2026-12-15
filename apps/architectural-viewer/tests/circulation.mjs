import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
const out = resolve('test-results')
import { mkdirSync } from 'node:fs'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing'] })
try {
  const page = await b.newPage({ viewport: { width: 1370, height: 868 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('disabled'))
  })
  await page.goto(pathToFileURL(resolve('dist/EC-P03.11-Circulation.html')).href)
  const snap = async (name) => {
    await page.evaluate(async () => {
      await document.querySelector('#plan').decode()
      await document.fonts.ready
    })
    await page.screenshot({ path: out + '/' + name + '.png', fullPage: true })
  }
  assert.match(await page.innerText('#counts'), /70 \/ 70/)
  await snap('P03.11-circulation')
  await page.click('#focus')
  await snap('P03.11-detail')
  await page.click('#focus')
  await page.getByText('1.20 m').click()
  assert.match(await page.innerText('#counts'), /70 \/ 70/)
  assert.match(await page.innerText('#status'), /m on L03/)
  await page.getByText('0.90 m').click()
  assert.match(await page.innerText('#counts'), /70 \/ 70/)
  await page.getByText('1.20 m').click()
  for (const id of ['L00', 'L01', 'L02', 'L03']) {
    await page.selectOption('#floor', id)
    const rooms = page.locator('#support button')
    assert.equal(await rooms.count(), 4)
    for (let k = 0; k < 4; k++) {
      const room = rooms.nth(k)
      await room.click()
      assert.equal(await page.innerText('#target'), await room.innerText())
      assert.match(await page.innerText('#status'), /m on L/)
    }
  }
  await page.selectOption('#way', '3')
  await page.selectOption('#floor', 'RF')
  assert.deepEqual(await page.locator('#stops button').allTextContents(), ['L00', 'L03', 'RF'])
  assert.match(await page.innerText('#key'), /East stair/)
  await page.locator('#stops button').nth(1).click()
  assert.match(await page.innerText('#key'), /West lift.*East stair up/)
  await snap('P03.11-roof-transfer')
  await page.locator('#stops button').first().click()
  assert.match(await page.innerText('#key'), /North entrance.*West lift/)
  await page.getByText('Study notes').click()
  await page.getByText('Close').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByText('0.50 m').click()
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
  await snap('P03.11-route-mobile')
  assert.deepEqual(errors, [])
  console.log(
    'Offline interactions, level changes, support locations, counts and phone viewport checked',
  )
} finally {
  await b.close()
}
