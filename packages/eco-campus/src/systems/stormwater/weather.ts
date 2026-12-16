import { expansionPlan } from '../../expansion/plan.js'
import { defaultRun, dt, weather } from '../climate/climate.js'
import { hourly } from './hourly.js'

export const reference = expansionPlan.frame.fictional_reference
export const normals = expansionPlan.regional_climate
export const station = {
  id: 'A101',
  name: 'Manaus',
  latitude: -3.10333333,
  longitude: -60.01638888,
  elevation: 61.25,
  source: 'https://doi.org/10.5281/zenodo.14925215',
  credit: 'INMET · I. Possantti & R. Barbedo · CC BY 4.0',
  utcOffset: -4,
}
export const scenarios = {
  april: '11–12 Apr 2024 · Wet',
  august: '1–2 Aug 2024 · Dry',
  may: '6–7 May 2024 · Heavy rain',
  twin: 'Two 60 mm storms',
  stress: 'Two 100 mm storms',
}
export type EventId = keyof typeof scenarios

// NOAA fractional-year approximation for a civil clock in Manaus.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
const rad = Math.PI / 180
export function siteSun(date: string, hours: number) {
  const midnight = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(midnight) || !Number.isFinite(hours))
    throw new RangeError('Invalid local date or time')
  const year = new Date(midnight + hours * 3600000).getUTCFullYear()
  const jan = Date.UTC(year, 0, 1)
  const days = (Date.UTC(year + 1, 0, 1) - jan) / 86400000
  const g = ((2 * Math.PI) / days) * ((midnight - jan) / 86400000 + (hours - 12) / 24)
  const { cos, sin } = Math
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * cos(g) -
      0.032077 * sin(g) -
      0.014615 * cos(2 * g) -
      0.040849 * sin(2 * g))
  const dec =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g)
  const h = (hours * 15 + reference.longitude_deg - 15 * station.utcOffset + eq / 4 - 180) * rad
  const lat = reference.latitude_deg * rad
  const east = -cos(dec) * sin(h),
    north = sin(dec) * cos(lat) - cos(dec) * cos(h) * sin(lat)
  const up = sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h)
  const azimuth = (Math.atan2(east, north) / rad + 360) % 360
  const bearing = (azimuth - reference.project_north_clockwise_from_true_deg + 360) % 360
  return { altitude: Math.asin(Math.max(-1, Math.min(1, up))) / rad, azimuth, bearing }
}
export function conditions(id: EventId, t: number) {
  if (!Number.isFinite(t) || t < 0 || t >= 48) throw new RangeError('Time outside the 48 hour run')
  if (id === 'stress' || id === 'twin') {
    const w = weather(t, { ...defaultRun(), storm: id === 'stress' ? 100 : 60 })
    return {
      date: null,
      sampleEnd: null,
      h: w.h,
      rate: w.rate,
      temperature: w.temperature,
      humidity: null,
      speed: w.speed,
      bearing: w.bearing,
      sun: null,
    }
  }
  // The measurement at 01:00 describes the preceding hour's accumulated rain.
  // No interpolation of hourly extremes. Temperature, humidity and wind are end samples.
  if (!Object.hasOwn(hourly, id)) throw new RangeError('Unknown weather event')
  const source = hourly[id],
    [rate, temperature, humidity, speed, bearing] = source.rows[Math.floor(t)]
  return {
    date: source.date,
    sampleEnd:
      new Date(Date.parse(source.date + 'T00:00:00Z') + (Math.floor(t) + 1) * 3600000)
        .toISOString()
        .slice(0, 16) + '-04:00',
    h: t % 24,
    rate,
    temperature,
    humidity,
    speed,
    bearing,
    sun: siteSun(source.date, t + dt),
  }
}
