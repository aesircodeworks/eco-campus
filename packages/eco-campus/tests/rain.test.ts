import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  balance,
  capacity,
  deckArea,
  detention,
  domeArea,
  exposedArea,
  flowing,
  gallery,
  initialRain,
  links,
  pump,
  screenAt,
  sector,
  shellPoint,
  spill,
  tank,
  zones,
} from '@aesircodeworks/eco-campus/systems/water'
import { edge } from '@aesircodeworks/eco-campus/spatial'
import { networks } from '@aesircodeworks/eco-campus/landscape'
import { beds } from '@aesircodeworks/eco-campus/landscape'
import { gap, pathDistance, plates, site, type XYZ } from '@aesircodeworks/eco-campus/core'

const close = (a: number, b: number, epsilon = 1e-8) =>
  assert(Math.abs(a - b) < epsilon, a + ' vs ' + b)
test('The alternative catchments exclude overlapping plates and use projected shell area', () => {
  close(domeArea, (Math.PI * site.dome.radius ** 2) / 30)
  close(exposedArea, 1468.373, 0.001)
  close(deckArea(4), Math.PI * (17 ** 2 - 10.85 ** 2))
  for (const z of zones) close(z.catchment, deckArea(z.i, 24000), 0.001)
  const end = shellPoint(sector.center, 0)
  assert.deepEqual(links.find((l) => l.dome)!.points[0], end)
  close(shellPoint(sector.center, Math.PI / 2)[2], site.dome.height)
})
test('All ten outlet ends and three pressure connections preserve the deck XY and level-relative Z', () => {
  assert.equal(links.filter((l) => l.dome === false).length, 10)
  assert.equal(links.filter((l) => l.zone && l.kind === 'supply').length, 3)
  for (const { i } of zones) {
    for (const p of networks(i).paths) {
      if (p.kind !== 'Outlet' && p.kind !== 'Drip feed') continue
      const rain = p.kind === 'Outlet'
      const [x, y, z] = p.points.at(rain ? -1 : 0)!
      const route = links.filter((l) => (rain ? l.from === p.source : l.to === p.target))
      assert.equal(route.length, 1)
      assert.equal(route[0].zone, i)
      assert.deepEqual(route[0].points.at(rain ? 0 : -1), [x, y, z + plates[i].z])
    }
  }
})
test('New drop locations avoid lower plate edges, approach paths and basins at grade', () => {
  const feet: XYZ[] = []
  for (const l of links.filter((l) => l.zone)) {
    const foot = l.points.at(l.kind === 'rain' ? 2 : -3)!
    const [x, y] = foot
    for (let j = 0; j <= l.zone!; j++) assert(Math.hypot(x, y) > edge(j, Math.atan2(y, x)) + 0.4)
    for (const b of [site.allocations.W01, site.allocations.W02])
      assert(gap(x, y, b.x, b.y) > b.radius + 0.6)
    assert(pathDistance(x, y) > 0.57)
    for (const [u, v] of feet) assert(gap(x, y, u, v) > 0.79)
    feet.push(foot)
  }
  assert.equal(feet.length, 13)
})
test('Gravity paths descend through the screen and tank, with no pipe entering the atrium reserve', () => {
  for (const l of links) {
    const pts = l.points
    for (let j = 1; j < pts.length; j++) {
      const [x, y, z] = pts[j],
        [u, v, w] = pts[j - 1]
      assert(Math.hypot(x - u, y - v, z - w) > 1e-6)
      if (l.kind !== 'supply' && l.kind !== 'return') assert(z < w, l.from + ' segment ' + j)
      const t = Math.min(
        1,
        Math.max(0, (x * (x - u) + y * (y - v)) / ((x - u) ** 2 + (y - v) ** 2 || 1)),
      )
      assert(Math.hypot(x + (u - x) * t, y + (v - y) * t) > 8)
      for (const basin of [site.allocations.W01, site.allocations.W02]) {
        const dx = u - x,
          dy = v - y
        const fraction = Math.min(
          1,
          Math.max(0, ((basin.x - x) * dx + (basin.y - y) * dy) / (dx * dx + dy * dy || 1)),
        )
        assert(
          gap(x + dx * fraction, y + dy * fraction, basin.x, basin.y) > basin.radius + 0.3,
          basin.id + ' vs ' + l.from,
        )
      }
    }
    if (l.to === 'Screen') assert.deepEqual(pts.at(-1), screenAt)
    if (l.from === 'Screen') assert.deepEqual(pts[0], screenAt)
    if (l.from === 'Manifold')
      assert.deepEqual(pts[0], links.find((l) => l.to === 'Manifold')!.points.at(-1))
  }
  close(capacity, 48)
  close(detention, 8.4)
  close(pump[2], tank.base)
  close(spill[2], tank.base + tank.height)
  close(links.find((l) => l.kind === 'bypass')!.points[0][2], gallery.base + gallery.height)
})
test('Water is conserved through storage, irrigation and overflow over the full slider range', () => {
  for (const covered of [false, true])
    for (const hold of [false, true])
      for (let mm = 0; mm <= 100; mm++)
        for (let fill = 0; fill <= 100; fill++) {
          const b = balance({ ...initialRain(), covered, hold, mm, fill })
          close(
            b.gross + b.start,
            b.loss + b.diverted + b.reused + b.final + b.retained + b.buffered + b.excess,
          )
          close(b.reused + b.unmet, b.total)
          close(b.harvest, b.captured + b.overflow)
          close(
            b.delivered.reduce((a, v) => a + v, 0),
            b.reused,
          )
          assert(b.final >= 0 && b.final <= capacity && b.retained <= detention && b.unmet >= 0)
        }
})
test('First flush, full tank, exhausted storage and extreme overflow remain separate', () => {
  const s = initialRain()
  const small = balance({ ...s, mm: 1, fill: 0 })
  close(small.captured, 0)
  close(small.diverted, small.runoff)
  const storm = balance({ ...s, mm: 60 })
  close(storm.captured, 28.8)
  close(storm.retained, 8.4)
  close(storm.buffered, 23.003275597)
  close(storm.excess, 0)
  close(balance({ ...s, mm: 100, fill: 100 }).captured, 0)
  const dry = balance({ ...s, mm: 0, fill: 0 })
  close(dry.unmet, 0.90558167)
  close(dry.reused, 0)
})
test('Each bed has a single zone and receives a proportional share when the tank is low', () => {
  const laterals = zones.flatMap((z) =>
    z.paths.filter((p) => p.kind === 'Drip lateral').map((p) => p.target),
  )
  assert.deepEqual(laterals.sort(), beds.map((b) => b.id).sort())
  assert.equal(laterals.length, 38)
  const s = { ...initialRain(), mm: 0, fill: 1 }
  const b = balance(s)
  close(b.reused, 0.48)
  b.delivered.forEach((v, j) => close(v / b.demand[j], 0.48 / b.total))
  const closed = balance({ ...s, enabled: zones.map(() => false) })
  close(closed.reused, 0)
  close(closed.final, 0.48)
})
test('The rain hold and active flow traces reflect actual selected sources, weather and valves', () => {
  const s = initialRain()
  assert(balance(s).held)
  assert(!balance({ ...s, mm: 4 }).held)
  assert(balance({ ...s, mm: 5 }).held)
  assert(!balance({ ...s, hold: false }).held)
  assert(!balance({ ...s, covered: true }).held)
  for (const covered of [true, false]) {
    const state = { ...s, covered, enabled: [false, true, true] }
    const live = links.filter((l) => flowing(l, state, balance(state)))
    assert.equal(live.filter((l) => l.to === 'Screen').length, covered ? 1 : 10)
    assert(!live.some((l) => l.to === 'RF-IR' || l.kind === 'bypass'))
    assert.equal(
      live.some((l) => l.from === 'Pump'),
      covered,
    )
  }
})
