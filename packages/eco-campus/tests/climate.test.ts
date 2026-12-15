import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaultRun,
  dt,
  steps,
  weather,
  simulate,
  advanceWater,
  firstState,
} from '@aesircodeworks/eco-campus/systems/climate'
import { design } from '@aesircodeworks/eco-campus/systems/energy'
import {
  capacity,
  detention,
  bufferCapacity,
  exposedArea,
  initialRain,
  balance,
} from '@aesircodeworks/eco-campus/systems/water'
const near = (a: number, b: number) => assert(Math.abs(a - b) < 1e-7, a + ' vs ' + b)
const base = defaultRun()
const { frames, total, final } = simulate(base)
test('Calendar starts at midnight, uses 10-minute intervals and has an identical first day at either duration', () => {
  assert.equal(frames.length, 288)
  assert.deepEqual(simulate(base, 24).frames, frames.slice(0, 144))
  assert.deepEqual(frames[144].state, frames[143].next)
  assert.notDeepEqual(frames[144].state.temperatures, frames[0].state.temperatures)
  near(frames[144].w.h, 0)
  near(frames[144].state.battery, frames[143].power.state)
  near(frames[144].state.tank, 48)
})
test('Restarting with the same settings reproduces the history regardless of other scenarios', () => {
  simulate({ ...base, storm: 0, closed: true })
  assert.deepEqual(simulate(base).frames, frames)
})
test('Each repeat storm integrates to its selected depth, with first flush charged once per event', () => {
  for (const storm of [0, 12, 60, 100])
    for (const closed of [false, true]) {
      const r = simulate({ ...base, storm, closed })
      const b = balance({ ...initialRain(), mm: storm, covered: closed })
      near(r.total.rain, storm * 2)
      near(r.total.harvest, 2 * b.harvest)
      near(
        r.frames.reduce((s, f) => s + f.water.diverted, 0),
        2 * b.diverted,
      )
    }
  near(frames[15 * steps].water.diverted, exposedArea / 1000)
  near(frames[15 * steps + 1].water.diverted, 0)
})
test('Exposed irrigation pauses on rain, no pump is credited and stored water survives the break between storms', () => {
  near(total.rain, 120)
  near(frames[17 * steps].water.vault, 22.0976939237667)
  near(frames[23 * steps].water.reuse, 0)
  assert(frames[19 * steps].water.scheduled && frames[19 * steps].water.hold)
  assert(frames[30 * steps].water.returned > 0)
  assert(frames[30 * steps].pump > 0)
  near(final.vault, 81.3953878476)
  near(total.excess, 0)
  for (const f of frames.filter((f) => f.w.rate))
    near(f.water.returned + f.water.reuse + f.water.drained, 0)
})
test('A second heavy storm cannot count occupied storage twice', () => {
  const a = simulate({ ...base, storm: 100 })
  near(a.frames[143].total.excess, 0)
  assert(a.total.excess > 60)
  near(a.final.vault, bufferCapacity)
  near(a.final.gallery, detention)
  const b = simulate({ ...base, closed: true })
  near(b.final.vault, 10.490353314759604)
  assert(b.total.reuse > total.reuse)
})
test('Low water is allocated without creating supply and a gallery sump drains only after the vault', () => {
  const s = { ...firstState(), tank: 0, vault: 0.05, gallery: 0.9 }
  const r = advanceWater(s, weather(6, base), false)
  assert(r.unmet > 0)
  near(r.reuse, 0)
  near(r.returned, 0.05)
  near(r.drained, 0.25)
  near(r.gallery, 0.65)
  near(r.vault, 0.25)
})
test('The transoms, shade, lamps and atrium respond to light, heat and weather', () => {
  const hot = frames[14 * steps],
    rain = frames[16 * steps],
    cool = frames[18 * steps],
    night = frames[22 * steps]
  assert(hot.settings.shade > 70)
  assert(cool.settings.vents > hot.settings.vents && cool.settings.stack)
  assert(rain.lamps > 0 && night.lamps > rain.lamps)
  near(rain.h.ach, 0)
  near(rain.settings.shade, 0)
  near(night.h.pv, 0)
  near(hot.lamps, 0)
  const fixed = simulate({ ...base, auto: false })
  assert(fixed.frames.every((f) => f.settings.vents === 80 && f.settings.shade === 65))
  assert(fixed.total.cooling > total.cooling)
})
test('Cloud reduces PV and intake warming at a matched sun angle', () => {
  const clear = simulate({ ...base, storm: 0 })
  const i = steps * 16
  assert(clear.frames[i].h.pv > frames[i].h.pv * 5)
  assert(clear.frames[i].w.daylight > frames[i].w.daylight)
  near(clear.total.rain, 0)
  near(clear.final.vault, 0)
})
test('Closed and vented dome comparisons share the same weather and solar resource', () => {
  const other = simulate({ ...base, closed: true })
  near(other.total.pv, total.pv)
  assert(other.total.harvest < total.harvest)
  for (const [i, f] of other.frames.entries()) assert.deepEqual(f.w, frames[i].w)
  assert(other.frames[9 * steps].h.ach < frames[9 * steps].h.ach)
})
test('Thermal energy and temperature carry forward on every occupied level', () => {
  for (const [i, f] of frames.entries()) {
    for (const [level, floor] of f.h.floors.entries()) {
      near(floor.startTemp, i ? frames[i - 1].h.floors[level].temperature : 25)
      near(
        (floor.temperature - floor.startTemp) * design.heatCapacity * floor.area,
        (floor.gain - floor.removed) * dt,
      )
      assert(floor.removed >= 0 && floor.removed <= 0.032 * floor.area + 1e-6)
      assert(floor.temperature > 15 && floor.temperature < 36)
    }
  }
})
test('Electricity, pump, cooling, storage and water balance at every step in all 48 scenarios', () => {
  for (const closed of [true, false])
    for (const auto of [true, false])
      for (const season of ['june', 'equinox', 'december'] as const)
        for (const storm of [0, 12, 60, 100]) {
          const r = simulate({ closed, auto, season, storm })
          for (const { power: p, h, water: w, state: s, demand, lamps, pump } of r.frames) {
            near(h.base + h.cooling + lamps + pump, demand)
            near(h.pv + p.discharge + p.grid, p.surplus + demand + p.charge)
            near(
              s.battery + dt * (p.charge * design.transfer - p.discharge / design.transfer),
              p.state,
            )
            near(
              s.tank + s.gallery + s.vault + w.gross,
              w.loss + w.diverted + w.tank + w.gallery + w.vault + w.reuse + w.excess,
            )
            near(w.reuse + w.unmet, w.demand)
            near(p.charge * p.discharge, 0)
            near(p.grid * p.surplus, 0)
            for (const [value, max] of [
              [w.tank, capacity],
              [w.gallery, detention],
              [w.vault, bufferCapacity],
              [p.state, design.storage],
              [p.charge, design.limit],
              [p.discharge, design.limit],
            ])
              assert(value >= -1e-7 && value <= max + 1e-7)
          }
        }
})
