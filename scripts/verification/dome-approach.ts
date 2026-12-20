// Run independently of the interactive drawing. Build the occupied campus
// once so that the Dome study doesn't load a second campus on a phone.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import {
  createDestination,
  domeApproach,
  domeProbe,
  surfaces,
} from '../../packages/eco-campus/src/destination/index.js'
import { deckLevel } from '../../packages/eco-campus/src/terrain/network.js'
import {
  sweepIndex,
  type Limit,
} from '../../packages/eco-campus/src/architecture/buildings/B07/sweep.js'

const { outward, returning } = domeApproach('normal')
assert(outward && returning)
assert.deepEqual(outward.points, [...returning.points].reverse())
const campus = createDestination()
try {
  // The two scene roots convert EC-LOCAL to Three.js Y-up only for rendering.
  campus.focus([0, -72, 0], 120, true)
  campus.core.root.rotation.x = campus.layer.root.rotation.x = 0
  const spans = outward.indices.map((i) => surfaces[i])
  const bound = Math.max(...spans.map((s) => s.width)) / 2 + 0.05
  const index = sweepIndex(bound)
  const details = sweepIndex()
  const boxes = spans.map(({ a, b }) =>
    new Box3().setFromPoints([new Vector3(...a), new Vector3(...b)]).expandByScalar(bound),
  )
  const grade = (x: number, y: number) => deckLevel('T1', y, x)
  for (const [x, y, z] of outward.points) assert.ok(Math.abs(z - grade(x, y)) < 1e-6)
  index.add(campus.root, undefined, {
    // Invert the low band separately to find the highest point within
    // the actual probe, including deck transitions and raised paving trim.
    grade,
    gradeDetails: (name, tri) =>
      details.face(
        name,
        tri.map(([x, y, z]) => [x, y, 1 - z]),
      ),
    near: ({ min, max }) =>
      boxes.some(
        (b) => b.min.x <= max.x && b.max.x >= min.x && b.min.y <= max.y && b.max.y >= min.y,
      ),
  })
  const summary = new Map<string, { side: Limit; overhead: Limit | null }>()
  const floors = new Map<string, Limit>()
  for (const { id, a, b } of spans) {
    const floor = details.measure([a[0], a[1]], [b[0], b[1]], domeProbe.diameter / 2, 0).overhead
    if (floor && floor.distance < (floors.get(id)?.distance ?? 1)) floors.set(id, floor)
    const sweep = index.measure([a[0], a[1]], [b[0], b[1]], domeProbe.turn / 2, domeProbe.height)
    const row = summary.get(id) ?? sweep
    if (sweep.side.distance < row.side.distance) row.side = sweep.side
    if (sweep.overhead && (!row.overhead || sweep.overhead.distance < row.overhead.distance))
      row.overhead = sweep.overhead
    summary.set(id, row)
  }
  const mm = (v: number) => Math.round(v * 1000)
  const point = (p: number[]) => p.map((v) => Number(v.toFixed(2)))
  const evidence = Array.from(summary, ([path, { side, overhead }]) => {
    const f = floors.get(path)
    const lane = spans.filter((s) => s.id === path).reduce((a, b) => (a.width <= b.width ? a : b))
    const marked = lane.width <= side.distance * 2
    return {
      path,
      widthMm: mm(Math.min(side.distance * 2, lane.width)),
      widthLimit: marked ? 'Path edge' : side.component,
      at: point(marked ? lane.a.slice(0, 2) : side.at),
      overhead: overhead
        ? { mm: mm(overhead.distance), part: overhead.component, at: point(overhead.at) }
        : null,
      detail: f ? { mm: mm(1 - f.distance), part: f.component, at: point(f.obstacle) } : null,
    }
  })
  console.table(
    evidence.map(({ path, widthMm, overhead, detail }) => ({
      path,
      widthMm,
      overhead: overhead?.mm,
      detail: detail?.mm,
    })),
  )
  for (const [id, { side, overhead }] of summary) {
    assert.ok(2 * side.distance >= domeProbe.turn, id + ' turn blocked')
    assert.ok(!overhead || overhead.distance >= domeProbe.height, id + ' overhead conflict')
  }
  const file = new URL('../../apps/architectural-viewer/src/dome/approach.json', import.meta.url)
  if (process.argv.includes('--record'))
    writeFileSync(file, JSON.stringify(evidence, null, 2) + '\n')
  else assert.deepEqual(evidence, JSON.parse(readFileSync(file, 'utf8')))
} finally {
  campus.dispose()
}
