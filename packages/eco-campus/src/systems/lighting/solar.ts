import { MathUtils } from 'three'
import { assertStep } from '../../core/validation.js'
import type { XYZ } from '../../core/site.js'

// EC-LOCAL directions. The illustrative clock is apparent solar time.
// Latitude and north are assumptions, independent of the device clock and location.
export const latitude = -23.5
const rad = Math.PI / 180
const phi = latitude * rad
export const seasons = { equinox: 0, june: 23.44, december: -23.44 }
export type Season = keyof typeof seasons
export function dayBounds(season: Season) {
  const span = Math.acos(-Math.tan(phi) * Math.tan(seasons[season] * rad)) / (15 * rad)
  return { sunrise: 12 - span, sunset: 12 + span }
}
export function solar(hour: number, season: Season) {
  const h = (hour - 12) * 15 * rad,
    dec = seasons[season] * rad
  const along = Math.cos(h) * Math.cos(dec)
  const east = -Math.sin(h) * Math.cos(dec)
  const north = Math.sin(dec) * Math.cos(phi) - along * Math.sin(phi)
  const up = Math.sin(dec) * Math.sin(phi) + along * Math.cos(phi)
  const altitude = Math.asin(MathUtils.clamp(up, -1, 1)) / rad
  const azimuth = (Math.atan2(east, north) / rad + 360) % 360
  const direction: XYZ = [east, north, up]
  const daylight = MathUtils.smoothstep(altitude, -8, 14)
  const beam = MathUtils.smoothstep(altitude, 0, 11)
  const automatic = 1 - MathUtils.smoothstep(altitude, -5, 7)
  return { direction, altitude, azimuth, daylight, beam, automatic }
}
export const clock = (hour: number) => {
  const minutes = Math.round(hour * 60)
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  )
}
export const circuits = {
  rooms: 'Interiors',
  tree: 'Tree & atrium',
  steps: 'Stairs',
  garden: 'Gardens',
  entry: 'Entrances & façade',
}
export type Circuit = keyof typeof circuits
export type Control = 'auto' | 'on' | 'off'
export function initialLight() {
  return {
    studio: true,
    hour: 8.5,
    season: 'equinox' as Season,
    shadows: true,
    path: false,
    exposure: false,
    control: 'auto' as Control,
    enabled: { rooms: true, tree: true, steps: true, garden: true, entry: true },
  }
}
export type Lighting = ReturnType<typeof initialLight>
export function lampStrength(s: Lighting, sun = solar(s.hour, s.season)) {
  if (s.studio || s.exposure || s.control === 'off') return 0
  return s.control === 'on' ? 1 : sun.automatic
}

// Presets ease toward the chosen solar time. Playback traverses one whole day
// including twilight. The caller advances only while the viewer is visible.
export function solarClock(s: Lighting) {
  let trip: { from: number; target: number; progress: number } | null = null
  let playing = false
  function stop() {
    playing = false
    trip = null
  }
  function seek(hour: number, ease = false) {
    stop()
    const target = MathUtils.clamp(hour, 4, 21)
    s.studio = false
    if (!ease || Math.abs(target - s.hour) < 0.01) s.hour = target
    else trip = { from: s.hour, target, progress: 0 }
  }
  function play() {
    if (playing) return stop()
    trip = null
    if (s.studio || s.hour >= 20.99) s.hour = 4
    s.studio = false
    playing = true
  }
  function tick(seconds: number) {
    assertStep(seconds)
    if (!playing && !trip) return false
    if (trip) {
      trip.progress += seconds / 1.4
      s.hour = MathUtils.lerp(trip.from, trip.target, MathUtils.smoothstep(trip.progress, 0, 1))
      if (trip.progress >= 1) {
        s.hour = trip.target
        trip = null
      }
    } else {
      s.hour = Math.min(21, s.hour + seconds * 0.6)
      if (s.hour >= 21) stop()
    }
    return true
  }
  return {
    seek,
    stop,
    play,
    tick,
    get playing() {
      return playing
    },
  }
}
