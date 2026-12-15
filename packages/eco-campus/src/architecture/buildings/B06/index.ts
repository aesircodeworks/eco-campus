import type * as T from 'three'
import { forum, bowl, stepSize, stepCount, stepRise, polar } from '../../../core/site.js'
import { Batch, shadow, clay, stone, porcelain, disc, ring } from '../../../three/primitives.js'
import { each } from '../furniture.js'

export function amphitheatre(parent: T.Group) {
  const { x, y, radius: r } = forum
  disc(parent, clay, x, y, bowl.z, bowl.radius, 0.3)
  ring(parent, stone, x, y, bowl.z + 0.015, bowl.radius - 0.52, 0.08, 0.02)
  const batch = new Batch(parent)
  for (let j = 0; j < stepCount; j++) {
    const radius = r - stepSize * j,
      z = -j * stepRise
    ring(parent, j % 2 === 0 ? porcelain : clay, x, y, z, radius, stepSize, stepRise + 0.05)
    ring(parent, stone, x, y, z - 0.08, radius - stepSize + 0.03, 0.04, 0.14)
    each(24, (a) =>
      batch.box(
        shadow,
        ...polar(x, y, radius - stepSize / 2, a),
        z + 0.004,
        stepSize,
        0.031,
        0.008,
        a,
      ),
    )
  }
  ring(parent, clay, x, y, bowl.rim_z, r, 0.15, 0.09)
  batch.finish()
}
