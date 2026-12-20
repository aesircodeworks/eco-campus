// One disposable browser and page. VIEWER_URL can point at an idle preview.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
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
  await page.getByText(/Turn in place at E1 · Ø 1.893 m/).waitFor()
  await capture('docking')
  const csv = async () =>
    decodeURIComponent(await page.getAttribute('.access-panel a[download]', 'href'))
      .split('\r\n')
      .slice(1)
  await page.selectOption('#domeCondition', 'closed')
  await page.getByText(/via Garden exit/).waitFor()
  assert.equal(await page.getAttribute('#returning', 'aria-pressed'), 'true')
  const exits = await csv()
  assert.equal(exits.filter((r) => r.split(',')[3] === 'true').length, 13)
  assert.ok(
    exits
      .filter((r) => r.split(',')[2] === 'returning')
      .every((r) => r.includes('Garden exit / P05') && !r.includes('P12')),
  )
  await capture('exit')
  await page.setViewportSize({ width: 393, height: 852 })
  await capture('exit-mobile')
  await page.setViewportSize({ width: 1440, height: 940 })
  await click('outward')
  await page.getByText(/garden exit is outbound only/).waitFor()
  await click('returning')
  await click('clear')
  await page.getByText(/Turn in place at E1 · Ø 2.097 m/).waitFor()
  await page.getByText(/via Garden exit/).waitFor()
  await capture('exit-open')
  await click('seated')
  await page.selectOption('#domeStop', 'Display 6')
  await page.selectOption('#domeCondition', 'bothClosed')
  await page.getByText(/No route in either direction/).waitFor()
  await capture('blocked')
  assert.equal((await csv()).length, 26)
  assert.ok((await csv()).every((r) => r.split(',')[3] === 'false'))
  await click('moveChairs')
  await click('rehearse')
  const progress = page.locator('#chairProgress')
  const inventory = async (banks, moving, stored) => {
    assert.equal(
      await page.textContent('.transfer-panel [role=status] span'),
      banks + ' in banks · ' + moving + ' moving · ' + stored + ' stored',
    )
    assert.equal(await page.locator('.transfer-panel tr[aria-current=true]').count(), 1)
    assert.equal(
      await page.locator('.transfer-plan').getAttribute('data-chair'),
      await page.textContent('.transfer-panel tr[aria-current=true] th'),
    )
  }
  const records = await csv()
  assert.equal(records.length, 12)
  assert.equal(new Set(records.map((row) => row.split(',')[2])).size, 12)
  assert.ok(
    records.every(
      (row, i) => row.startsWith(i + 1 + ',' + (12 - i) + ',') && row.endsWith(',true'),
    ),
  )
  await inventory(12, 0, 0)
  await capture('banks')
  await click('runSeats')
  await page.waitForFunction(() => Number(document.querySelector('#chairProgress').value) > 2)
  await click('runSeats')
  assert.equal(await page.textContent('#runSeats'), 'Play')
  await page.selectOption('#chairChoice', '1')
  await inventory(10, 1, 1)
  assert.equal(await progress.inputValue(), '148')
  await click('inspectRack')
  await capture('rack')
  await click('plan')
  await progress.fill('835')
  await inventory(3, 1, 8)
  await capture('sweep')
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 852 })
    assert.ok(await page.locator('#spPanel').evaluate((el) => el.scrollWidth - el.clientWidth < 2))
  }
  await capture('mobile-transfer')
  await page.setViewportSize({ width: 1440, height: 940 })
  await progress.fill('1197')
  await click('runSeats')
  await page.waitForFunction(
    () =>
      document.querySelector('#chairProgress').value === '1200' &&
      document.querySelector('#runSeats').textContent === 'Play',
  )
  await inventory(0, 0, 12)
  await capture('parked')
  await click('closeTransfers')
  assert.equal(await page.textContent('.access-step strong'), 'Step 4 of 5')
  await click('rehearse')
  assert.equal(await page.getAttribute('#restoreSeats', 'aria-pressed'), 'true')
  await progress.fill('975')
  await inventory(2, 1, 9)
  await click('rewindSeats')
  await inventory(0, 0, 12)
  await progress.fill('3')
  await click('runSeats')
  await page.waitForFunction(
    () =>
      document.querySelector('#chairProgress').value === '0' &&
      document.querySelector('#runSeats').textContent === 'Play',
  )
  await inventory(12, 0, 0)
  await click('closeTransfers')
  assert.equal(await page.locator('.transfer-plan').count(), 0)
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
  await click('avStudy')
  await page.waitForSelector('.media-drawing[data-section=plan]')
  assert.equal(await page.inputValue('#avLayout'), 'standing')
  assert.equal(await page.locator('#avPerson option').count(), 14)
  assert.equal(await page.locator('#avSample option').count(), 9)
  const exportRows = async (name) => {
    const file = 'B07-' + name + '.csv'
    const href = await page.getAttribute('[download="' + file + '"]', 'href')
    const contents = decodeURIComponent(href.slice(href.indexOf(',') + 1))
    if (process.env.DOME_PREVIEWS) await writeFile(process.env.DOME_PREVIEWS + '/' + file, contents)
    return contents.split('\r\n').slice(1)
  }
  const matrix = await exportRows('visibility')
  assert.equal(matrix.length, 378)
  assert.equal((await exportRows('equipment')).length, 162)
  assert.equal(matrix.filter((v) => v.includes('"Full shadow"')).length, 98)
  await page.selectOption('#avLayout', 'accessible')
  await capture('media')
  await click('entrySection')
  await page.waitForSelector('[data-section=entry]')
  await capture('section')
  await click('bankSection')
  await page.waitForSelector('[data-section=banks]')
  await capture('banks-section')
  await click('inside')
  assert.equal(await page.locator('.media-drawing').count(), 0)
  await capture('audience')
  await page.selectOption('#avPerson', 'H1')
  await page.selectOption('#avSample', '6')
  await page.selectOption('#avLayout', 'standing')
  await page.getByText(/Full shadow/).waitFor()
  await click('plan')
  await capture('shadow')
  await page.selectOption('#avLayout', 'banks')
  await page.selectOption('#avPerson', 'W2')
  for (const scene of ['daylight', 'cleaning', 'loss']) {
    await page.selectOption('#avScene', scene)
    await page.waitForSelector('.media-drawing[data-scene=' + scene + ']')
    await page.getByText('Projection off').waitFor()
    await capture(scene)
  }
  await click('orbit')
  await page.selectOption('#avScene', 'daylight')
  await capture('equipment')
  await click('rigPlan')
  await page.waitForSelector('[data-section=equipment]')
  await capture('rig')
  assert.equal(await page.locator('.media-drawing text').count(), 28)
  await page.selectOption('#avScene', 'presentation')
  await click('entrySection')
  for (const width of [320, 393]) {
    await page.setViewportSize({ width, height: 852 })
    await capture('media-' + width)
    const tools = await page.locator('#spTools').boundingBox()
    const label = await page
      .locator('.media-drawing')
      .getByText('Garden exit', { exact: true })
      .boundingBox()
    assert.ok(tools.y > label.y + label.height)
    assert.ok(
      await page.locator('.sp-board').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    )
  }
  await click('rigPlan')
  await capture('mobile-rig')
  await click('plan')
  await capture('mobile-plan')
  await click('closeMedia')
  assert.equal(await page.locator('.media-panel').count(), 0)
  await click('avStudy')
  await click('bankSection')
  await click('access')
  assert.equal(await page.inputValue('#domeCondition'), 'interrupted')
  await page.waitForSelector('.access-plan:not(.media-drawing)')
  await click('show')
  await click('avStudy')
  await click('reset')
  assert.equal(await page.locator('.media-panel').count(), 0)
  assert.equal(await page.getAttribute('#orbit', 'aria-pressed'), 'true')
  console.log('PASS presentation, sections, 42 observers, equipment, lighting, sound and exports')
  await click('plantingStudy')
  const drawing = async (name) =>
    page.waitForSelector('.planting-drawing[data-drawing=' + name + ']')
  await drawing('ring')
  assert.equal(await page.inputValue('#bedChoice'), '5')
  await page.getByText('92 mm · Leaf to walk').waitFor()
  assert.equal((await exportRows('Planting')).length, 8)
  assert.equal((await exportRows('Clearances')).length, 120)
  assert.equal((await exportRows('Water')).length, 24)
  await capture('garden-mobile')
  await page.getByRole('button', { name: 'Botanical Display 3', exact: true }).click()
  assert.equal(await page.inputValue('#bedChoice'), '2')
  await page.getByRole('button', { name: 'Botanical Display 6', exact: true }).press('Enter')
  assert.equal(await page.inputValue('#bedChoice'), '5')
  await click('mature')
  await page.getByText('19 mm · Leaf to walk').waitFor()
  for (let i = 7; i >= 0; i--) {
    await page.selectOption('#bedChoice', String(i))
    assert.equal(
      await page.getAttribute('.planting-panel a:not([download])', 'href'),
      '/e/ECO-SUB-0000' + (53 + i),
    )
  }
  await page.getByText(/Contact with R6/).waitFor()
  await click('maintained')
  await page.getByText('No equipment contact').waitFor()
  await page.selectOption('#bedChoice', '5')
  await page.getByText('70 mm · Leaf to walk').waitFor()
  await click('bedCut')
  await drawing('section')
  await capture('bed-mobile')
  await click('serviceCut')
  await drawing('service')
  await page.selectOption('#waterCase', 'blocked')
  await page.getByText(/Clear CO-6/).waitFor()
  await capture('service-mobile')
  await click('waterPlan')
  await drawing('water')
  await capture('water-mobile')
  for (const width of [320, 393, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 852 : 940 })
    assert.ok(
      await page.locator('.sp-board').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    )
  }
  await capture('water')
  await click('serviceCut')
  await capture('service')
  for (const [key, expected] of Object.entries({
    dry: 'Supply lost',
    offline: 'High-level bypass',
    full: 'High level',
    isolated: 'Valve closed',
    normal: 'Gravity drain',
  })) {
    await page.selectOption('#waterCase', key)
    assert.ok((await page.locator('.planting-panel [role=status]').innerText()).includes(expected))
  }
  await click('bedCut')
  await capture('bed')
  await click('plan')
  await click('current')
  await capture('garden')
  await click('inside')
  await capture('garden-inside')
  await click('orbit')
  await capture('garden-fit')
  await click('garden')
  assert.equal(await page.locator('.planting-panel').count(), 0)
  await click('plantingStudy')
  await click('access')
  await page.waitForSelector('.access-plan:not(.planting-drawing)')
  await click('garden')
  await click('plantingStudy')
  await click('show')
  await click('avStudy')
  await page.waitForSelector('.media-drawing')
  await click('reset')
  assert.equal(await page.locator('.planting-panel').count(), 0)
  assert.equal(await page.getAttribute('#garden', 'aria-pressed'), 'true')
  console.log(
    'PASS botanical display links, growth and clearance cases, bed and E07 sections, water failures and restoration',
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS occupied plans, responsive fit, 12-chair playback, storage, restoration, closure, interruption and reset',
  )
} finally {
  await browser.close()
}
