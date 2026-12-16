import type { Campus } from '../index.js'
import { plates, type XYZ } from '../core/site.js'
import { lift, type Obstacle } from '../spatial/collision/layout.js'
import { shafts } from '../systems/plumbing/shafts.js'
import { boards } from '../systems/electrical/schedule.js'
export type Reserve = {
  id: string
  name: string
  at: XYZ
  size: XYZ
  angle: number
  floor: number
  hits: string[]
}
// Separating-axis test for the plan footprint of a standing work area.
// Furniture heights are incomplete, so use the whole footprint conservatively.
export function overlap(a: Obstacle, b: Obstacle) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const extent = (p: Obstacle, c: number, s: number) =>
    p.dx * Math.abs(p.cos * c + p.sin * s) + p.dy * Math.abs(p.cos * s - p.sin * c)
  return [
    [a.cos, a.sin],
    [-a.sin, a.cos],
    [b.cos, b.sin],
    [-b.sin, b.cos],
  ].every(([c, s]) => Math.abs(dx * c + dy * s) < extent(a, c, s) + extent(b, c, s) - 1e-5)
}
export function access(c: Campus) {
  const result: Reserve[] = []
  function add(floor: number, id: string, name: string, at: XYZ, size: XYZ, angle: number) {
    const [x, y] = at
    const rect: Obstacle = {
      x,
      y,
      dx: size[0] / 2,
      dy: size[1] / 2,
      cos: Math.cos(angle),
      sin: Math.sin(angle),
      kind: 'fixed',
    }
    const hits = [
      ...new Set(
        c.layout.obstacles[floor].filter((o) => overlap(o, rect)).map((o) => o.owner ?? o.kind),
      ),
    ]
    result.push({ id, name, floor, at, size, angle, hits })
  }
  for (let i = 0; i < 4; i++) {
    for (const s of shafts) {
      add(
        i,
        s.id + '-' + plates[i].id,
        'Shaft inspection',
        [...s.at(0, -0.86), plates[i].z + 1.05],
        [0.85, 1, 2.1],
        s.turn,
      )
    }
    add(
      i,
      'Lift-' + plates[i].id,
      'Landing controls',
      [lift.x + lift.w / 2 + 0.68, 0, plates[i].z + 1.05],
      [0.9, 1.1, 2.1],
      0,
    )
  }
  for (const board of boards)
    for (const emergency of [false, true]) {
      const [x, y] = emergency ? board.emergencyAt : board.at
      const a = Math.atan2(y, x)
      add(
        board.floor,
        emergency ? board.essential : board.id,
        'Board access',
        [x - 0.65 * Math.cos(a), y - 0.65 * Math.sin(a), plates[board.floor].z + 1.05],
        [1, 0.9, 2.1],
        a,
      )
    }
  result.push({
    id: 'Pit',
    floor: 0,
    name: 'Lift pit trial',
    at: [lift.x, 0, -0.6],
    size: [lift.w - 0.44, lift.d - 0.44, 1.2],
    angle: 0,
    hits: [],
  })
  result.push({
    id: 'Head',
    floor: 3,
    name: 'Lift headroom trial',
    at: [lift.x, 0, 17.15],
    size: [lift.w - 0.44, lift.d - 0.44, 4.3],
    angle: 0,
    hits: [],
  })
  return result
}
