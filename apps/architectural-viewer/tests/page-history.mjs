import assert from 'node:assert/strict'
import { spatialIdentities } from '@aesircodeworks/eco-campus/core'

// Run against a built viewer, including the standalone browser validators.
export async function checkPageHistory(page, baseURL) {
  const size = page.viewportSize()
  const level = '/e/ECO-LVL-000003'
  const exact =
    level +
    '?v=1&cutElevationM=11.2&form=cut&framing=%7B%22mode%22%3A%22fit%22%7D&kind=plan&upAzimuthDeg=0&visualStyle=whiteModel'
  const check = async (path, kind = 'axonometric') => {
    const code = path.split('?')[0].slice(3)
    const status = 'valid'
    await page
      .locator(
        '#viewer[data-code="' +
          code +
          '"][data-representation="' +
          kind +
          '"][data-status="' +
          status +
          '"]',
      )
      .waitFor({ timeout: 10000 })
    await page.waitForURL((url) => url.href === baseURL + path, { timeout: 10000 })
    const entity = spatialIdentities[await page.getAttribute('#viewer', 'data-entity')]
    assert.equal(entity.referenceCode, code)
    assert.equal(await page.textContent('main h2'), entity.name)
    assert.equal(await page.title(), 'Eco Campus · ' + entity.name)
    {
      await page.locator('#scene[data-ready=true]').waitFor({ timeout: 60000 })
      const painted = await page.locator('#scene').evaluate((canvas) => {
        const sample = document.createElement('canvas')
        sample.width = sample.height = 96
        const ctx = sample.getContext('2d')
        ctx.drawImage(canvas, 0, 0, 96, 96)
        const pixels = ctx.getImageData(0, 0, 96, 96).data
        return new Set(new Uint32Array(pixels.buffer)).size
      })
      assert.ok(painted > 4, code + ' empty render')
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  }
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 704 })
    await page.goto(baseURL + '/e/ECO%2DLVL-000003?utm_source=mail')
    await check(level)
    await page.goto(
      baseURL + exact.replaceAll('cutElevationM=11.2', 'cutElevationM=11.20') + '&gclid=example',
    )
    await check(exact, 'plan')
    await page.reload()
    await check(exact, 'plan')
    await page.goBack()
    await check(level)
    await page.goForward()
    await check(exact, 'plan')
  }
  for (const code of [
    'SIT-000001',
    'ZON-000001',
    'FAC-000007',
    'LVL-000012',
    'SPC-000090',
    'SUB-000049',
  ]) {
    const path = '/e/ECO-' + code
    await page.goto(baseURL + path)
    await check(path)
  }
  const platform = '/e/ECO-SUB-000049'
  const earlier = page.getByRole('button', { name: 'Earlier ancestors' })
  const dome = page.locator('.page-more a[href="/e/ECO-FAC-000007"]')
  await earlier.click()
  await dome.focus()
  await page.keyboard.press('Escape')
  assert.equal(await earlier.getAttribute('aria-expanded'), 'false')
  assert.ok(await earlier.evaluate((button) => document.activeElement === button))

  // A keyboard-activated link would miss WebKit blurring the toggle on mouse down.
  await earlier.click()
  await dome.hover()
  await page.mouse.down()
  try {
    assert.ok(await dome.isVisible(), 'ancestor link disappeared before mouseup')
  } finally {
    await page.mouse.up()
  }
  await check('/e/ECO-FAC-000007')
  await page.goBack()
  await check(platform)
  console.log('PASS Earlier ancestors pointer navigation, Escape and Back')

  const share =
    platform +
    '?v=1&framing=%7B%22mode%22%3A%22fit%22%7D&kind=axonometric&observerAzimuthDeg=135&observerInclinationDeg=35.264389682754654&visualStyle=whiteModel'
  await page.goto(baseURL + share)
  await check(share)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => document.querySelector('#scene')?.width <= 780)
  await check(share)
  await page.goBack()
  await check(platform)
  await page.goBack()
  await check('/e/ECO-SPC-000090')
  await page.goForward()
  await check('/e/ECO-SUB-000049')

  for (const [url, kind] of [
    [level + '?v=1', 'malformed'],
    [level + '?', 'malformed'],
    [level + '#extra', 'malformed'],
    [level + '/', 'malformed'],
    ['/e/ECO-ZON-999999', 'unknownEntity'],
    ['/e/B01', 'malformed'],
    [exact + '&%6Bind=plan', 'malformed'],
  ]) {
    await page.goto(baseURL + url)
    await page
      .locator('main[data-resolution="' + kind + '"] [role=alert]')
      .waitFor({ timeout: 10000 })
    assert.equal(await page.evaluate(() => location.href), baseURL + url)
  }
  const authored = share.replaceAll('observerAzimuthDeg=135', 'observerAzimuthDeg=45')
  await page.goto(baseURL + authored)
  await check(authored)
  const unsupported = share.replace('visualStyle=whiteModel', 'visibility=%7B%22scope%22%3A%22viewSubject%22%7D&visualStyle=whiteModel')
  await page.goto(baseURL + unsupported)
  await page.locator('main[data-status=unsupported]').waitFor()
  assert.equal(await page.locator('#scene').count(), 0)
  assert.equal(page.url(), baseURL + unsupported)
  await page.goto(baseURL + exact.replace('11.2', '11.3'))
  await page.locator('main[data-status=unverified][data-stage=geometry]').waitFor()
  assert.equal(await page.locator('#scene').count(), 0)
  const invalid =
    level +
    '?v=1&kind=exploded&observerAzimuthDeg=135&observerInclinationDeg=35&separationM=8&utm_medium=test'
  await page.goto(baseURL + invalid)
  await page
    .locator('main[data-status="invalid"][data-stage="register"] [role=alert]')
    .waitFor({ timeout: 10000 })
  assert.equal(page.url(), baseURL + invalid)
  // The original menu belongs to the legacy home and scene routes.
  await page.setViewportSize({ width: 393, height: 852 })
  await page.goto(baseURL + '/')
  await page.click('#studies')
  assert.equal(await page.locator('#studyMenu a').count(), 20)
  assert.equal(await page.getAttribute('#studyMenu a[href="/campus"]', 'href'), '/campus')
  assert.equal(await page.locator('#studyMenu a[aria-current=page]').count(), 1)
  await page.keyboard.press('Escape')
  await page.click('.home-pages')
  await check('/e/ECO-SIT-000001')
  const control = (name) => page.getByRole('button', { name, exact: true })
  const follow = async (code, selector = '.page-entry') => {
    const path = '/e/ECO-' + code
    await page.locator(selector + '[href="' + path + '"]').click()
    await check(path)
  }
  const entries = page.locator('.page-entry')
  assert.equal(await entries.count(), 8)
  assert.equal(await page.locator('.page-entry svg').count(), 0)
  await follow('ZON-000001')
  await follow('FAC-000007')
  await follow('LVL-000012')
  await page.locator('.page-pin').first().waitFor()
  await control('Model labels').click()
  assert.equal(await page.locator('.page-pin').count(), 0)
  await control('Collapse sheet').click()
  assert.ok(await page.locator('.page-band').isHidden())
  await control('Model labels').click()
  const grip = await control('Expand sheet').boundingBox()
  await page.mouse.move(grip.x + 40, grip.y + 12)
  await page.mouse.down()
  await page.mouse.move(grip.x + 40, grip.y - 44)
  await page.mouse.up()
  await page.locator('.page-band').waitFor()
  await follow('SPC-000090', '.page-pin')
  await follow('SUB-000049')
  assert.equal(await entries.count(), 0)
  assert.equal(await page.locator('.page-band, .page-grip').count(), 0)
  await follow('SPC-000090', '.page-up')
  await control('Search all Pages').click()
  const input = page.locator('.page-field input')
  const results = page.locator('.page-result')
  assert.equal(await results.count(), 8)
  await input.fill('paired home')
  assert.equal(await results.count(), 17)
  await page.locator('.page-search .page-rail').waitFor()
  await input.fill('invalid-reference')
  assert.equal(await results.count(), 0)
  await control('Clear search').click()
  assert.equal(await results.count(), 8)
  await input.fill('eco lvl 000001')
  await follow('LVL-000001', '.page-result')
  const ground = '/e/ECO-LVL-000001'
  const list = page.locator('.page-band .page-port')
  assert.equal(await entries.count(), 18)
  const rail = page.locator('.page-band .page-rail')
  await rail.waitFor()
  const track = await rail.boundingBox()
  await rail.click({ position: { x: 12, y: track.height - 3 } })
  const scroll = () => list.evaluate((node) => node.scrollTop)
  const offset = await scroll()
  assert.ok(offset > 0)
  await control('Search all Pages').click()
  await page.keyboard.press('Escape')
  assert.equal(await scroll(), offset)
  await page.setViewportSize({ width: 1280, height: 760 })
  await control('Next Spaces').click()
  assert.equal(await entries.count(), 5)
  assert.ok((await page.locator('.page-count').innerText()).includes('6–10 of 18'))
  await control('Show all Spaces').click()
  assert.equal(await entries.count(), 18)
  await control('Collapse Spaces').click()
  await entries.first().press('End')
  assert.equal(await entries.count(), 3)
  assert.ok(await entries.last().evaluate((node) => document.activeElement === node))
  await follow('SPC-000018')
  await page.goBack()
  await check(ground)
  assert.equal(await entries.count(), 3)
  assert.equal(await entries.last().getAttribute('data-recent'), 'true')
  await control('Previous Spaces').click()
  await entries.first().press('Home')
  assert.ok((await page.locator('.page-count').innerText()).includes('1–5 of 18'))
  for (const width of [320, 393, 665, 840, 1024, 1440]) {
    await page.setViewportSize({ width, height: 704 })
    const count = width < 665 ? 18 : width < 840 ? 3 : width < 1024 ? 4 : 5
    await page.waitForFunction((n) => document.querySelectorAll('.page-entry').length === n, count)
    assert.ok(await page.evaluate(() => {
      const canvas = document.querySelector('#scene').getBoundingClientRect()
      const panel = document.querySelector('.page-panel').getBoundingClientRect()
      const port = document.querySelector('.page-band .page-port')
      return canvas.height > 0 && (canvas.bottom <= panel.top || panel.bottom <= canvas.top)
        && port.scrollWidth <= port.clientWidth && document.documentElement.scrollWidth <= innerWidth
    }), 'Page layout at ' + width)
  }
  await control('Search all Pages').click()
  await input.fill('community cafe')
  await follow('SPC-000003', '.page-result')
  console.log('PASS Page sheet, strip, Back, model labels and search')

  await page.setViewportSize(size)
  console.log(
    'PASS Page URLs, six Ranks, mobile and desktop history, legacy menu and invalid inputs',
  )
}
