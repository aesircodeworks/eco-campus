import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Box3, BoxGeometry, Matrix4, Triangle, Vector3 } from 'three'
import { createCampus } from '../src/index.js'
import {
  annual,
  observation,
  occupancy,
  occupancyCSV,
  csv,
  coordinate,
  clashCSV,
  yearCSV,
} from '../src/coordination/index.js'
import {
  contact,
  surface,
  inReserve,
  segmentDistance,
  triangleDistance,
} from '../src/coordination/distance.js'
test('P03.15 · intersections, parallel runs, end caps and zero-length elbows', () => {
  const v = (...p: number[]) => new Vector3(...p),
    at = v()
  const face = new Triangle(v(), v(2, 0), v(0, 2))
  assert.equal(triangleDistance(v(0.1, 0.2, -1), v(0.1, 0.2, 1), face, at), 0)
  assert.equal(triangleDistance(v(0, 1, 1), v(0, 1, 1), face, at), 1)
  assert.equal(segmentDistance(v(), v(3), v(1, 1), v(4, 1), at), 1)
  assert.equal(segmentDistance(v(), v(3), v(5), v(8), at), 2)
  assert.equal(segmentDistance(v(1), v(1), v(), v(3), at), 0)
})
test('P03.15 · revisions isolate required openings and preserve baseline geometry', () => {
  const c = createCampus({ people: false }, { safetyStudy: true })
  const old = coordinate(c, false),
    revised = coordinate(c)
  const counts = (r: typeof old) =>
    ['Frame', 'Services', 'Opening', 'Junction', 'Roots'].map(
      (t) => r.findings.filter((f) => f.type === t).length,
    )
  assert.deepEqual(counts(old), [14, 55, 16, 10, 0])
  assert.deepEqual(counts(revised), [0, 0, 16, 10, 0])
  assert.equal(revised.runs.length, 243)
  assert.equal(revised.spaces.filter((v) => v.hits.length).length, 16)
  assert.ok(revised.slots.every((s) => s.gap !== null && s.gap > 0))
  assert.ok(revised.pads.every((p) => p.gap > 0))
  assert.ok(clashCSV(revised).includes('Shaft inspection'))
  c.services.runs.reverse()
  assert.deepEqual(counts(coordinate(c, false)), counts(old))
  assert.deepEqual(counts(coordinate(c)), counts(revised))
  c.services.runs.reverse()
  c.dispose()
})
test('P03.16 · staged entry restores the step-free approach and excludes RF', () => {
  const c = createCampus({ people: false }, { safetyStudy: true })
  const staged = occupancy(c, 0, 'staged', 0.9)
  assert.equal(staged.clear, staged.zones.length)
  assert.equal(occupancy(c, 0, 'arrival', 0.9).clear, 0)
  const cart = occupancy(c, 0, 'cart', 0.5),
    pulled = occupancy(c, 2, 'pulled', 0.5),
    empty = occupancy(c, 2, 'empty', 0.5),
    roof = occupancy(c, 4, 'seated', 0.9)
  assert.ok(roof.restricted)
  assert.equal(cart.moving.length, 1)
  assert.ok(pulled.seats.length > 0)
  assert.equal(empty.seats.length, 0)
  const output = occupancyCSV([cart, pulled, empty, roof])
  for (const layout of ['cart', 'pulled', 'empty'])
    assert.ok(output.includes(',' + layout + ',0.5,'))
  assert.match(output, /Roof by stairs only/)
  assert.throws(() => occupancy(c, 4, 'empty', 1))
  c.dispose()
})
test('P03.17 · complete leap year, missing observations, water and energy residuals', () => {
  const a = annual(),
    b = annual({ auto: false, zeroGapRain: true })
  assert.equal(a.total.hours, 8784)
  assert.equal(a.total.gaps, 82)
  assert.equal(a.monthly[1].hours, 696)
  assert.ok(Math.abs(a.waterError) < 1e-6 && Math.abs(a.energyError) < 1e-6)
  assert.ok(b.total.grid > a.total.grid)
  assert.ok(Math.abs(b.total.rain - a.total.measuredRain) < 0.001)
  assert.equal(yearCSV([a, b]).split('\n').length, 27)
  const rows = yearCSV([a]).split('\n')
  assert.match(rows[0], /mean_temperature_C,mean_humidity_pct/)
  assert.equal(+rows.at(-1)!.split(',').at(-2)!, +(a.total.temperature / 8784).toFixed(5))
  const gap = observation(43)
  assert.ok(gap.imputed)
  assert.equal(gap.index, 19)
  assert.deepEqual(gap, { ...observation(19), imputed: true })
  assert.throws(() => observation(8784))
  assert.throws(() => annual({ wind: 3 }))
})

test('solid containment includes overlapping volumes and fully enclosed maintenance boxes', () => {
  const parts = [new BoxGeometry(4, 4, 4), new BoxGeometry(4, 4, 4).translate(0, 0, 1)]
  const merged = mergeGeometries(parts)
  const mesh = surface(merged, 0)
  parts.forEach((p) => p.dispose())
  merged.dispose()
  const at = new Vector3()
  assert.equal(contact(mesh, at, new Vector3(0.2, 0, 0), 0.01)?.distance, 0)
  const reserve = new Box3(new Vector3(-0.1, -0.1, -0.1), new Vector3(0.1, 0.1, 0.1))
  assert.ok(inReserve(mesh, reserve, reserve, new Matrix4()))
  const far = reserve.clone().translate(new Vector3(6, 0, 0))
  assert.equal(inReserve(mesh, far, far, new Matrix4()), false)
})
test('CSV fields preserve commas, line breaks and quotes', () => {
  assert.equal(csv([['a,b', 'a"b', 'a\nb', null, 1.2]]), '"a,b","a""b","a\nb",,1.2')
})
