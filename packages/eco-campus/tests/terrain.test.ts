import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampus } from '../src/index.js'
import { site, domeY } from '../src/core/site.js'
import { Scene, Raycaster, Vector3 } from 'three'
import { expansionPlan as plan, journey, journeys, type ZoneId } from '../src/expansion/plan.js'
import {
  createTerrainSite,
  terrainJourneys,
  walkNetwork,
  nearest,
  stepOnDeck,
  levels,
  lanes,
  deckLevel,
  seasonalLevels,
} from '../src/terrain/index.js'

test('Terrain follows the MP-X01 register and the seasonal surfaces leave the deck and forest fixed', () => {
  const site = createTerrainSite(),
    scene = new Scene()
  scene.add(site.root)
  const { terrain, forest, footprints } = site
  assert.equal(footprints.size, 33)
  assert.equal(levels.C, 0)
  assert.ok(terrain.max > 18 && terrain.min < seasonalLevels.low)
  assert.ok(terrain.contours.children.length)
  assert.deepEqual(forest.counts, { canopy: 1224, palms: 496, understory: 4389 })
  assert.equal(terrain.water.position.z, seasonalLevels.high)
  const bed = terrain.heightAt(-36, -114)
  assert.throws(() => terrain.heightAt(NaN, 0), RangeError)
  assert.throws(() => terrain.heightAt(0, Infinity), RangeError)
  assert.ok(bed < seasonalLevels.low)
  terrain.season(false)
  assert.equal(terrain.water.position.z, seasonalLevels.low)
  assert.equal(terrain.heightAt(-36, -114), bed)
  for (const [key, node] of footprints) {
    const {
      rect: [a, b, c, d],
      zone,
    } = plan.footprints[key]
    const z = levels[zone as ZoneId]
    assert.ok(Math.abs(node.position.z + 0.18 - z) < 1e-6)
    assert.ok(terrain.heightAt((a + c) / 2, (b + d) / 2) < z)
  }
  for (const span of walkNetwork) {
    const [a, b, c, d] = span.vertices
    for (const [from, to] of [
      [a, d],
      [b, c],
      [span.a, span.b],
    ]) {
      for (let t = 0; t <= 1; t += 0.025) {
        const [x, y, z] = from.map((v, i) => v + (to[i] - v) * t)
        assert.ok(terrain.heightAt(x, y) < z, span.id + ' intersects terrain')
        assert.ok(z > seasonalLevels.high)
      }
    }
    assert.ok(Math.abs(span.grade) < 0.032)
  }
  site.dispose()
  assert.equal(scene.children.length, 0)
})

test('Freight needs x to distinguish the northern lane from the receiving ramp', () => {
  // @ts-expect-error A freight northing alone is ambiguous.
  assert.throws(() => deckLevel('freight', 60), RangeError)
  assert.equal(deckLevel('freight', 60, lanes.freight.x), 0)
  assert.equal(deckLevel('freight', 60, 230), deckLevel('S3', 60))
  assert.ok(deckLevel('S3', 60) > 0)
  assert.equal(deckLevel('visitor', -166), levels.A)
  assert.equal(deckLevel('resident', 153), levels.V)
  assert.equal(deckLevel('field', 0), levels.B)
})

test('Invalid terrain coordinates and degenerate journeys fail at the API boundary', () => {
  for (const n of [NaN, Infinity, -Infinity]) {
    assert.throws(() => deckLevel('field', n), RangeError)
    assert.throws(() => deckLevel('freight', 0, n), RangeError)
    assert.throws(() => nearest(walkNetwork[0], n, 0), RangeError)
    assert.throws(() => nearest(walkNetwork[0], 0, n), RangeError)
    assert.throws(() => journeys.visitor.at(n), RangeError)
    assert.throws(
      () =>
        journey({
          points: [
            [0, 0],
            [1, n],
          ],
        }),
      RangeError,
    )
    assert.throws(
      () =>
        journey({
          points: [
            [0, 0],
            [1, 1],
          ],
          arcLength: n,
        }),
      RangeError,
    )
  }
  assert.throws(() => journey(), RangeError)
  assert.throws(() => journey({ points: [[0, 0]] }), RangeError)
  assert.throws(
    () =>
      journey({
        points: [
          [1, 2],
          [1, 2],
        ],
      }),
    RangeError,
  )
  assert.throws(() => nearest({ ...walkNetwork[0], length: 0 }, 0, 0), RangeError)
  assert.throws(() => nearest({ ...walkNetwork[0], a: [0, 1, NaN] }, 0, 0), RangeError)
  assert.deepEqual(
    journey({
      points: [
        [1, 2],
        [1, 2],
        [1, 4],
      ],
    }).at(1),
    [1, 3],
  )
})

