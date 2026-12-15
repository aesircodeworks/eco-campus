import { Raycaster, Vector3 } from 'three'
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '../src/index.js'
import { site, plates, type Point } from '../src/core/site.js'
import {
  reviewSafety,
  westLink,
  west,
  length,
  approach,
  gates,
  threshold,
  floorField,
  probes,
  foot,
  head,
  lobby,
} from '../src/safety/index.js'
import { terrainJourneys } from '../src/terrain/network.js'
import { stair, steps, rise } from '../src/spatial/collision/layout.js'
import type { Portal } from '../src/physics/index.js'

const campus = createCampus({}, { omit: ['groves', 'pavilions', 'people', 'dome'] })
const doorFractions = () => Array.from(campus.doors.values(), (door) => door.fraction)
const original = doorFractions()
const audit = reviewSafety(campus)
after(() => campus.dispose())
function crosses(line: Point[], door: Portal, r: number) {
  const c = Math.cos(door.yaw),
    s = Math.sin(door.yaw)
  return line.slice(1).some(([x, y], i) => {
    const [u, v] = line[i]
    const t = ((door.center.y - v) * c - (door.center.x - u) * s) / ((y - v) * c - (x - u) * s)
    return (
      t >= 0 &&
      t <= 1 &&
      Math.abs((u + (x - u) * t - door.center.x) * c + (v + (y - v) * t - door.center.y) * s) + r <=
        door.width / 2
    )
  })
}
test('Both ground approaches pick up the final MP-X02 span, without changing controller states', () => {
  for (const gate of gates) {
    const route = approach(gate)
    assert.deepEqual(route.at(-1), threshold(gate))
    assert.deepEqual(
      route[1],
      terrainJourneys[gate === 'E01' ? 'visitor' : 'resident'].points.at(-1),
    )
  }
  assert.equal(campus.elevator.stop, 0)
  assert.equal(campus.elevator.door, 0)
  assert.deepEqual(doorFractions(), original)
})

test('All 140 egress traces descend the east stair and pass through the selected doorway', () => {
  const fields = audit.levels.map((l) =>
    floorField(campus.layout, l.floor, 12, campus.physics.portals).profile(probes.walking),
  )
  assert.equal(campus.layout.zones.length, 70)
  for (const zone of campus.layout.zones)
    for (const gate of gates) {
      const route = audit.evacuation(zone, gate)
      assert.equal(route.courses.length, zone.floor + 1)
      assert.ok(route.distance)
      let total = 0
      for (const [i, { leg, floor }] of route.courses.entries()) {
        assert.equal(floor, zone.floor - i)
        assert.equal(leg.why, '')
        assert.deepEqual(leg.line[0], i ? foot : zone.eye)
        assert.deepEqual(leg.line.at(-1), floor ? head : threshold(gate))
        for (let k = 1; k < leg.line.length; k++) {
          const a = leg.line[k - 1],
            b = leg.line[k]
          assert.ok(fields[floor].segment(a, b))
          total += Math.hypot(a[0] - b[0], a[1] - b[1])
        }
        if (floor) total += audit.flights[floor - 1].travel
        else
          assert.ok(
            crosses(
              leg.line,
              campus.physics.portals.find((d) => d.id === gate)!,
              probes.walking / 2,
            ),
          )
      }
      assert.ok(Math.abs(total - route.distance) < 1e-6)
    }
})
test('Routine paths connect via the lift through L03 only. RF has no step-free route', () => {
  assert.equal(audit.levels.filter((l) => l.board).length, 4)
  for (const l of audit.levels) {
    if (l.floor < 4) {
      assert.ok(l.board?.fits && l.board.turn.fits)
      assert.equal(l.board.portal.width, 1.24)
    } else assert.equal(l.board, undefined)
    for (const { zone } of l.zones)
      for (const gate of gates) {
        const a = audit.access(zone, gate)
        assert.equal(a.connected, l.floor < 4)
        assert.equal(a.courses.length, l.floor === 4 ? 0 : l.floor ? 2 : 1)
        if (!a.connected) continue
        assert.ok(
          crosses(
            a.courses[0].leg.line,
            campus.physics.portals.find((d) => d.id === gate)!,
            probes.rolling / 2,
          ),
        )
        if (l.floor) {
          assert.deepEqual(a.courses[0].leg.line.at(-1), lobby)
          assert.deepEqual(a.courses[1].leg.line[0], lobby)
        }
        assert.deepEqual(a.courses.at(-1)!.leg.line.at(-1), zone.eye)
      }
  }
})
test('Point turns and opposed approach rectangles identify the six actual clearance conflicts', () => {
  const tight = audit.levels.flatMap((l) => l.zones.filter((z) => !z.turn.fits))
  assert.deepEqual(
    tight.map((t) => t.zone.title),
    ['East terrace', 'Materials', 'Studio storage', 'Archive', 'Records storage'],
  )
  assert.ok(
    tight.every((t) => t.turn.obstacle.startsWith('furniture') && t.turn.diameter < probes.turn),
  )
  const doors = audit.levels.flatMap((l) => l.doors)
  assert.equal(doors.length, 24)
  assert.deepEqual(
    doors.filter((d) => !d.fits).map((d) => d.portal.id),
    ['D21'],
  )
  const patches = doors.find((d) => !d.fits)!.patches
  assert.ok(patches[0].fits)
  assert.equal(patches[1].obstacle, 'planting at Design studio 2')
})
test('Headroom probes cover both sides and middle of every tread and all four landings', () => {
  assert.equal(audit.flights.length, 4)
  for (const f of audit.flights) {
    assert.equal(f.samples.length, 9 * steps)
    assert.ok(f.samples.every((p) => p.fits))
    assert.ok(f.width < stair.outer - stair.inner && f.width > f.landing)
    assert.ok(Math.abs(f.landing - 4 * f.going) < 1e-8)
    assert.ok(f.travel > rise)
    assert.equal(plates[f.floor + 1].z - plates[f.floor].z, rise)
  }
})
test('Obstructing a threshold or lift lobby breaks affected routes without inventing a straight line', () => {
  const saved = campus.layout.obstacles[0].length
  try {
    campus.layout.add(0, ...threshold('E01'), 1, 1)
    campus.layout.add(0, ...lobby, 0.6, 0.6)
    const review = reviewSafety(campus)
    const z = review.levels[1].zones[0].zone
    assert.equal(review.evacuation(z, 'E01').distance, null)
    assert.deepEqual(review.evacuation(z, 'E01').courses.at(-1)!.leg.line, [])
    assert.ok(review.evacuation(z, 'E08').distance)
    assert.equal(review.access(z, 'E08').connected, false)
    assert.equal(review.levels[0].board?.fits, false)
  } finally {
    campus.layout.obstacles[0].length = saved
  }
})

