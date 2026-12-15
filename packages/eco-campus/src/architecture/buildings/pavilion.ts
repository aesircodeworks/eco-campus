import type { Group } from 'three'
import { type Allocation, polar } from '../../core/site.js'
import { each } from './furniture.js'
import {
  disc,
  skin,
  ring,
  clay,
  porcelain,
  screen,
  stone,
  glazing,
  shadow,
  steel,
  Batch,
} from '../../three/primitives.js'

export function pavilion(parent: Group, b: Allocation, style: 'posts' | 'fins' | 'rings') {
  const { x, y, radius: r, top_z: h } = b
  const batch = new Batch(parent)
  const roof = h - 0.67,
    base = 0.23
  disc(parent, stone, x, y, base, r, 0.32)
  disc(parent, glazing, x, y, roof, r - 1.14, roof - base)
  skin(parent, screen, x, y, base, r - 1.03, roof - base)
  disc(parent, shadow, x, y, roof, r - 0.35, 0.17)
  disc(parent, porcelain, x, y, h - 0.33, r, h - 0.33 - roof)
  const angle = Math.atan2(b.entry[1] - y, b.entry[0] - x)
  each(style === 'fins' ? 72 : 56, (a, i) => {
    const dir = a + angle
    batch.box(stone, ...polar(x, y, r - 1, dir), (base + roof) / 2, 0.15, 0.065, roof - base, dir)
    if (Math.cos(a) > 0.98) return
    if (style === 'fins')
      batch.box(clay, ...polar(x, y, r - 0.46, dir), roof / 2, 0.71, 0.135, roof, dir + 0.43)
    else if (i % 2 === 0) batch.post(clay, ...polar(x, y, r - 0.46, dir), 0, 0.134, roof)
  })
  batch.box(steel, ...polar(x, y, r - 1, angle), 1.61, 0.3, 3.26, 3.22, angle)
  batch.box(clay, ...polar(x, y, r - 0.69, angle), 3.28, 1.36, 3.65, 0.17, angle)
  ring(parent, porcelain, x, y, h, r - 0.07, 0.22, 0.35)
  const sky = r * (style === 'rings' ? 0.31 : 0.43)
  disc(parent, shadow, x, y, h - 0.31, sky, 0.04)
  disc(parent, glazing, x, y, h - 0.25, sky - 0.44, 0.08)
  ring(parent, porcelain, x, y, h, sky, 0.3, 0.35)
  each(16, (a) => batch.box(clay, ...polar(x, y, sky * 0.5, a), h - 0.18, sky, 0.11, 0.12, a))
  disc(parent, clay, x, y, h - 0.09, sky * 0.17, 0.12)
  if (style === 'fins')
    each(52, (a) =>
      batch.box(clay, ...polar(x, y, sky + 1.24, a), h - 0.21, 2.34, 0.32, 0.2, a + 0.26),
    )
  if (style === 'rings')
    for (const frac of [0.72, 0.76, 0.8]) ring(parent, stone, x, y, h - 0.27, r * frac, 0.11, 0.08)
  batch.finish()
}
