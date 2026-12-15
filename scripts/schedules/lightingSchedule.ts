import { resolve } from 'node:path'
import { lamps } from '@aesircodeworks/eco-campus/systems/lighting'
import { plates } from '@aesircodeworks/eco-campus/core'
import {
  circuits,
  clock,
  dayBounds,
  latitude,
  seasons,
  solar,
  type Season,
} from '@aesircodeworks/eco-campus/systems/lighting'
import { writeCSV } from './csv'

const output = resolve(process.argv[2] || 'dist')
const round = (v: number) => Number(v.toFixed(4))
writeCSV(output, 'Lighting', [
  ['ID', 'Level', 'Group', 'Type', 'East X (m)', 'North Y (m)', 'Elevation Z (m)', 'Scope'],
  ...lamps.map((l, i) => [
    'LT-' + String(i + 1).padStart(3, '0'),
    plates[l.floor].id,
    circuits[l.circuit],
    l.kind,
    round(l.x),
    round(l.y),
    round(l.z),
    'Concept point',
  ]),
])
writeCSV(output, 'Sun-Path', [
  [
    'Period',
    'Reference latitude (°)',
    'Declination (°)',
    'Solar time',
    'Sunrise',
    'Sunset',
    'Azimuth from project north (°)',
    'Altitude (°)',
    'East',
    'North',
    'Up',
    'Automatic lighting (%)',
    'Scope',
  ],
  ...(Object.keys(seasons) as Season[]).flatMap((period) => {
    const bounds = dayBounds(period)
    return Array.from({ length: 69 }, (_, i) => {
      const h = 4 + i * 0.25
      const sun = solar(h, period)
      return [
        period,
        latitude,
        seasons[period],
        clock(h),
        clock(bounds.sunrise),
        clock(bounds.sunset),
        round(sun.azimuth),
        round(sun.altitude),
        ...sun.direction.map(round),
        round(sun.automatic * 100),
        'Illustrative solar time',
      ]
    })
  }),
])