const option = createCampus(
  {},
  { safetyStudy: true, omit: ['groves', 'dome', 'pavilions', 'people'] },
)
const revised = reviewSafety(option)
after(() => option.dispose())
test('Six physical revisions keep the original 70 viewpoints and every original accessible approach', () => {
  assert.deepEqual(
    option.layout.zones.map((z) => z.eye),
    campus.layout.zones.map((z) => z.eye),
  )
  const changed = revised.levels.flatMap((l) => l.zones.filter((z) => !z.atEye.fits))
  assert.deepEqual(
    changed.map((z) => z.zone.title),
    ['Materials', 'Archive'],
  )
  for (const item of changed) {
    assert.ok(item.approachFits)
    assert.ok(Math.abs(length([item.zone.eye, item.turn.center]) - 0.48) < 1e-8)
    const before = floorField(campus.layout, item.zone.floor, 12, campus.physics.portals)
    assert.ok(before.clear(...item.turn.center) < probes.turn / 2)
  }
  for (const l of revised.levels) {
    assert.ok(l.doors.every((d) => d.patches.length === 2 && d.patches.every((p) => p.fits)))
    assert.ok(l.zones.every((p) => p.turn.fits && p.turn.diameter >= probes.turn))
    assert.ok(l.floor === 4 ? !l.board : l.board?.fits && l.board.turn.fits)
    for (const { zone } of l.zones)
      for (const g of gates) {
        assert.equal(revised.access(zone, g).connected, l.floor < 4)
        const east = revised.evacuation(zone, g)
        assert.ok(
          east.distance &&
            crosses(
              east.courses.at(-1)!.leg.line,
              option.physics.portals.find((d) => d.id === g)!,
              probes.walking / 2,
            ),
        )
      }
  }
  assert.equal(revised.levels.flatMap((l) => l.doors).length, 24)
})
test('Each west route leaves its floor once and follows a continuous independent descent to the P05 centreline', () => {
  let count = 0
  assert.ok(
    site.paths.P05.points.some((p) => p[0] === west.discharge[0] && p[1] === west.discharge[1]),
  )
  for (const l of revised.levels) {
    if (!l.floor) {
      assert.equal(revised.westExit(l.zones[0].zone), null)
      continue
    }
    assert.ok(l.linkOpen)
    const link = westLink(l.floor)
    assert.ok(option.levels[l.floor].getObjectByName('West bridge'))
    assert.ok(option.levels[l.floor - 1].getObjectByName('Return stair'))
    assert.equal(l.link!.line.length, 5)
    assert.ok(link.x < -15)
    const field = floorField(option.layout, l.floor, 12, option.physics.portals)
    const body = field.profile(probes.rolling)
    for (const { zone } of l.zones) {
      const result = revised.westExit(zone)!
      assert.ok(result.distance)
      assert.deepEqual(result.bridge[0], zone.eye)
      const thresholdIndex = result.bridge.findIndex(([x, y]) => x === link.x && y === link.y)
      assert.ok(thresholdIndex > 0)
      for (let k = 1; k <= thresholdIndex; k++)
        assert.ok(body.segment(result.bridge[k - 1], result.bridge[k]))
      assert.equal(result.runs.length, l.floor)
      let previous = [...result.bridge.at(-1)!, l.plate.z]
      let distance = length(result.bridge)
      for (const [j, run] of result.runs.entries()) {
        assert.deepEqual(run[0], previous)
        assert.ok(run.every((p) => p[0] < -27))
        assert.equal(run[0][2] - run.at(-1)![2], rise)
        assert.equal(run[0][2], plates[l.floor - j].z)
        previous = run.at(-1)!
        distance += length(run)
      }
      assert.deepEqual(previous, [...west.discharge, 0])
      assert.ok(Math.abs(distance - result.distance) < 1e-6)
      count++
    }
  }
  assert.equal(count, 58)
})
test('Eight assistance bays stay off the stair travel line and have separate turning and call positions', () => {
  for (const l of revised.levels.slice(1)) {
    assert.ok(l.bayEast?.fits)
    const level = option.levels[l.floor]
    assert.ok(level.getObjectByName('West assistance bay'))
    assert.ok(level.getObjectByName('East assistance bay'))
    const field = floorField(option.layout, l.floor, 12, option.physics.portals)
    const body = field.profile(probes.rolling)
    for (const { zone } of l.zones) {
      for (const side of ['east', 'west'] as const) {
        const route = l.toBay(zone, side)!
        assert.ok(route.distance)
        assert.deepEqual(route.route[0], zone.eye)
        assert.deepEqual(route.route.at(-1), route.turn)
        assert.equal(route.turn[1] + 1.25, route.bay[1])
        assert.ok(route.bay[1] - probes.width / 2 > route.turn[1] + probes.turn / 2)
        if (side === 'east') {
          assert.ok(field.clear(...route.bay) === 0)
          for (let k = 1; k < route.route.length; k++)
            assert.ok(body.segment(route.route[k - 1], route.route[k]))
        } else {
          assert.ok(route.bay[1] - 0.4 > west.axis + west.width / 2)
          assert.ok(route.turn[1] + 0.75 < route.bay[1] - 0.4)
        }
      }
    }
  }
})
test('Closing either stair approach removes its own trace while the alternative remains available', () => {
  const obs = option.layout.obstacles[3],
    saved = obs.length
  const zone = option.layout.zones.find((z) => z.title === 'Meeting room 1')!
  try {
    option.layout.add(3, ...head, 1, 1)
    const noEast = reviewSafety(option)
    assert.equal(noEast.evacuation(zone, 'E01').distance, null)
    assert.equal(noEast.evacuation(zone, 'E08').distance, null)
    assert.ok(noEast.westExit(zone)?.distance)
    obs.length = saved
    option.layout.add(3, ...westLink(3).inside, 1, 1)
    const noWest = reviewSafety(option)
    assert.equal(noWest.westExit(zone)?.distance, null)
    assert.equal(noWest.levels[3].toBay(zone, 'west')?.distance, null)
    assert.ok(noWest.evacuation(zone, 'E01').distance)
    assert.ok(noWest.levels[3].toBay(zone, 'east')?.distance)
  } finally {
    obs.length = saved
  }
})

