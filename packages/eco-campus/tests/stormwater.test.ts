import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultRun, simulate, dt } from '../src/systems/climate/climate.js'
import {
  capacity,
  detention,
  bufferCapacity,
  domeArea,
  exposedArea,
} from '../src/systems/irrigation/water.js'
import {
  conditions,
  reference,
  siteSun,
  station,
  scenarios,
  stormRun,
  stormCSV,
  receiver,
  transferPath,
  localCapacity,
  remoteCapacity,
  dirtyCapacity,
  type EventId,
} from '../src/systems/stormwater/index.js'

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b)
}

test('P03.14 keeps EC-LOCAL north and uses the Manaus civil clock for the fictional site', () => {
  assert.deepEqual(
    [
      reference.latitude_deg,
      reference.longitude_deg,
      reference.nominal_elevation_m,
      reference.project_north_clockwise_from_true_deg,
    ],
    [-2.6, -60.55, 85, 0],
  )
  assert.equal(reference.timezone, 'America/Manaus')
  assert.equal(station.utcOffset, -4)
  assert.notEqual(station.latitude, reference.latitude_deg)
  const date = '2024-03-20'
  assert.ok(siteSun(date, 0).altitude < -85)
  assert.ok(siteSun(date, 12).altitude > 85)
  assert.ok(Math.abs(siteSun(date, 7).bearing - 90) < 2)
  assert.ok(Math.abs(siteSun(date, 17).bearing - 270) < 2)
  near(siteSun('2024-12-31', 25).azimuth, siteSun('2025-01-01', 1).azimuth)
})

test('P03.14 hourly A101 samples retain rain depth and peaks after six-way subdivision', () => {
  for (const [event, date, mm, peak] of [
    ['april', '2024-04-11', 91.6, 28.2],
    ['august', '2024-08-01', 0, 0],
    ['may', '2024-05-06', 106, 45.2],
  ] as const) {
    const r = stormRun({ event })
    assert.equal(r.frames.length, 288)
    assert.equal(r.frames[0].weather.date, date)
    near(r.totals.rain, mm)
    near(r.peak.weather.rate, peak)
    near(r.last.uncontained, 0)
    for (const { weather: w, t, water: b } of r.frames) {
      assert.ok(w.sun && w.humidity !== null && w.humidity >= 0 && w.humidity <= 100)
      near(b.mm, conditions(event, Math.floor(t)).rate * dt)
      near(w.sun.azimuth, siteSun(date, t + dt).azimuth)
    }
  }
  assert.equal(conditions('april', 0).temperature, 27.7)
  assert.equal(conditions('april', 0).sampleEnd, '2024-04-11T01:00-04:00')
  assert.equal(conditions('april', 47.9).sampleEnd, '2024-04-13T00:00-04:00')
  assert.equal(conditions('august', 47.9).rate, 0)
  assert.throws(() => conditions('may', 48), RangeError)
})

test('P03.14 reproduces every ten-minute P03.11 water result with the W2 trial off', () => {
  for (const closed of [false, true]) {
    for (const storm of [60, 100]) {
      const r = stormRun({ event: storm === 100 ? 'stress' : 'twin', closed })
      const expected = simulate({ ...defaultRun(), storm, closed })
      assert.equal(r.frames.length, expected.frames.length)
      for (const f of r.frames) {
        assert.deepEqual(f.water, expected.frames[f.i].water)
        near(f.water.area, closed ? domeArea : exposedArea)
        assert.equal(f.weather.sun, null)
        assert.equal(f.weather.humidity, null)
      }
      near(r.last.uncontained, expected.total.excess)
    }
  }
  const r = stormRun()
  near(localCapacity, 152.4)
  near(r.initialLocal, 19.2)
  near(r.last.uncontained, 67.6242520780052)
  near(stormRun({ event: 'may', fill: 100, reserve: 100 }).last.uncontained, 105.1109182807405)
  near(r.last.dirty, (2 * exposedArea) / 1000)
  near(r.last.local, localCapacity)
  assert.equal(r.firstSpill?.i, 238)
  near(r.totals.sent, 0)
})

test('P03.14 trial transfer is finite, conditional on power, and restricted to dry intervals', () => {
  const run = stormRun({ transfer: true })
  assert.deepEqual(transferPath.at(-1), [receiver.x, receiver.y, receiver.base + receiver.height])
  near(run.last.uncontained, 0)
  assert.ok(run.totals.sent > 90)
  for (const f of run.frames) {
    if (f.water.mm > 0) near(f.sent, 0)
    assert.ok(f.sent <= receiver.rate * dt)
  }
  near(stormRun({ transfer: true, receiverFill: 50 }).last.uncontained, 7.6242520780052)
  near(
    stormRun({ transfer: true, receiverFill: 100 }).last.uncontained,
    stormRun().last.uncontained,
  )
  near(
    stormRun({ transfer: true, fault: 'transfer' }).last.uncontained,
    stormRun().last.uncontained,
  )
  const loss = stormRun({ transfer: true, fault: 'outage' })
  near(loss.totals.sent + loss.totals.returned + loss.totals.reuse, 0)
  near(loss.last.uncontained, 69.43541542494198)
  assert.ok(loss.totals.unmet > 0)
  near(stormRun({ fault: 'recovery' }).totals.returned, 0)
  near(stormRun({ fault: 'reuse' }).totals.reuse, 0)
})

test('P03.14 keeps all stores in bounds and accounts for every litre including prior occupancy and spill', () => {
  for (const event of Object.keys(scenarios) as EventId[]) {
    for (const closed of [false, true]) {
      for (const fill of [0, 40, 100]) {
        const r = stormRun({
          event,
          closed,
          fill,
          reserve: fill,
          receiverFill: fill,
          transfer: true,
        })
        let excess = 0
        for (const f of r.frames) {
          const w = f.water
          for (const [v, max] of [
            [w.tank, capacity],
            [w.gallery, detention],
            [w.vault, bufferCapacity],
            [f.remote, remoteCapacity],
            [f.dirty, dirtyCapacity],
          ]) {
            assert.ok(v >= -1e-9 && v <= max + 1e-9)
          }
          assert.ok(f.uncontained >= excess - 1e-9)
          near(f.error, 0)
          near(f.total.gross, f.total.loss + f.total.harvest + f.total.diverted)
          near(
            f.total.harvest + r.initialLocal,
            f.local + f.total.reuse + f.total.sent + f.total.excess,
          )
          excess = f.uncontained
        }
      }
    }
  }
})

test('P03.14 export records start settings, clock, weather and a full water balance', () => {
  for (const event of ['stress', 'may'] as const) {
    const r = stormRun({ event, transfer: true, receiverFill: 50 })
    const rows = stormCSV(r)
      .split('\r\n')
      .map((l) => l.split(','))
    assert.equal(rows.length, 289)
    const header = rows[0]
    assert.equal(new Set(header).size, header.length)
    assert.ok(rows.every((row) => row.length === header.length))
    assert.equal(
      rows[1][header.indexOf('time_basis')],
      event === 'stress' ? 'P03.11 solar' : 'America/Manaus',
    )
    assert.equal(rows[1][header.indexOf('W2_start_pct')], '50')
    assert.equal(rows.at(-1)![header.indexOf('hour_end')], '48')
    near(Number(rows.at(-1)![header.indexOf('cumulative_uncontained_m3')]), r.last.uncontained)
  }
  for (const fill of [NaN, Infinity, -5, 110]) assert.throws(() => stormRun({ fill }), RangeError)
  assert.throws(() => stormRun({ event: 'unknown' as EventId }), RangeError)
})
