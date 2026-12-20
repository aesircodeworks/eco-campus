import { checkViewControls } from './view-controls.mjs'
// Run from the repository root after npm run build. The test starts a temporary HTTP server.
import { checkRequests, serveViewer } from './preview.mjs'
import assert from 'node:assert/strict'
import { checkPageHistory } from './page-history.mjs'
import {
  facilityIdentities,
  requireFacilityIdentity,
  levelsForFacility,
  spacesForLevel,
  subspacesForSpace,
  siteIdentity,
  zoneIdentities,
} from '@aesircodeworks/eco-campus'
import { mkdir } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright-core'

const engines = { chromium, firefox, webkit }
const engine = process.argv[2]
if (!Object.hasOwn(engines, engine)) throw Error('Choose chromium, firefox or webkit')

// On Linux, give Firefox and WebKit a virtual display and Mesa for software WebGL.
const browser = await engines[engine].launch({
  headless: process.platform !== 'linux' || engine === 'chromium',
  ...(engine === 'chromium' && {
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  }),
  ...(engine === 'firefox' && { firefoxUserPrefs: { 'webgl.force-enabled': true } }),
})
try {
  const baseURL = await serveViewer(browser)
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
  checkRequests(page, baseURL, errors)

  async function open(mode) {
    const path = mode === 'home' ? '/' : '/' + mode
    await page.goto(baseURL + path)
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
    assert.ok(painted, path + ' did not render a WebGL 2 scene')
    assert.deepEqual(errors, [])
    console.log(engine, path, 'rendered')
  }

  try {
    await checkPageHistory(page, baseURL)
    assert.deepEqual(errors, [])
    await checkViewControls(page, baseURL, engine)
    assert.deepEqual(errors, [])
    await open('home')
    assert.equal(await page.locator('.home-index a').count(), 5)
    assert.equal(await page.locator('#climatePanel').count(), 0)
    await page.click('.home-open')
    await page.waitForSelector('#viewer[data-mode="campus"] #scene[data-ready=true]')
    await page.getByRole('link', { name: 'Eco Campus home' }).click()
    await page.waitForSelector('#viewer[data-mode="home"] #scene[data-ready=true]')
    await page.click('#homeDome')
    assert.equal(await page.getAttribute('#homeDome', 'aria-pressed'), 'true')
    await page.click('#studies')
    await page.click('#studyMenu a[href="/climate"]')
    await page.waitForSelector('#viewer[data-mode="climate"] #scene[data-ready=true]')
    assert.equal(await page.textContent('#cwClock'), '09:00')
    await page.fill('#cwSeek', '72')
    assert.equal(await page.textContent('#cwClock'), '12:00')

    await open('expansion')
    assert.equal(await page.getAttribute('#mp-all', 'data-site'), siteIdentity.identifier)
    assert.ok((await page.textContent('#mp-all')).includes(siteIdentity.referenceCode))
    assert.equal(await page.locator('[data-zone]').count(), 8)
    for (const z of Object.values(zoneIdentities)) {
      const row = page.locator('[data-zone="' + z.identifier + '"]')
      assert.ok((await row.textContent()).includes(z.name))
      assert.equal(await row.locator('small').textContent(), z.referenceCode)
    }
    await page.click('#mp-plan')
    assert.equal(await page.getAttribute('#mp-plan', 'aria-pressed'), 'true')

    await open('terrain')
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
    await page.setViewportSize({ width: 1280, height: 800 })
    await open('safety')
    const act = async (key) => page.locator('[data-do="' + key + '"]').click()
    const panel = () => page.textContent('#spPanel')
    assert.match(await page.textContent('#spFlags'), /6 resolved/)
    assert.match(await panel(), /West tower/)
    await page.selectOption('#spClosure', 'west')
    assert.equal(await page.locator('[data-do="east"]').getAttribute('aria-pressed'), 'true')
    await page.selectOption('#spClosure', 'both')
    assert.match(await panel(), /No modelled descent/)
    assert.equal(await page.locator('#spHud polyline').count(), 0)
    await page.selectOption('#spClosure', 'east')
    assert.match(await panel(), /West tower/)
    await page.selectOption('#spClosure', 'none')
    await act('run-3')
    await act('overview')
    await act('assist')
    assert.match(await panel(), /Assistance plan/)
    await act('bay-east')
    await act('bay')
    assert.match(await panel(), /East call point/)
    await act('bay-west')
    await act('level-4')
    assert.match(await panel(), /Stairs only above L03/)
    await act('west')
    assert.equal(await page.locator('[data-do^="run-"]').count(), 4)
    await act('east')
    await act('level-4')
    assert.equal(await page.locator('[data-do^="part-"]').count(), 5)
    assert.match(await panel(), /Stairs only above L03/)
    const south = await page.textContent('.sp-metrics')
    await act('E08')
    assert.notEqual(await page.textContent('.sp-metrics'), south)
    await act('part-4')
    assert.match(await page.textContent('#spCode'), /L00/)
    await act('access')
    assert.match(await panel(), /No step-free roof route/)
    assert.equal(await page.locator('[data-do="lift"]').count(), 0)
    await act('level-3')
    await act('lift')
    assert.match(await panel(), /1.24 m/)
    assert.match(await panel(), /straight boarding fits/)
    await act('flags')
    await act('issue-3')
    assert.match(await panel(), /2 of 2 sides fit/)
    await act('flags')
    await act('issue-1')
    assert.match(await panel(), /0.48 m link/)
    await act('flags')
    await act('issue-3')
    await act('plan')
    assert.ok((await page.locator('#spHud polygon').count()) > 20)
    await act('layer')
    assert.ok(await page.isHidden('#spHud'))
    await act('layer')
    await act('orbit')
    await act('stairs')
    assert.match(await panel(), /252 \/ 252/)
    await page.setViewportSize({ width: 390, height: 844 })
    await act('evacuation')
    await act('level-0')
    await page.selectOption('#spZone', { label: 'Reading room' })
    await act('E01')
    await act('plus')
    await act('reset')
    assert.equal(await page.locator('#spFloors button').count(), 5)
    assert.ok(
      await page.evaluate(() =>
        ['#viewer', '.sp-board', '#spPanel', '#spStage'].every((id) => {
          const el = document.querySelector(id)
          return el.scrollWidth <= el.clientWidth + 1
        }),
      ),
    )
    assert.deepEqual(errors, [])
    console.log(engine, 'safety routes, access flags, lift, stair and mobile controls passed')

    await page.setViewportSize({ width: 1280, height: 800 })
    await open('electrical')
    assert.match(await page.textContent('#spCode'), /L02.*16:00/)
    await page.selectOption('#elCircuit', 'L02-COOLING')
    await act('trip')
    assert.match(await panel(), /L02-COOLING isolated/)
    await act('restore')
    await act('supply')
    await page.fill('#elTime', '72')
    assert.match(await page.textContent('#spCode'), /12:00/)
    assert.match(await panel(), /Review capacity/)
    await act('emergency')
    await act('outage')
    await act('plan')
    await act('floor-4')
    assert.equal(await page.inputValue('#elCircuit'), 'RF-WEST')
    await act('trip')
    assert.match(await panel(), /32 W of emergency demand unavailable/)
    await act('restore')
    await page.fill('#elElapsed', '42')
    assert.equal(await page.textContent('#elState'), 'Depleted')
    await act('normal')
    await page.selectOption('#elCircuit', 'RF-CALLS')
    await page.selectOption('#elItem', { index: 1 })
    assert.match(await page.textContent('#spHud'), /East bay/)
    await act('layer')
    assert.ok(await page.isHidden('#spHud'))
    await act('layer')
    await page.setViewportSize({ width: 390, height: 844 })
    await act('floor-0')
    await page.selectOption('#elCircuit', 'L00-EXITS')
    await act('depleted')
    assert.match(await panel(), /336 W of emergency demand unavailable/)
    await act('3d')
    await act('plus')
    await act('reset')
    assert.ok(
      await page.evaluate(() =>
        ['#viewer', '.sp-board', '#spPanel', '#spStage'].every((id) => {
          const el = document.querySelector(id)
          return el.scrollWidth <= el.clientWidth + 1
        }),
      ),
    )
    assert.deepEqual(errors, [])
    console.log(
      engine,
      'electrical supply, isolation, reserve, terminals and mobile controls passed',
    )
    await page.setViewportSize({ width: 1024, height: 720 })
    await open('stormwater')
    assert.match(await page.textContent('#swSummary'), /91\.6 mm/)
    assert.match(await page.textContent('#swNotes'), /2\.60° S · 60\.55° W/)
    await act('closed')
    assert.match(await page.textContent('#swDetails'), /513\.1 m²/)
    await page.selectOption('#swEvent', 'august')
    assert.equal(await page.isDisabled('[data-do="peak"]'), true)
    await page.fill('#swTime', '10')
    assert.equal(await page.textContent('#swClock'), 'Day 1 · 01:50')
    await act('play')
    await page.waitForFunction(() => Number(document.querySelector('#swTime').value) > 10)
    await act('play')
    await act('baseline')
    assert.match(await page.textContent('#swSummary'), /67\.62 m³/)
    assert.match(await page.textContent('#swDetails'), /8\.4 \/ 8\.4 m³/)
    await act('spill')
    assert.equal(await page.inputValue('#swTime'), '238')
    await act('end')
    await act('route')
    await page.check('#swTransfer')
    assert.match(await page.textContent('#swSummary'), /Spill over 48 h0\.00 m³/)
    await page.fill('#swRemote', '50')
    assert.match(await page.textContent('#swSummary'), /7\.62 m³/)
    await page.selectOption('#swFault', 'outage')
    assert.match(await page.textContent('#swSummary'), /69\.44 m³/)
    await act('plan')
    await act('layer')
    assert.ok(await page.isHidden('#spHud'))
    await act('layer')
    await page.setViewportSize({ width: 390, height: 844 })
    await act('reset')
    await act('baseline')
    assert.ok(
      await page.evaluate(() =>
        ['#viewer', '.sp-board', '#spPanel', '#spStage', '#swVisual'].every((id) => {
          const el = document.querySelector(id)
          return el.scrollWidth <= el.clientWidth + 1
        }),
      ),
    )
    await page.setViewportSize({ width: 1024, height: 720 })
    await page.getByRole('link', { name: 'Eco Campus home' }).click()
    await page.waitForSelector('#viewer[data-mode="home"] #scene[data-ready=true]')
    await page.click('#studies')
    await page.click('#studyMenu a[href="/stormwater"]')
    await page.waitForSelector('#viewer[data-mode="stormwater"] #scene[data-ready=true]')
    assert.equal(await page.inputValue('#swEvent'), 'april')
    await page.goBack()
    await page.waitForSelector('#viewer[data-mode="home"] #scene[data-ready=true]')
    assert.deepEqual(errors, [])
    console.log(engine, 'stormwater, pump loss, transfer, playback, mobile and navigation passed')
    const choose = (key) => page.locator('[data-cmd="' + key + '"]').click()
    const detail = () => page.textContent('#spPanel')
    await open('coordination')
    await page.locator('#spHud [data-cmd="study=east"][role="button"]').press('Enter')
    assert.equal(await page.inputValue('#study'), 'east')
    await choose('tab:routes')
    assert.match(await detail(), /Frame contacts0Service pairs0/)
    await choose('variant=baseline')
    assert.match(await detail(), /Frame contacts14Service pairs55/)
    await page.selectOption('#focus', '2')
    await choose('scope=detail')
    assert.equal(await page.inputValue('#focus'), '2')
    await choose('variant=refined')
    assert.equal(await page.inputValue('#focus'), '2')
    await choose('tab:use')
    await choose('plan')
    await choose('tab:year')
    assert.match(await detail(), /132\.8 MWh/)
    assert.match(await page.getAttribute('[data-cmd="month=0"]', 'aria-label'), /^January/)
    await choose('tab:review')
    assert.match(await page.textContent('#coRef'), /P03\.18/)
    const [review] = await Promise.all([page.waitForEvent('download'), choose('csv')])
    assert.equal(review.suggestedFilename(), 'EC-P03.18-Review.csv')
    await open('handoff')
    assert.match(await detail(), /189\.34 m/)
    await choose('save')
    await choose('gate=closed')
    assert.match(await detail(), /Blocked/)
    await choose('restore')
    assert.match(await detail(), /189\.34 m/)
    await choose('tab:places')
    const choices = await page
      .locator('#building option')
      .evaluateAll((options) => options.map((option) => [option.value, option.textContent]))
    assert.equal(choices.length, 41)
    assert.deepEqual(
      new Map(choices),
      new Map(
        Object.values(facilityIdentities).map((f) => [
          f.identifier,
          f.referenceCode + ' · ' + f.name,
        ]),
      ),
    )
    assert.match(
      await page.locator('#building option:checked').textContent(),
      /ECO-FAC-000002 · Focus Pavilion/,
    )
    await page.selectOption('#building', requireFacilityIdentity('B06').identifier)
    for (const level of levelsForFacility('B06')) {
      const label = page.locator('[data-level-identifier="' + level.identifier + '"]')
      assert.ok((await label.textContent()).includes(level.referenceCode))
      await label.locator('summary').click()
      for (const space of spacesForLevel(level.identifier)) {
        const row = label.locator('[data-space-identifier="' + space.identifier + '"]')
        assert.ok((await row.innerText()).includes(space.referenceCode))
        for (const part of subspacesForSpace(space.identifier)) {
          assert.ok(
            (
              await row.locator('[data-subspace-identifier="' + part.identifier + '"]').innerText()
            ).includes(part.referenceCode),
          )
        }
      }
    }
    await choose('weather=wet')
    for (const id of ['B06', 'B05']) {
      await page.selectOption('#building', requireFacilityIdentity(id).identifier)
      assert.match(await detail(), /Closed during rain/)
      assert.match(await detail(), /AccessClosed/)
      await page.locator('#spHud text').filter({ hasText: 'Entry closed' }).first().waitFor()
    }
    await choose('tab:handoff')
    for (const id of ['B05', 'B06']) {
      await page.selectOption('#to', id)
      assert.match(await detail(), /Blocked/)
    }
    await page.selectOption('#to', 'E01')
    assert.match(await detail(), /189\.34 m/)
    await choose('tab:journey')
    await page.selectOption('#itinerary', 'stage')
    assert.match(await detail(), /Blocked/)
    await choose('weather=dry')
    assert.match(await detail(), /forum-ramp/)
    await choose('direction=back')
    await choose('next')
    await choose('tab:handoff')
    assert.match(await page.textContent('.co-nav strong'), /^0 m /)
    await page.selectOption('#to', 'B06')
    assert.match(await detail(), /134\.79 m/)
    await choose('tab:resources')
    assert.match(await detail(), /80\.3 MWh/)
    await page.setViewportSize({ width: 390, height: 844 })
    const layer = page.locator('#spCamera [data-cmd="layer"]')
    for (const on of ['false', 'true']) {
      await layer.click()
      assert.equal(await layer.getAttribute('aria-pressed'), on)
      assert.ok(await layer.locator('svg').isVisible())
    }
    await choose('system=water')
    await choose('tab:places')
    assert.ok(
      await page.evaluate(() =>
        ['#viewer', '.sp-board', '#spPanel', '#spStage'].every((id) => {
          const el = document.querySelector(id)
          return el.scrollWidth <= el.clientWidth + 1
        }),
      ),
    )
    await page.selectOption('#building', requireFacilityIdentity('B07').identifier)
    assert.match(await detail(), /Permanent perimeter garden/)
    await page.locator('#spPanel a[href="/dome"]').click()
    await page.locator('#viewer[data-mode="dome"] #scene[data-ready=true]').waitFor()
    const active = async (name) =>
      assert.equal(
        await page.getAttribute('[data-cmd="' + name + '"]', 'aria-pressed'),
        'true',
        name,
      )
    await active('garden')
    await choose('roof')
    await active('roof')
    await choose('plan')
    assert.equal(await page.isVisible('#shellControls'), false)
    await choose('orbit')
    await active('roof')
    await choose('show')
    await active('inside')
    await active('entry')
    assert.equal(await page.textContent('#play'), 'Play')
    await choose('play')
    assert.equal(await page.textContent('#play'), 'Pause')
    await choose('play')
    await choose('seat')
    await choose('clear')
    assert.equal(await page.textContent('#seat'), 'Floor')
    await choose('path')
    await active('path')
    await page.locator('#scene').press('ArrowLeft')
    await choose('reset')
    for (const id of ['garden', 'orbit', 'cut', 'seated']) await active(id)
    await page.setViewportSize({ width: 1024, height: 720 })
    await open('dome')
    await choose('show')
    await choose('seat')
    await choose('garden')
    await choose('entry')
    await choose('orbit')
    await choose('cut')
    assert.deepEqual(errors, [])
    console.log(
      engine,
      'coordination, annual replay, destination, rain closure, snapshot and mobile passed',
    )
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
