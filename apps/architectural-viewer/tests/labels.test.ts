import assert from 'node:assert/strict'
import { test } from 'node:test'
import { labelLayout } from '../src/rendering/labels'

test('model labels keep clear of the floor picker and zoom controls on a small phone', () => {
  const floors = { left: 43, top: 208, right: 245, bottom: 262 }
  const zoom = { left: 257, top: 116, right: 311, bottom: 262 }
  const place = labelLayout(320, 271, [floors, zoom])
  const [x, y] = place(90, 207, 94)
  assert.equal(x, 90)
  assert(y + 12 < floors.top)
  const [right, top] = place(245, 165, 70)
  assert(right + 35 < zoom.left)
  assert.equal(top, 165)
})

test('label spacing resets for each frame and preserves unobstructed positions', () => {
  const place = labelLayout(390, 440, [])
  const first = place(140, 160, 88)
  assert.deepEqual(first, [140, 160])
  const second = place(140, 162, 88)
  assert(second[1] - first[1] > 24)
  assert.deepEqual(labelLayout(390, 440, [])(140, 160, 88), first)
})
