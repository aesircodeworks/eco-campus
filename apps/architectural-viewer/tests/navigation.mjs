// Run after npm run build. A local preview can be used where file URLs are disabled.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const output = resolve(process.env.TEST_RESULTS || 'test-results/navigation')
await mkdir(output, { recursive: true })
const url = process.env.VIEWER_URL || new URL('../dist/index.html', import.meta.url).href
const browser = await chromium.launch({
  channel: process.env.CHROMIUM_PATH ? undefined : process.env.BROWSER_CHANNEL || 'chrome',
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
})
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text())
  }
})
page.setDefaultTimeout(30000)
const tap = (selector) => page.locator(selector).tap()
async function snap(name) {
  await page.screenshot({ path: resolve(output, name + '.png') })
  console.log(name, page.url(), await page.title())
}
const destinations = [
  'home',
  'campus',
  'interior',
  'expansion',
  'terrain',
  'climate',
  'energy',
  'water',
  'lighting',
  'landscape',
  'envelope',
  'tree',
  'structure',
  'services',
  'safety',
  'stormwater',
  'electrical',
  'coordination',
  'campus-review',
]
async function check(id) {
  await page.locator('header[data-page="' + id + '"]').waitFor()
  await page.locator('#scene[data-ready=true]').waitFor()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  if (id !== 'home') assert.equal(new URL(page.url()).hash, '#' + id)
  assert.deepEqual(errors, [])
  await page.evaluate(() => document.fonts.ready)
  const header = await page.locator('header').evaluate((el) => {
    const edges = [...el.children]
      .map((node) => node.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.top < el.clientHeight)
    return {
      name: el.querySelector('[aria-live]')?.textContent || 'Home',
      overflow: el.scrollWidth - el.clientWidth,
      overlap: edges.some((edge, i) => i > 0 && edge.left < edges[i - 1].right - 1),
    }
  })
  const labelsFit = await page
    .locator('header nav button span')
    .evaluateAll((spans) =>
      spans.every(
        (span) =>
          span.getBoundingClientRect().width <= span.parentElement.clientWidth + 1 &&
          span.scrollWidth <= span.clientWidth + 1,
      ),
    )
  assert(labelsFit, id + ' camera labels should fit inside the controls')
  const selected = page.locator('header nav button[aria-pressed=true]')
  if (await selected.count()) {
    const readable = await selected.evaluate((button) => {
      const style = getComputedStyle(button)
      return style.color !== style.backgroundColor
    })
    assert(readable, id + ' selected view label is hidden')
  }
  assert.equal(await page.title(), 'Eco Campus · ' + header.name)
  assert(header.overflow < 2 && !header.overlap, id + ' header layout ' + JSON.stringify(header))
}
async function menu(id) {
  await tap('#studies')
  await page.locator('#studyMenu').waitFor()
  assert.deepEqual(
    await page.locator('#studyMenu a').evaluateAll((links) => links.map((a) => a.hash.slice(1))),
    destinations,
  )
  const current = await page.getAttribute('header', 'data-page')
  const active = destinations.includes(current) ? current : 'interior'
  assert.equal(
    await page.locator('#studyMenu a[aria-current=page]').getAttribute('href'),
    '#' + active,
  )
  await tap('#studyMenu a[href="#' + id + '"]')
  await page.locator('#studyMenu').waitFor({ state: 'hidden' })
  await check(id)
}
async function size(width, height) {
  await page.setViewportSize({ width, height })
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
}
try {
  await page.goto(url)
  await check('home')
  await snap('home')
  await tap('#studies')
  await snap('menu')
  await page.keyboard.press('Escape')
  await page.locator('#studyMenu').waitFor({ state: 'hidden' })
  await tap('.home-open')
  await check('campus')
  await page.getByRole('button', { name: 'Tree building', exact: true }).tap()
  await tap('#enter')
  await check('interior')
  await snap('interior')
  await tap('#storeyToggle')
  await tap('#floor-L02')
  await page.locator('#floor-L02[aria-pressed=true]').waitFor({ state: 'attached' })
  await tap('#mode-walk')
  await check('walk')
  await snap('walk')
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
  ]) {
    await size(width, height)
    await check('walk')
    const hint = await page.locator('#walkHint').boundingBox()
    const pad = await page.locator('#stick').boundingBox()
    assert(
      hint &&
        pad &&
        hint.x >= pad.x + pad.width &&
        hint.y + hint.height <= height &&
        hint.x + hint.width <= width,
    )
    if (width === 320) await snap('walk-small')
  }
  await page.locator('#stick').tap({ position: { x: 50, y: 16 } })
  assert(await page.isHidden('#walkHint'))
  await page.goBack()
  await check('interior')
  assert.equal(await page.getAttribute('#floor-L02', 'aria-pressed'), 'true')
  await page.goForward()
  await check('walk')
  await tap('#returnView')
  await check('interior')
  assert.equal(await page.getAttribute('#floor-L02', 'aria-pressed'), 'true')
  await size(320, 568)
  await tap('#storeyToggle')
  await tap('#floor-L00')
  await page.getByRole('button', { name: 'Rooms (12)' }).waitFor()
  await page.waitForFunction(() => document.activeElement?.id === 'storeyToggle')
  await snap('compact')
  await tap('#findRooms')
  await snap('rooms')
  assert.equal(await page.locator('#roomList button').count(), 12)
  await page.getByRole('button', { name: 'Reception', exact: true }).tap()
  await page.locator('#inspector').waitFor()
  assert.equal(await page.textContent('#inspector h2'), 'Reception')
  await page.waitForFunction(() => document.activeElement?.id === 'findRooms')
  await snap('reception')
  await tap('#dismiss')
  assert(await page.isHidden('#inspector'))
  await tap('#help')
  await page.locator('#guide').waitFor()
  await snap('guide')
  await tap('[data-slot="sheet-content"] button[aria-label="Close"]')
  await menu('climate')
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [844, 390],
  ]) {
    await size(width, height)
    await check('climate')
    await snap('climate-' + width)
    for (const id of ['#cwReset', '#cwClose']) {
      const box = await page.locator(id).boundingBox()
      assert(box.width >= 44 && box.height >= 44, id + ' ' + JSON.stringify(box))
    }
  }
  await tap('#studies')
  await snap('landscape-menu')
  await page.keyboard.press('Escape')
  await check('climate')
  await size(390, 844)
  await menu('energy')
  await snap('energy')
  await page.reload()
  await check('energy')
  await page.goBack()
  await check('climate')
  await page.goForward()
  await check('energy')
  await menu('interior')
  await tap('#storeyToggle')
  await tap('#floor-L02')
  await menu('structure')
  await snap('structure')
  await menu('structure')
  assert.equal(await page.getAttribute('#frame-assembly', 'aria-pressed'), 'true')
  await tap('#frame-orbit')
  await tap('#returnView')
  await check('interior')
  assert.equal(await page.getAttribute('#floor-L02', 'aria-pressed'), 'true')
  await menu('stormwater')
  await tap('#returnView')
  await check('interior')
  assert.equal(await page.getAttribute('#floor-L02', 'aria-pressed'), 'true')
  for (const name of [
    'services',
    'water',
    'lighting',
    'envelope',
    'landscape',
    'tree',
    'stormwater',
    'electrical',
    'safety',
    'coordination',
    'campus-review',
    'expansion',
    'terrain',
  ]) {
    await menu(name)
    await snap(name)
  }
  await size(320, 568)
  await check('terrain')
  await snap('terrain-small')
  await page.getByRole('button', { name: 'Places & journeys' }).tap()
  await tap('#mp-close')
  await page.waitForFunction(() => document.activeElement?.id === 'mp-open')
  await size(390, 844)
  await page.getByRole('button', { name: 'Walk route', exact: true }).tap()
  await snap('route')
  await tap('#tx-free')
  await snap('free')
  await page.getByRole('button', { name: 'Back to route' }).tap()
  assert.equal(await page.textContent('#tx-free'), 'Free walk')
  await tap('#tx-exit')
  await size(1366, 768)
  await snap('desktop-site')
  const track = await page.locator('#mp-track').boundingBox()
  const index = await page.locator('#mp-index').boundingBox()
  assert(
    track && index && track.x > index.x + index.width && track.x + track.width <= 1366,
    'The route should fit beside the index after changing orientation',
  )
  await menu('stormwater')
  await snap('desktop-storm')
  await page
    .getByRole('navigation', { name: 'Related views' })
    .getByRole('link', { name: 'Climate' })
    .tap()
  await check('climate')
  await snap('desktop-climate')
  await tap('#studies')
  await snap('desktop-menu')
  await page.keyboard.press('Escape')
  await menu('interior')
  await snap('desktop-interior')
  await tap('#mode-plan')
  await check('plan')
  await tap('#mode-walk')
  await check('walk')
  await tap('#returnView')
  await check('plan')
  assert.equal(await page.getAttribute('#mode-plan', 'aria-pressed'), 'true')
  await menu('home')
  await page.locator('.home-places a[href="#interior"]').tap()
  await check('interior')
  assert.deepEqual(errors, [])
  console.log('PASS navigation, history, touch layout and all studies')
} catch (error) {
  await snap('failure')
  console.error((await page.locator('body').ariaSnapshot()).slice(0, 1800))
  throw error
} finally {
  await browser.close()
}
