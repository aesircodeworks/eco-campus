import assert from 'node:assert/strict'

// Exercise the production selector and real canvas. A URL or a CSS class alone
// cannot establish that a gesture or a change of viewpoint changed the drawing.
export async function checkViewControls(page, base, engine) {
  const previous = page.viewportSize()
  const canvas = page.locator('#scene[data-ready=true]')
  const choose = page.getByRole('button', { name: 'Choose representation' })
  const reset = page.getByRole('button', { name: 'Reset view', exact: true })
  const parameter = (name) => new URL(page.url()).searchParams.get(name)
  const snapshot = () => canvas.evaluate(async (surface) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const sample = document.createElement('canvas')
    sample.width = sample.height = 64
    const ctx = sample.getContext('2d')
    ctx.drawImage(surface, 0, 0, 64, 64)
    const pixels = new Uint32Array(ctx.getImageData(0, 0, 64, 64).data.buffer)
    if (new Set(pixels).size < 5) throw Error('Empty model')
    return pixels.reduce((hash, value) => Math.imul(hash ^ value, 16777619), 2166136261)
  })
  const open = async (code) => {
    await page.goto(base + '/e/ECO-' + code)
    await canvas.waitFor()
    await page.locator('main[data-status="valid"]').waitFor()
  }
  const pick = async (name) => {
    await choose.click()
    assert.equal(await page.locator('.page-model').getAttribute('inert'), '')
    const link = page.locator('.view-picker').getByRole('link', { name, exact: true })
    const address = await link.getAttribute('href')
    await link.click()
    await page.waitForURL(base + address)
    await page.locator('main[data-status="valid"]').waitFor()
    await canvas.waitFor()
    assert.equal(new URL(page.url()).pathname, address.split('?')[0])
    return snapshot()
  }
  async function drag(shift = false) {
    const box = await canvas.boundingBox()
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    if (shift) await page.keyboard.down('Shift')
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 48, y + 24, { steps: 4 })
    await page.mouse.up()
    if (shift) await page.keyboard.up('Shift')
  }

  await page.setViewportSize({ width: 393, height: 852 })
  await open('LVL-000003')
  const original = await snapshot()
  await page.locator('.page-pin').first().waitFor()
  assert.ok(await page.evaluate(() => {
    const camera = document.querySelector('.view-actions').getBoundingClientRect()
    return [...document.querySelectorAll('.page-pin')].every((pin) => {
      const box = pin.getBoundingClientRect()
      return box.bottom <= camera.top || box.right <= camera.left
    })
  }), 'model labels must leave the camera controls clear')
  const before = await page.locator('.page-labels line').first().getAttribute('x2')
  await drag()
  await page.waitForURL((url) => url.searchParams.get('kind') === 'axonometric')
  assert.notEqual(await snapshot(), original)
  const angles = () => [parameter('observerAzimuthDeg'), parameter('observerInclinationDeg')]
  const rotated = angles()
  assert.ok(Number(rotated[0]) > 135 && Number(rotated[1]) > 35.27)
  assert.notEqual(await page.locator('.page-labels line').first().getAttribute('x2'), before)
  await choose.click()
  await page.locator('.view-picker a[href^="/e/ECO-LVL-000004"]').click()
  await page.waitForURL((url) => url.pathname === '/e/ECO-LVL-000004')
  await canvas.waitFor()
  assert.deepEqual(angles(), rotated)
  await page.goBack()
  await canvas.waitFor()
  assert.deepEqual(angles(), rotated)
  await reset.click()
  await page.waitForURL(base + '/e/ECO-LVL-000003')
  const fit = await snapshot()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  const zoomed = await snapshot()
  assert.notEqual(zoomed, fit)
  await drag(true)
  assert.notEqual(await snapshot(), zoomed)
  await reset.click()
  assert.equal(await snapshot(), fit)
  if (engine === 'chromium') {
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
    const box = await canvas.boundingBox()
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    const touch = (type, points) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: points.map((offset, id) => ({ id, x: x + offset, y })),
    })
    try {
      const beforePinch = page.url()
      await touch('touchStart', [-36, 36])
      await touch('touchMove', [-66, 66])
      await touch('touchEnd', [])
      assert.notEqual(await snapshot(), fit)
      assert.equal(page.url(), beforePinch)
      await touch('touchStart', [0])
      await touch('touchMove', [48])
      await touch('touchEnd', [])
      await page.waitForURL((url) => url.searchParams.has('observerAzimuthDeg'))
    } finally {
      await session.send('Emulation.setTouchEmulationEnabled', { enabled: false })
      await session.detach()
    }
  }
  const surface = await pick('Surface Plan')
  assert.equal(parameter('upAzimuthDeg'), '0')
  assert.notEqual(surface, fit)
  const cut = await pick('Cut Plan · 11.2 m')
  assert.notEqual(cut, surface)
  assert.equal(parameter('cutElevationM'), '11.2')
  await page.reload()
  await canvas.waitFor()
  assert.equal(parameter('form'), 'cut')
  console.log('PASS orbit, label projection, Level bearings, pan, zoom, reset, Surface and Cut Plans')

  await page.setViewportSize({ width: 1024, height: 720 })
  for (const facility of ['FAC-000001', 'FAC-000006']) {
    await open(facility)
    const assembled = await snapshot()
    const exploded = await pick('Exploded')
    assert.notEqual(exploded, assembled)
    assert.equal(parameter('separationM'), '8')
    await drag()
    assert.notEqual(await snapshot(), exploded)
    await pick('Axonometric')
  }
  await open('FAC-000007')
  const north = await pick('Surface Plan')
  assert.notEqual(await pick('Surface Plan · Entrance down'), north)
  const stations = new Set()
  for (const station of ['Entry', 'Seat', 'Path']) {
    stations.add(await pick('Perspective · ' + station))
    assert.equal(parameter('verticalFieldOfViewDeg'), '76')
  }
  assert.equal(stations.size, 3)
  console.log('PASS both Exploded Views, both Dome plans and three Perspective stations')

  await page.setViewportSize({ width: 393, height: 852 })
  for (let i = 1; i <= 5; i++) {
    await open('LVL-00000' + i)
    const initial = await pick('Walkthrough')
    assert.equal(parameter('movementMethod'), 'free')
    assert.equal(await page.locator('.walk-pad button').count(), 4)
    await drag()
    assert.notEqual(await snapshot(), initial)
    await reset.click()
    assert.equal(await snapshot(), initial)
    await canvas.focus()
    // A short press should work even if released before the next frame.
    await page.keyboard.press('ArrowRight')
    assert.notEqual(await snapshot(), initial)
    await reset.click()
    // Pressing the pad while the canvas has focus must not cancel the hold.
    await canvas.focus()
    let moved = false
    for (const name of ['Move forward', 'Move backward', 'Move left', 'Move right']) {
      const button = page.getByRole('button', { name, exact: true })
      await button.hover()
      await page.mouse.down()
      await page.waitForTimeout(350)
      await page.mouse.up()
      if ((await snapshot()) !== initial) {
        moved = true
        break
      }
    }
    assert.ok(moved, 'walk input on Level ' + i)
    await pick('Axonometric')
  }
  await page.setViewportSize(previous)
  console.log('PASS five Tree Building Walkthroughs and look, movement, reset and exit')
}