test('Rendered west switchbacks, landings and bridges support their traces with headroom at sampled positions', () => {
  option.root.updateMatrixWorld(true)
  const targets = option.levels.flatMap((l) => [
    l.getObjectByName('West egress')!,
    ...l.children.filter((c) => c.name === 'Bridge edge guards' || c.name.startsWith('Plate ')),
  ])
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, probes.headroom + 0.08)
  function check(x: number, y: number, z: number) {
    ray.ray.origin.set(x, z + probes.headroom, -y)
    const hit = ray.intersectObjects(targets, true)[0]
    assert.ok(
      hit && Math.abs(hit.point.y - z) < 0.03,
      JSON.stringify({ x, y, z, hit: hit?.point.y }),
    )
  }
  for (const l of revised.levels.slice(1)) {
    const points = l.link!.line
    for (let j = 1; j < points.length; j++) {
      const [x, y] = points[j - 1],
        [u, v] = points[j]
      const count = Math.ceil(Math.hypot(u - x, v - y) / 0.25)
      for (let k = 0; k <= count; k++)
        check(x + ((u - x) * k) / count, y + ((v - y) * k) / count, l.plate.z)
    }
    const { near, far, south, north, risers, going } = west
    for (const [run, y] of [south, north].entries()) {
      for (let k = 0; k < risers; k++) {
        const x =
          (run ? far : near) + (run ? 1 : -1) * (k * going + (k === risers - 1 ? 0.06 : going / 2))
        const z = l.plate.z - rise + (run * rise) / 2 + ((k + 1) * rise) / (risers * 2)
        for (const dy of [-0.45, 0, 0.45]) check(x, y + dy, z)
      }
    }
    check(near + 1, west.axis, l.plate.z)
    check(far - 1, west.axis, l.plate.z - rise / 2)
  }
})
