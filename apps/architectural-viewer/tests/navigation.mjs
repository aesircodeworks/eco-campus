import { levelsForFacility } from '@aesircodeworks/eco-campus'
// Run after npm run build.
import { chromeOptions, checkRequests, serveViewer } from './preview.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const output = resolve(process.env.TEST_RESULTS || 'test-results/navigation')
await mkdir(output, { recursive: true })
const route = (id) => (id === 'home' ? '/' : '/' + id)
const browser = await chromium.launch({
  ...chromeOptions,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
})
await page.addInitScript(() => {
  Element.prototype.requestPointerLock = () => Promise.reject(Error('Disabled in browser tests'))
})
const errors = []
const baseURL = await serveViewer(browser)
checkRequests(page, baseURL, errors)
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
  'dome',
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
async function checkRoutes() {
  if (!process.env.VIEWER_URL) {
    const files = await readdir(new URL('../dist/', import.meta.url), { recursive: true })
    assert.deepEqual(
      files.filter((file) => file.endsWith('.html')),
      ['index.html'],
    )
    assert.ok(files.some((file) => file.endsWith('.js')))
    assert.ok(files.some((file) => file.endsWith('.css')))
  }

  const shell = await page.request.get(baseURL + '/')
  assert.equal(shell.status(), 200)
  const html = await shell.text()
  assert.match(html, /<div id="root">/)
  assert.match(html, /<script [^>]*src="\/assets\//)
  const paths = [
    ...destinations,
    'plan',
    'walk',
    'exploded',
    'stairs',
    'elevator',
    'occupancy',
    'annual',
    'building-review',
    'handoff',
  ]
  for (const id of paths) {
    const url = baseURL + route(id)
    const response = await page.request.get(url, {
      maxRedirects: 0,
      headers: { Accept: 'text/html' },
    })
    assert.equal(response.status(), 200, url)
    assert.ok((await response.text()) === html, 'Expected the same React entry point at ' + url)
  }
}

async function check(id) {
  await page.locator('header[data-page="' + id + '"]').waitFor()
  await page.locator('#scene[data-ready=true]').waitFor()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(new URL(page.url()).pathname, route(id))
  assert.equal(new URL(page.url()).hash, '')
  assert.deepEqual(errors, [])
  const viewer = page.locator('#viewer')
  assert.doesNotMatch(await viewer.innerText(), /\[object Object\]|<button\b/, id)
  assert.equal(
    await viewer
      .locator(
        'button:not([data-slot="button"]), input:not([data-slot="input"]), select:not([data-slot="native-select"])',
      )
      .count(),
    0,
    id + ' should use the shared controls',
  )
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
  const started = await page.evaluate(() => performance.timeOrigin)
  await tap('#studies')
  await page.locator('#studyMenu').waitFor()
  assert.deepEqual(
    await page.locator('#studyMenu a').evaluateAll((links) => links.map((a) => a.pathname)),
    destinations.map(route),
  )
  const current = await page.getAttribute('header', 'data-page')
  const active = destinations.includes(current) ? current : 'interior'
  assert.equal(
    await page.locator('#studyMenu a[aria-current=page]').getAttribute('href'),
    route(active),
  )
  await tap('#studyMenu a[href="' + route(id) + '"]')
  await page.locator('#studyMenu').waitFor({ state: 'hidden' })
  await check(id)
  assert.equal(
    await page.evaluate(() => performance.timeOrigin),
    started,
    'Unexpected reload on ' + id,
  )
}
async function size(width, height) {
  await page.setViewportSize({ width, height })
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
}
try {
  await checkRoutes()
  await page.goto(baseURL + '/')
  await check('home')
  await snap('home')
  await tap('#studies')
  await snap('menu')
  await page.keyboard.press('Escape')
  await page.locator('#studyMenu').waitFor({ state: 'hidden' })
  await tap('.home-open')
  await check('campus')
  await page.getByRole('button', { name: 'Tree Building', exact: true }).tap()
  await tap('#enter')
  await check('interior')
  await snap('interior')
  await tap('#storeyToggle')
  for (const level of levelsForFacility('B01')) {
    const control = page.locator('#floor-' + level.legacyKey)
    assert.equal(await control.getAttribute('data-level-identifier'), level.identifier)
    assert.ok((await control.textContent()).includes(level.referenceCode))
  }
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
    'dome',
    'expansion',
    'terrain',
  ]) {
    await menu(name)
    await snap(name)
    if (await page.locator('#spStage').count()) {
      await size(320, 568)
      const fit = await page.locator('#spStage').evaluate((stage) => {
        const rect = (selector) => stage.querySelector(selector)?.getBoundingClientRect()
        const camera = rect('#spCamera')
        const zoom = rect('#spTools')
        const floors = rect('#spFloors')
        const caption = rect('.sp-caption')
        return {
          labels: Array.from(stage.querySelectorAll('#spHud rect[height="24"]')).every((node) => {
            const label = node.getBoundingClientRect()
            return [camera, zoom, floors, caption, rect('#coRail')].every(
              (tool) =>
                !tool ||
                label.right <= tool.left ||
                label.left >= tool.right ||
                label.top >= tool.bottom ||
                label.bottom <= tool.top,
            )
          }),
          camera: camera.bottom <= zoom.top,
          floors: !floors || floors.right <= zoom.left,
          caption: caption.right <= camera.left,
          touch: Array.from(stage.querySelectorAll('#spTools button')).every(
            (button) => button.clientHeight >= 44 && button.clientWidth >= 44,
          ),
        }
      })
      assert(Object.values(fit).every(Boolean), name + ' at 320px ' + JSON.stringify(fit))
      await snap(name + '-small')
      await size(390, 844)
    }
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
  await page.locator('.home-places a[href="/interior"]').tap()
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
