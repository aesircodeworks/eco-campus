import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plates } from '../src/core/site.js'
import { lamps } from '../src/systems/lighting/lamps.js'
import { dt, defaultRun, simulate } from '../src/systems/climate/climate.js'
import { design } from '../src/systems/energy/energy.js'
import {
  schedule,
  boards,
  electricalDay,
  electricalCSV,
  supply,
} from '../src/systems/electrical/index.js'
import { threshold, eastBay, westBay, west, westLink } from '../src/safety/index.js'

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b)
}
const day = electricalDay()
const items = schedule.flatMap((b) => b.items)
const branch = (id: string) => schedule.find((b) => b.id === id)!

test('P03.13 register maps all fixtures and continuous strips to uniquely identified equipment', () => {
  assert.equal(new Set(items.map((e) => e.id)).size, items.length)
  assert.equal(new Set(schedule.map((b) => b.protection)).size, schedule.length)
  assert.equal(new Set(schedule.map((b) => b.id)).size, schedule.length)
  for (const lamp of lamps) {
    const b = branch(plates[lamp.floor].id + '-' + lamp.circuit.toUpperCase())
    assert.equal(
      b.items.filter(
        (e) =>
          e.name === lamp.kind && e.at[0] === lamp.x && e.at[1] === lamp.y && e.at[2] === lamp.z,
      ).length,
      1,
    )
  }
  assert.equal(items.filter((e) => e.name === 'Rail strip').length, 8)
  assert.equal(items.filter((e) => e.name === 'Atrium ring').length, 5)
  for (const b of schedule) {
    assert.equal(b.board, b.emergency ? boards[b.floor].essential : boards[b.floor].id)
    assert.ok(b.control && b.source && b.kW > 0)
    assert.ok(b.items.every((e) => e.watts > 0 && e.at.every(Number.isFinite)))
    near(b.kW, b.items.reduce((s, e) => s + e.watts, 0) / 1000)
  }
  assert.equal(schedule.filter((b) => b.group === 'lift').length, 1)
  assert.equal(branch('L03-LIFT').emergency, false)
})
test('P03.12 landings, bridge entries, both gates, P05 and 8 assistance points have emergency loads', () => {
  for (const [floor, p] of plates.entries()) {
    const westCircuit = branch(p.id + '-WEST')
    assert.ok(westCircuit.emergency && branch(p.id + '-EAST').emergency)
    if (floor) {
      const calls = branch(p.id + '-CALLS')
      assert.ok(calls.emergency)
      assert.deepEqual(
        calls.items.map((e) => e.at.slice(0, 2)),
        [eastBay(floor), westBay],
      )
      assert.deepEqual(westCircuit.items[0].at.slice(0, 2), westLink(floor).inside)
    }
  }
  assert.deepEqual(branch('L00-WEST').items[1].at.slice(0, 2), west.discharge)
  assert.deepEqual(
    branch('L00-EXITS').items.map((e) => e.at.slice(0, 2)),
    [threshold('E01'), threshold('E08')],
  )
})
test('ten-minute circuit requests follow the climate controls and conserve AC power and battery energy', () => {
  const baseline = simulate(defaultRun(), 24)
  assert.equal(day.frames.length, 144)
  let kWh = 0,
    battery = design.storage * design.start
  for (const [i, f] of day.frames.entries()) {
    const source = baseline.frames[i]
    const p = f.power
    near(p.start, battery)
    near(f.pv + p.grid + p.discharge, f.kW + p.surplus + p.charge)
    battery += dt * (p.charge * design.transfer - p.discharge / design.transfer)
    near(p.state, battery)
    assert.ok(p.state >= 0 && p.state <= design.storage)
    near(f.requested, f.kW)
    near(
      f.kW,
      f.circuits.reduce((s, c) => s + c.kW, 0),
    )
    const requested = (group: string) =>
      f.circuits.filter((c) => c.branch.group === group).reduce((n, c) => n + c.requested, 0)
    near(requested('cooling'), source.h.cooling)
    near(requested('reuse') + requested('recovery'), source.pump)
    near(
      requested('rooms'),
      source.w.lamps * schedule.filter((b) => b.group === 'rooms').reduce((n, b) => n + b.kW, 0),
    )
    kWh += f.kW * dt
  }
  near(day.dailyKWh!, kWh)
  near(day.siteReviewKW!, Math.max(...day.frames.map((f) => f.kW)) + supply.siteAllowanceKW)
})
test('loss of normal supply disconnects PV, utility, passenger lift and site storage even at noon', () => {
  const lost = electricalDay(undefined, { mode: 'outage', elapsedHours: 1 })
  near(lost.reserve, supply.emergencyKWh - day.essentialKW)
  for (const f of lost.frames) {
    near(f.kW, day.essentialKW)
    near(f.pv + f.power.grid + f.power.discharge + f.power.charge, 0)
    near(f.emergencyKW, f.kW)
    assert.ok(
      f.circuits.every((c) => (c.branch.emergency ? c.reason === 'On' : c.reason === 'Shed')),
    )
  }
  for (const state of [
    { mode: 'depleted' as const },
    { mode: 'outage' as const, elapsedHours: day.remainingHours },
  ]) {
    const empty = electricalDay(defaultRun(), state)
    near(empty.reserve, 0)
    assert.ok(empty.frames.every((f) => f.kW === 0 && f.essentialGapKW === day.essentialKW))
    assert.equal(empty.dailyKWh, null)
  }
})
test('isolating one branch leaves the other stair active and reports missing emergency demand', () => {
  for (const mode of ['normal', 'outage'] as const) {
    const trial = electricalDay(undefined, { mode, isolated: 'RF-WEST' })
    const f = trial.frames[0]
    assert.equal(f.circuits.find((c) => c.branch.id === 'RF-WEST')!.reason, 'Isolated')
    assert.equal(f.circuits.find((c) => c.branch.id === 'RF-EAST')!.reason, 'On')
    near(f.essentialGapKW, branch('RF-WEST').kW)
    const csv = electricalCSV(trial, 0)
    assert.equal(csv.split('\r\n').length, items.length + 1)
    assert.match(csv, /"RF-WEST".*"Isolated"/)
    assert.match(csv, /"L03-LIFT"/)
    if (mode === 'outage') assert.match(csv, /"Emergency storage"/)
  }
  assert.throws(() => electricalDay(undefined, { isolated: 'RF-LIFT' }), RangeError)
  assert.throws(() => electricalDay(undefined, { elapsedHours: -1 }), RangeError)
  assert.throws(() => electricalCSV(day, 144), RangeError)
})
