// Run independently of the interactive drawing. Build the occupied campus
// once so that the Dome study doesn't load a second campus on a phone.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import {
  createDestination,
  domeApproach,
  domeProbe,
} from '../../packages/eco-campus/src/destination/index.js'
import { deckLevel } from '../../packages/eco-campus/src/terrain/network.js'
import type { XYZ } from '../../packages/eco-campus/src/core/site.js'
import {
  sweepIndex,
  type Limit,
} from '../../packages/eco-campus/src/architecture/buildings/B07/sweep.js'

// A collision-free probe can cross a hole. Independently test the top
// face at grade across the full turning width, including both thresholds.
function floorSupport() {
  const cells = new Map<string, XYZ[][]>()
  function add(tri: XYZ[]) {
    const [a, b, c] = tri
    if ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) <= 1e-10) return
    const [x, y] = [0, 1].map((i) => tri.map((p) => p[i]))
    for (let i = Math.floor(Math.min(...x) - 0.001); i <= Math.floor(Math.max(...x) + 0.001); i++)
      for (
        let j = Math.floor(Math.min(...y) - 0.001);
        j <= Math.floor(Math.max(...y) + 0.001);
        j++
      ) {
        const key = i + ',' + j
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key)!.push(tri)
      }
  }
  function top(x: number, y: number) {
    let high = -Infinity
    for (const [a, b, c] of cells.get(Math.floor(x) + ',' + Math.floor(y)) ?? []) {
      const u = b[0] - a[0],
        v = b[1] - a[1],
        s = c[0] - a[0],
        t = c[1] - a[1],
        det = u * t - s * v
      const m = ((x - a[0]) * t - (y - a[1]) * s) / det,
        n = ((y - a[1]) * u - (x - a[0]) * v) / det
      if (m >= -1e-5 && n >= -1e-5 && m + n <= 1.00001)
        high = Math.max(high, a[2] * (1 - m - n) + b[2] * m + c[2] * n)
    }
    return high
  }
  return { add, top }
}

const { outward, returning } = domeApproach('normal')
assert(outward && returning)
assert.deepEqual(outward.points, [...returning.points].reverse())
const alternate = domeApproach('closed').returning
assert(alternate && !alternate.paths.includes('P12'))
const campus = createDestination()
try {
  // The two scene roots convert EC-LOCAL to Three.js Y-up only for rendering.
  campus.focus([0, -72, 0], 120, true)
  campus.core.root.rotation.x = campus.layer.root.rotation.x = 0
  const spans = [...outward.spans, ...alternate.spans.filter((s) => s.id === 'Garden exit')]
  const bound = Math.max(...spans.map((s) => s.width)) / 2 + 0.05
  const index = sweepIndex(bound)
  const details = sweepIndex()
  const boxes = spans.map(({ a, b }) =>
    new Box3().setFromPoints([new Vector3(...a), new Vector3(...b)]).expandByScalar(bound),
  )
  const grade = (x: number, y: number) => deckLevel('T1', y, x)
  for (const [x, y, z] of [...outward.points, ...alternate.points])
    assert.ok(Math.abs(z - grade(x, y)) < 1e-6)
  const floorFaces = floorSupport()
  index.add(campus.root, undefined, {
    // Invert the low band separately to find the highest point within
    // the actual probe, including deck transitions and raised paving trim.
    grade,
    floorFace: floorFaces.add,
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
  const deviations = new Map<string, number>()
  for (const { id, a, b } of spans) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      length = Math.hypot(dx, dy)
    const count = Math.ceil(length / 0.05)
    for (let i = 0; i <= count; i++)
      for (const offset of [-0.8, -0.45, 0, 0.45, 0.8]) {
        const x = a[0] + (dx * i) / count - (dy * offset) / length,
          y = a[1] + (dy * i) / count + (dx * offset) / length
        const z = floorFaces.top(x, y)
        assert.ok(Math.abs(z) < 0.001, id + ' floor at ' + [x, y] + ' deviation ' + z)
        deviations.set(id, Math.max(deviations.get(id) ?? 0, Math.abs(z)))
      }
    const floor = details.measure([a[0], a[1]], [b[0], b[1]], domeProbe.turn / 2, 0).overhead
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
      gradeErrorMm: mm(deviations.get(path)!),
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
    assert.ok(
      !floors.has(id) || floors.get(id)!.distance > 0.999,
      id + ' raised finish ' + JSON.stringify(floors.get(id)),
    )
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
