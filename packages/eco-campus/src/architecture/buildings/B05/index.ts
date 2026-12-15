import type * as T from 'three'
import { site, polar } from '../../../core/site.js'
import { Batch, bench, clay, stone, porcelain, disc, ring } from '../../../three/primitives.js'
import { each, table } from '../furniture.js'

export function workDeck(parent: T.Group) {
  const { x, y, radius: r } = site.allocations.B05
  disc(parent, bench, x, y, 0, r, 0.14)
  const batch = new Batch(parent)
  for (let j = -19; j <= 19; j++) {
    const len = Math.sqrt(r * r - (j * 0.5) ** 2) * 2
    batch.box(stone, x + j * 0.5, y, 0.002, 0.022, len, 0.012)
  }
  ring(parent, porcelain, x, y, 0.18, r, 0.3, 0.18)
  ring(parent, clay, x, y, 0.82, 4.8, 1.56, 0.16)
  ring(parent, stone, x, y, 0.66, 4.3, 0.34, 0.66)
  disc(parent, stone, x, y, 0.31, 2.42, 0.28)
  each(22, (a) => batch.post(clay, ...polar(x, y, 5.33, a), 0, 0.32, 0.48))
  each(6, (a, i) => {
    if (i !== 0) table(batch, ...polar(x, y, 7.72, a), 0.02)
  })
  batch.finish()
}
