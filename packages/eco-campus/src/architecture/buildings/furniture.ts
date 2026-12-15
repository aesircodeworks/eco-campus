import { Batch, clay, shadow, bench } from '../../three/primitives.js'
import { TAU, polar } from '../../core/site.js'

export function each(count: number, draw: (angle: number, index: number) => void) {
  for (let i = 0; i < count; i++) draw((i * TAU) / count, i)
}

export function table(batch: Batch, x: number, y: number, z: number) {
  batch.post(shadow, x, y, z, 0.09, 0.7)
  batch.post(clay, x, y, z + 0.7, 0.69, 0.08)
  each(4, (a) => {
    const [u, v] = polar(x, y, 1, a)
    batch.box(bench, u, v, z + 0.25, 0.44, 0.46, 0.48, a)
    batch.box(clay, u + 0.2 * Math.cos(a), v + 0.2 * Math.sin(a), z + 0.65, 0.07, 0.46, 0.44, a)
  })
}