test('The plan, walking spans and shared journeys keep their original coordinates', () => {
  const freight = terrainJourneys.freight
  const start = freight.at(0)
  assert.equal(Reflect.set(plan.paths.S3.xy[0], '0', -20), false)
  assert.equal(Reflect.set(levels, 'A', -1), false)
  assert.equal(Reflect.set(walkNetwork[0].a, '2', 10), false)
  assert.equal(Reflect.set(walkNetwork[0].neighbors, '0', 100), false)
  assert.equal(Reflect.set(freight.points[0], '1', 0), false)
  assert.equal(Reflect.set(freight.distances, '0', 20), false)
  assert.equal(Reflect.set(journeys.visitor.points[0], '1', 0), false)
  assert.deepEqual(freight.at(0), start)
})

test('All four journeys can be walked continuously at deck height in both directions', () => {
  assert.equal(terrainJourneys.visitor, journeys.visitor)
  assert.equal(terrainJourneys.field, journeys.field)
  for (const [key, r] of Object.entries(terrainJourneys))
    for (const direction of [1, -1]) {
      const at = (d: number) => r.at(direction === 1 ? d : r.length - d)
      const [x, y] = at(0.1)
      let pose = {
        x,
        y,
        index: walkNetwork.findIndex((p) => nearest(p, x, y).distance < 1e-5),
        z: deckLevel(key, y, x),
      }
      assert.ok(pose.index >= 0)
      for (let i = 0.1; i < r.length + 0.2; i += 0.2) {
        const [u, v] = at(i)
        pose = stepOnDeck(pose.index, pose.x, pose.y, u - pose.x, v - pose.y)
        assert.ok(Math.hypot(u - pose.x, v - pose.y) < 1e-6, key + ' plan at ' + i)
        assert.ok(Math.abs(pose.z - deckLevel(key, v, u)) < 1e-6, key + ' grade at ' + i)
      }
    }
})

test('Village spurs and field station connect at junctions, while the north lanes stay separate', () => {
  const connected = (id: string) => {
    const todo = new Set([walkNetwork.findIndex((p) => p.id === id)])
    for (const i of todo)
      for (const j of walkNetwork[i].neighbors) {
        assert.ok(walkNetwork[j].neighbors.includes(i))
        todo.add(j)
      }
    return new Set(Array.from(todo, (i) => walkNetwork[i].id))
  }
  const village = connected('resident')
  assert.equal([...village].filter((k) => /^D/.test(k)).length, 17)
  assert.ok(!village.has('freight'))
  assert.ok(connected('T1').has('T2'))
  assert.ok(connected('freight').has('S9'))
  for (const key of ['resident', 'freight'] as const) {
    const { x, width } = lanes[key],
      r = terrainJourneys[key]
    assert.ok(Math.abs(x) + width / 2 <= plan.paths.J1.width_m / 2)
    for (let d = 0; d <= 60; d++)
      assert.ok(Math.hypot(r.at(r.length - d)[0] - x, r.at(r.length - d)[1] - 22 - d) < 1e-6)
    const index = walkNetwork.findIndex((p) => p.id === key && nearest(p, x, 49).distance < 0.001)
    const side = stepOnDeck(index, x, 49, -x * 4, 0)
    assert.ok(Math.abs(side.x - x) < width / 2)
    assert.equal(walkNetwork[side.index].id, key)
  }
  assert.throws(() => stepOnDeck(-1, 0, 0, 0, 0), RangeError)
  assert.throws(() => stepOnDeck(0, 0, 0, 0, 100), RangeError)
})

test('T1 and its off-centre walking positions follow one plane through every bend', () => {
  for (const [i, span] of walkNetwork.entries()) {
    if (span.id !== 'T1') continue
    for (const [x, y, z] of span.vertices) assert.equal(z, deckLevel('T1', y, x))
    const x = (span.a[0] + span.b[0]) / 2,
      y = (span.a[1] + span.b[1]) / 2
    const pos = stepOnDeck(
      i,
      x,
      y,
      (-0.8 * (span.b[1] - span.a[1])) / span.length,
      (0.8 * (span.b[0] - span.a[0])) / span.length,
    )
    assert.ok(Math.abs(pos.z - deckLevel('T1', pos.y, pos.x)) < 1e-6)
  }
})

test('MP-X02 opens both D01 sills while retaining the curb outside the portals and in P01', () => {
  const cast = (open: boolean) => {
    const campus = createCampus({}, { openDomeSills: open })
    campus.root.updateMatrixWorld(true)
    for (const sign of [1, -1]) {
      for (const x of [-2.35, -1.5, 0, 1, 2.35, 4]) {
        const y = domeY + sign * Math.sqrt((site.dome.radius - 0.18) ** 2 - x * x)
        const ray = new Raycaster(new Vector3(x, 0.5, -y), new Vector3(0, -1, 0), 0, 0.498)
        const expected = !open || Math.abs(x) > 3.18
        assert.equal(ray.intersectObject(campus.dome).length > 0, expected)
        assert.equal(ray.intersectObject(campus.ground).length > 0, expected)
      }
    }
    campus.dispose()
  }
  cast(true)
  cast(false)
})
