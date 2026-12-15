import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  plant,
  initialEnergy,
  branches,
  modules,
  design,
  nameplate,
  dayResult,
  hourResult,
  scenarios,
  ventPair,
} from '@aesircodeworks/eco-campus/systems/energy'
import {
  balance,
  bufferCapacity,
  capacity,
  detention,
  gallery,
  initialRain,
  links,
  recover,
  sector,
  shellPoint,
  vault,
} from '@aesircodeworks/eco-campus/systems/water'
import { openingBay } from '@aesircodeworks/eco-campus/interactions'
import { plates, TAU, pathDistance, treePositions, gap } from '@aesircodeworks/eco-campus/core'
const close = (a: number, b: number, epsilon = 1e-7) =>
  assert(Math.abs(a - b) < epsilon, a + ' vs ' + b)
const base = initialEnergy()
test('Operable high lights stay on glazed bays below each slab and avoid the eight doors', () => {
  assert.equal(branches.flatMap((b) => b.bays).length, 364)
  assert.equal(branches.flatMap((b) => b.vents).length, 122)
  for (const b of branches) {
    for (const v of b.vents) {
      assert(!openingBay(b.i, v.k))
      assert(v.w > 0.8 && v.z + 0.54 < plates[b.i + 1].z - 0.43)
      close(Math.hypot(v.nx, v.ny), 1)
    }
    for (let a = 0; a < 360; a += 15) {
      const [from, to] = ventPair(b.i, a)
      const facing = (p: typeof from) =>
        p.nx * Math.sin((a * TAU) / 360) + p.ny * Math.cos((a * TAU) / 360)
      assert(facing(from) > 0.89 && facing(to) < -0.89)
    }
  }
})
test('Closing the transoms stops modeled ventilation and disabling the stack isolates crossflow', () => {
  const closed = hourResult({ ...base, vents: 0 }, 10)
  close(closed.ach, 0)
  assert(closed.floors.every((f) => !f.cross && !f.stack && !f.air))
  const still = { ...base, speed: 0 }
  const passive = hourResult(still, 10)
  assert(passive.floors.every((f) => !f.cross && f.stack > 0))
  close(hourResult({ ...still, stack: false }, 10).ach, 0)
  assert(hourResult({ ...base, stack: false }, 10).ach > 0)
  assert(hourResult({ ...base, closed: true }, 10).ach < hourResult(base, 10).ach)
})
test('The sign of sensible heat changes with weather, and night flushing cools the spaces', () => {
  const hot = hourResult({ ...base, ...scenarios.heat }, 15)
  const night = hourResult({ ...base, ...scenarios.purge }, 21)
  assert(hot.floors.every((f) => f.air > 0 && !f.stack))
  assert(night.floors.every((f) => f.air < 0 && f.temperature < 25))
  assert(hot.temperature > hourResult({ ...base, ...scenarios.heat, vents: 0 }, 15).temperature)
  assert(night.temperature < hourResult({ ...base, ...scenarios.purge, vents: 0 }, 21).temperature)
})
test('Canopy, roof planting and deployed shades reduce their respective solar loads', () => {
  const ref = hourResult(base, 10)
  assert(hourResult({ ...base, shade: 0 }, 10).cooling > ref.cooling)
  assert(hourResult({ ...base, canopy: false }, 10).cooling > ref.cooling)
  const bare = hourResult({ ...base, green: false }, 10)
  assert(bare.floors[3].roof > ref.floors[3].roof)
  close(bare.floors[2].roof, 0)
  for (const floor of ref.floors) {
    assert.equal(floor.zones.length, 12)
    close(floor.zones.reduce((a, b) => a + b, 0) / 12, floor.temperature)
  }
})
test('Module centres follow D01, face outward and preserve the entire north gutter sector', () => {
  assert.equal(modules.length, 430)
  close(nameplate, 202.272)
  for (const { a, t, normal, at } of modules) {
    close(Math.hypot(...normal), 1)
    assert(normal[2] > 0)
    const p = shellPoint(a, t)
    for (let j = 0; j < 3; j++) close(p[j] + normal[j] * 0.2, at[j])
    const radius = Math.hypot(at[0], at[1] + 10) - design.moduleLength / 2
    assert(
      Math.abs(a - sector.center) - Math.atan((design.moduleWidth + 0.067) / 2 / radius) >
        sector.span / 2,
    )
  }
})
test('PV production follows solar direction and switches fully off at night or when bypassed', () => {
  for (const season of ['june', 'equinox', 'december'] as const) {
    const d = dayResult({ ...base, season })
    assert(d.pv > 0)
    for (const h of d.hours) {
      assert(h.pv >= 0 && h.pv <= nameplate)
      if (h.sun.altitude < 0) close(h.pv, 0)
    }
  }
  close(dayResult({ ...base, solar: false }).pv, 0)
  assert(
    dayResult({ ...base, season: 'june' }).pv !== dayResult({ ...base, season: 'december' }).pv,
  )
})
test('AC supply, battery losses and grid imports balance through 24 consecutive hourly steps', () => {
  for (const preset of Object.values(scenarios))
    for (const closed of [true, false])
      for (const battery of [true, false])
        for (const solar of [true, false]) {
          const d = dayResult({ ...base, ...preset, closed, battery, solar })
          assert.equal(d.hours.length, 24)
          let prev = battery ? design.storage * design.start : 0
          for (const r of d.hours) {
            close(prev, r.start)
            close(r.demand + r.charge + r.surplus, r.pv + r.grid + r.discharge)
            close(r.state, r.start + r.charge * design.transfer - r.discharge / design.transfer)
            assert(r.state >= 0 && r.state <= design.storage)
            assert(r.charge <= design.limit && r.discharge <= design.limit)
            assert(!(r.charge && r.discharge) && !(r.grid && r.surplus))
            if (!battery) close(r.state + r.charge + r.discharge, 0)
            prev = r.state
          }
          if (!battery && !solar) close(d.grid, d.demand)
        }
})
test('Wind and temperature slider extremes produce finite nonnegative loads and airflow', () => {
  for (const temperature of [12, 40])
    for (const speed of [0, 10])
      for (let bearing = 0; bearing < 360; bearing += 15)
        for (const vents of [0, 100]) {
          const h = hourResult({ ...base, temperature, speed, bearing, vents }, 14)
          assert(
            Number.isFinite(h.temperature) &&
              Number.isFinite(h.ach) &&
              h.ach >= 0 &&
              h.demand >= h.base,
          )
        }
})
test('The 60 mm reference storm fits without pumping or infiltration, even with a full cistern', () => {
  close(bufferCapacity, 96)
  const ref = balance({ ...initialRain(), mm: 60 })
  close(ref.incoming, 23.003275597)
  close(ref.buffered, ref.incoming)
  close(ref.excess, 0)
  for (const covered of [false, true]) {
    const high = balance({ ...initialRain(), mm: 100, fill: 100, covered })
    assert(high.stored <= bufferCapacity)
    close(high.excess, 0)
  }
})
test('Occupied vault volume cannot be counted again for a second storm', () => {
  const b = balance({ ...initialRain(), mm: 60, reserve: 100 })
  close(b.buffered, 0)
  close(b.excess, b.incoming)
  for (const reserve of [0, 25, 50, 75, 100])
    for (const fill of [0, 40, 100])
      for (const mm of [0, 12, 60, 100]) {
        const r = balance({ ...initialRain(), mm, fill, reserve })
        close(
          r.previous + r.gross + r.start,
          r.loss + r.diverted + r.final + r.reused + r.retained + r.stored + r.excess,
        )
        close(r.incoming, r.excess + r.buffered)
      }
})
test('The return pump draws down storage only as space opens, conserving water over dry cycles', () => {
  for (const reserve of [0, 100])
    for (const fill of [0, 40, 100])
      for (const mm of [0, 12, 60, 100]) {
        const r = balance({ ...initialRain(), mm, fill, reserve })
        for (let count = 0; count <= 180; count++) {
          const next = recover(r, count)
          close(
            r.final + r.stored + r.retained,
            next.final + next.retained + next.stored + next.used,
          )
          close(r.dryDemand * count, next.used + next.unmet)
          assert(
            next.final >= -1e-8 &&
              next.final <= capacity + 1e-8 &&
              next.retained <= detention &&
              next.stored <= bufferCapacity,
          )
          assert(next.stored >= -1e-8 && next.retained >= 0)
        }
      }
  const storm = balance({ ...initialRain(), mm: 60 })
  assert(recover(storm, 34).stored > 0)
  close(recover(storm, 35).stored, 0)
  close(recover(storm, 35).retained, 0)
})
test('Vault footprint avoids site paths, existing trunks, gallery and tree reserve', () => {
  for (let x = vault.x - 5; x <= vault.x + 5; x += 0.2)
    for (let y = vault.y - 3; y <= vault.y + 3; y += 0.2) {
      assert(pathDistance(x, y) > 1 && Math.hypot(x, y) > 23 && y > 28)
      for (const t of treePositions) assert(gap(x, y, t.x, t.y) > 3)
    }
  const arrival = links.find((l) => l.kind === 'bypass')!.points.at(-1)!
  assert(
    Math.abs(arrival[0] - vault.x) < 5 &&
      Math.abs(arrival[1] - vault.y) < 3 &&
      arrival[2] > vault.base,
  )
})

test('Gallery and power pad leave the ring path, trunks and storage footprint clear', () => {
  assert(gallery.y + gallery.depth / 2 < vault.y - vault.depth / 2)
  for (const [cx, cy, w, d] of [
    [gallery.x, gallery.y, 6, 4],
    [plant[0], plant[1], 9.4, 3.8],
  ]) {
    for (let j = 0; j <= 50; j++)
      for (let k = 0; k <= 30; k++) {
        const x = cx + w * (j / 50 - 0.5),
          y = cy + d * (k / 30 - 0.5)
        assert(pathDistance(x, y) > 1, [x, y].join(' '))
        for (const t of treePositions) assert(gap(x, y, t.x, t.y) > 3)
      }
  }
})
