import { createCampus } from '@aesircodeworks/eco-campus'
import { lift, liftStops } from '@aesircodeworks/eco-campus/spatial'
const { layout } = createCampus()
type O = (typeof layout.obstacles)[0][number]
function overlap(a: O, b: O) {
  const d = (m: O, u: number, v: number) =>
    Math.abs(u * m.cos + v * m.sin) * m.dx + Math.abs(v * m.cos - u * m.sin) * m.dy
  let size = 1e6
  for (const m of [a, b])
    for (const [u, v] of [
      [m.cos, m.sin],
      [-m.sin, m.cos],
    ]) {
      const dist = Math.abs((a.x - b.x) * u + (a.y - b.y) * v)
      size = Math.min(size, d(a, u, v) + d(b, u, v) - dist)
    }
  return size
}
function show(o: O) {
  return (
    (o.owner || 'Wall') + ' ' + [o.x, o.y, o.dx * 2, o.dy * 2].map((n) => n.toFixed(2)).join(',')
  )
}
let count = 0
for (const [i, obs] of layout.obstacles.entries()) {
  if (liftStops[i]) layout.add(i, lift.x, 0, lift.w, lift.d)
  for (const [j, a] of obs.entries())
    for (const b of obs.slice(0, j)) {
      if (!a.owner && !b.owner) continue
      if (a.owner === b.owner && a.kind === 'fixed' && b.kind === 'fixed') continue
      const size = overlap(a, b)
      if (size > 0.001) {
        count++
        console.log(i, show(a), ' × ', show(b), size.toFixed(4))
      }
    }
}
console.log('Plan overlaps above 1 mm', count)
if (count) process.exitCode = 1
