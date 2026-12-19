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
    await page
      .locator(
        '#viewer[data-code="' +
          code +
          '"][data-representation="' +
          kind +
          '"][data-status="unverified"]',
      )
      .waitFor({ timeout: 10000 })
    await page.waitForURL((url) => url.href === baseURL + path, { timeout: 10000 })
    const entity = spatialIdentities[await page.getAttribute('#viewer', 'data-entity')]
    assert.equal(entity.referenceCode, code)
    assert.equal(await page.textContent('main h2'), entity.name)
    assert.equal(await page.title(), 'Eco Campus · ' + entity.name)
    assert.equal(await page.locator('#scene').count(), 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  }
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 704 })
    await page.goto(baseURL + '/e/ECO%2DLVL-000003?utm_source=mail')
    await check(level)
    await page.goto(baseURL + exact.replace('11.2', '11.20') + '&gclid=example')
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
  await page.click('#studies')
  assert.equal(await page.locator('#studyMenu a').count(), 20)
  // Check the original menu links here. The cross-browser scene tests exercise
  // their WebGL destinations separately.
  assert.equal(await page.getAttribute('#studyMenu a[href="/campus"]', 'href'), '/campus')
  assert.equal(await page.locator('#studyMenu a[aria-current=page]').count(), 0)
  await page.keyboard.press('Escape')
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
  const invalid =
    level +
    '?v=1&kind=exploded&observerAzimuthDeg=135&observerInclinationDeg=35&separationM=8&utm_medium=test'
  await page.goto(baseURL + invalid)
  await page
    .locator('main[data-status="invalid"][data-stage="register"] [role=alert]')
    .waitFor({ timeout: 10000 })
  assert.equal(page.url(), baseURL + invalid)
  await page.setViewportSize(size)
  console.log(
    'PASS Page URLs, six Ranks, mobile and desktop history, legacy menu and invalid inputs',
  )
}
