import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clock,
  dayBounds,
  initialLight,
  lampStrength,
  solar,
  solarClock,
} from '@aesircodeworks/eco-campus/systems/lighting'
import { world } from '@aesircodeworks/eco-campus/three'
import { plates } from '@aesircodeworks/eco-campus/core'
import { lampGrid } from '@aesircodeworks/eco-campus/systems/lighting'
import { lamps, pendants } from '@aesircodeworks/eco-campus/systems/lighting'
import { beds } from '@aesircodeworks/eco-campus/landscape'
import { steps, facadeRadius } from '@aesircodeworks/eco-campus/spatial'
import { shadowContext } from '../src/rendering/daylight'
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'

function near(value: number, expected: number, tolerance = 1e-6) {
  assert(Math.abs(value - expected) < tolerance, value + ' vs ' + expected)
}
test('Equinox solar time respects EC-LOCAL east, north and up', () => {
  const morning = solar(6, 'equinox')
  const noon = solar(12, 'equinox')
  near(morning.azimuth, 90)
  near(morning.altitude, 0)
  near(world(...morning.direction).x, 1)
  near(noon.altitude, 66.5)
  near(noon.azimuth, 0)
  assert(world(...noon.direction).z < 0)
  near(solar(18, 'equinox').azimuth, 270)
  assert(solar(20, 'equinox').altitude < 0)
  assert.equal(clock(17.85), '17:51')
})

test('Solstice arcs intersect the horizon and remain symmetric about solar noon', () => {
  for (const season of ['june', 'equinox', 'december'] as const) {
    const { sunrise, sunset } = dayBounds(season)
    near(sunrise + sunset, 24)
    near(solar(sunrise, season).altitude, 0)
    near(solar(sunset, season).altitude, 0)
    for (let t = 4; t < 12; t += 0.25) {
      const am = solar(t, season),
        pm = solar(24 - t, season)
      near(am.altitude, pm.altitude)
      near(am.direction[0], -pm.direction[0])
      near(Math.hypot(...am.direction), 1)
    }
  }
  assert(dayBounds('june').sunrise > 6 && dayBounds('december').sunrise < 6)
  assert(solar(12, 'december').altitude > solar(12, 'june').altitude)
})
test('Lighting presets, scrub, pause, restart and end stops are deterministic', () => {
  const s = initialLight()
  const t = solarClock(s)
  t.seek(20, true)
  t.tick(0.7)
  assert(s.hour > 8.5 && s.hour < 20)
  t.seek(11.5)
  assert(!t.tick(0.1))
  near(s.hour, 11.5)
  t.play()
  t.tick(0.5)
  near(s.hour, 11.8)
  t.play()
  assert(!t.playing)
  assert(!t.tick(2))
  t.play()
  t.tick(40)
  near(s.hour, 21)
  assert(!t.playing)
  t.play()
  near(s.hour, 4)
  t.seek(22)
  near(s.hour, 21)
})
test('Automatic lighting follows dusk. Studio and exposure suppress electric light', () => {
  const s = initialLight()
  s.hour = 20
  near(lampStrength(s), 0)
  s.studio = false
  near(lampStrength(s), 1)
  s.hour = 18
  assert(lampStrength(s) > 0 && lampStrength(s) < 1)
  s.hour = 12
  near(lampStrength(s), 0)
  s.control = 'on'
  near(lampStrength(s), 1)
  s.exposure = true
  near(lampStrength(s), 0)
  s.exposure = false
  s.control = 'off'
  s.hour = 20
  near(lampStrength(s), 0)
})
test('Fittings follow the original plates, pendant grid, stair flights and all 38 beds', () => {
  const count = (kind: string) => lamps.filter((l) => l.kind === kind).length
  assert.equal(count('Step'), 4 * steps)
  assert.equal(count('Planter'), beds.length * 3)
  assert.equal(count('Pendant'), pendants.length * 4)
  for (const l of lamps) {
    const plate = plates[l.floor]
    const [x, y] = plate.center
    assert(l.z >= plate.z && l.z < plate.z + 5)
    if (l.kind !== 'Canopy') assert(Math.hypot(l.x - x, l.y - y) < plate.radius)
    if (l.kind === 'Downlight')
      assert(Math.hypot(l.x, l.y) < facadeRadius(l.floor, Math.atan2(l.y, l.x)))
    if (l.floor === 4) assert.equal(l.circuit, 'garden')
  }
})
test('All non-linear light sources are indexed at their floor without dropping overlapping lights', () => {
  const { map, slots } = lampGrid()
  const data = map.image.data
  assert(data instanceof Float32Array, 'Lamp grid must have floating-point texture data')
  assert(slots > 0 && map.image.width <= 2048)
  for (const l of lamps.filter((l) => l.reach > 0)) {
    const index = ((Math.floor(l.y) + 32 + l.floor * 64) * 64 + Math.floor(l.x) + 32) * slots * 4
    assert(
      Array.from({ length: slots }, (_, i) => index + 4 * i).some(
        (i) => Math.hypot(data[i] - l.x, data[i + 1] - l.y, data[i + 2] - l.z) < 1e-4,
      ),
      l.kind,
    )
  }
})
test('Full crown, physical screens and upper floor plates cast in sections and never remain visible', () => {
  const model = createCampus()
  const render = shadowContext(model)
  for (const mode of ['landscape', 'orbit', 'plan'] as const) {
    model.sync(mode, normalLayers, 0, 1)
    const before: boolean[] = []
    model.root.traverse((o) => before.push(o.visible))
    assert(!model.tree.visible && !model.levels[4].visible)
    render(mode, () => {
      assert(model.tree.visible)
      assert(model.levels.every((l) => l.visible))
      assert(!model.root.getObjectByName('trunk-section')!.visible)
      assert(model.levels[1].getObjectByName('overhead')!.visible)
      assert(model.levels[1].getObjectByName('shades')!.visible)
    })
    assert.throws(
      () =>
        render(mode, () => {
          throw Error('interrupted')
        }),
      /interrupted/,
    )
    const after: boolean[] = []
    model.root.traverse((o) => after.push(o.visible))
    assert.deepEqual(after, before)
  }
})
