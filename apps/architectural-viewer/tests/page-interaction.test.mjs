import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { siteIdentity } from '@aesircodeworks/eco-campus/core'
import { poseFor } from '../src/pages/camera.ts'
import { controls } from '../src/pages/controls.ts'
import { ModelLabels } from '../src/pages/ModelLabels.tsx'
import { childPages } from '../src/pages/navigation.ts'

test('a two-finger gesture cannot orbit or commit angles until a fresh drag', (t) => {
  const canvas = Object.assign(new EventTarget(), {
    clientHeight: 400,
    focus() {},
    setPointerCapture() {},
  })
  // The viewer listens for blur and visibility changes outside the canvas.
  const environment = { window: new EventTarget(), document: new EventTarget(), cancelAnimationFrame() {} }
  for (const [key, value] of Object.entries(environment)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key])
  }
  const pointer = (type, pointerId, x) => canvas.dispatchEvent(Object.assign(new Event(type), {
    pointerId, clientX: x, clientY: 100, buttons: 1,
  }))
  for (const kind of ['axonometric', 'exploded']) {
    for (const release of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      const pose = poseFor({ kind, observerAzimuthDeg: 135, observerInclinationDeg: 35 })
      const initial = { ...pose.angles }
      let commits = 0
      const input = controls(canvas, pose, undefined, () => {}, () => commits++, () => {})
      try {
        pointer('pointerdown', 1, 100)
        pointer('pointerdown', 2, 200)
        pointer('pointermove', 2, 240)
        assert.ok(pose.zoom > 1 && pose.panX !== 0)
        pointer(release, 2, 240)
        pointer('pointermove', 1, 72)
        pointer('pointerup', 1, 72)
        assert.deepEqual(pose.angles, initial)
        assert.equal(commits, 0)
        pointer('pointerdown', 3, 120)
        pointer('pointermove', 3, 144)
        pointer('pointerup', 3, 144)
        assert.notDeepEqual(pose.angles, initial)
        assert.equal(commits, 1)
      } finally {
        input.dispose()
      }
    }
  }
})

test('model labels stay hidden until one full row fits above the camera controls', () => {
  const entity = siteIdentity
  const labelled = childPages(entity)
  const points = new Map(labelled.map((item) => [item.identifier, { x: 0, y: 0 }]))
  const render = (height) => renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(ModelLabels, {
      entity, labelled, projection: { width: 393, height, points }, hot: '', highlight() {},
    }),
  ))
  for (const height of [1, 64, 75, 76, 141]) assert.equal(render(height), '', 'height ' + height)
  assert.equal(render(142).match(/class="page-pin"/g)?.length, 2)
})
