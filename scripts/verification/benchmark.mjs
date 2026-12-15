import { createCampus } from '@aesircodeworks/eco-campus'
const measure = (name, options, focus) => {
  const start = performance.now()
  const c = createCampus({}, options)
  const buildMs = performance.now() - start
  const at = name === 'indoor' ? { x: 0, y: -17, z: 0 } : c.spawns.get('south-entrance').position
  const samples = []
  for (let frame = 0; frame < 150; frame++) {
    const t = performance.now()
    if (focus) c.rendering.focus(at, focus)
    c.update(1 / 60)
    c.root.updateMatrixWorld()
    if (frame >= 30) samples.push(performance.now() - t)
  }
  samples.sort((a, b) => a - b)
  const row = {
    name,
    buildMs: Math.round(buildMs),
    cpuP95ms: +samples[Math.ceil(samples.length * 0.95) - 1].toFixed(3),
    ...c.rendering.stats(),
  }
  c.dispose()
  return row
}
console.table([
  measure('full', {}),
  measure('near entrance', { distantMassing: true }, { detailDistance: 15, floorRadius: 1 }),
  measure('indoor', { omit: ['pavilions', 'groves', 'people', 'dome'] }, { floorRadius: 0 }),
])
