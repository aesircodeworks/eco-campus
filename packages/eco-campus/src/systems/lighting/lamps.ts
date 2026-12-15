import { beds, profile } from '../../landscape/gardens/beds.js'
import { entrances } from '../../interactions/doors/entrances.js'
import {
  facadeRadius,
  rise,
  stair,
  stairRadius,
  steps,
  stepAngle,
} from '../../spatial/collision/layout.js'
import { plates, polar, TAU, type Point } from '../../core/site.js'
import type { Circuit } from './solar.js'

export const pendants: Point[] = []
for (let j = 0; j < 24; j++) {
  const a = (j * TAU) / 24
  if (Math.cos(a) >= -0.925) pendants.push(polar(0, 0, 11.75, a))
}

export type Lamp = {
  floor: number
  circuit: Circuit
  kind: 'Pendant' | 'Downlight' | 'Grazing light' | 'Uplight' | 'Step' | 'Planter' | 'Canopy'
  x: number
  y: number
  z: number
  angle: number
  reach: number
}
// EC-LOCAL positions are also used for the luminaire register and the shader.
// Reach is a rendering cutoff in plan, independent of fixture dimensions.
export const lamps: Lamp[] = []
for (let i = 0; i < plates.length; i++) {
  const add = (
    kind: Lamp['kind'],
    circuit: Circuit,
    [x, y]: Point,
    h: number,
    reach: number,
    angle = 0,
  ) => lamps.push({ floor: i, circuit, kind, x, y, z: plates[i].z + h, angle, reach })
  if (i < 4) {
    for (const p of pendants) add('Pendant', 'rooms', p, 3.55, 4.5)
    for (let j = 0; j < 32; j++) {
      const a = ((j + 0.5) * TAU) / 32
      const r = facadeRadius(i, a)
      if (r > 15.4) add('Downlight', 'rooms', polar(0, 0, r - 2.15, a), 4.27, 4.6)
      if (j % 2 === 0) add('Grazing light', 'entry', polar(0, 0, r - 0.21, a), 4.27, 2.35, a)
    }
    for (let j = 0; j < steps; j++) {
      add(
        'Step',
        'steps',
        polar(0, 0, stairRadius, stepAngle(j)),
        ((j + 1) * rise) / steps - 0.064,
        0,
        stepAngle(j),
      )
    }
  }
  if (i === 0) {
    for (let j = 0; j < 10; j++)
      add('Uplight', 'tree', polar(0, 0, 5.35, (j * TAU) / 10), 0.29, 3.1, (j * TAU) / 10)
    for (const d of entrances.filter((d) => d.floor === 0)) {
      const reach = d.id === 'E01' ? 2.45 : 1.86
      for (let j = -2; j <= 2; j++)
        add('Canopy', 'entry', d.at((j * d.width) / 5, -reach), 3.11, 3.4, d.angle)
    }
  }
  for (const b of beds.filter((b) => b.floor === i)) {
    for (const t of [0.25, 0.5, 0.75]) {
      const { a, inner } = profile(b, t)
      add('Planter', 'garden', polar(0, 0, inner - (b.seat ? 0.49 : 0.02), a), 0.31, 2.2, a)
    }
  }
}
export const railRadii = [stair.inner + 0.14, stair.outer - 0.14]
