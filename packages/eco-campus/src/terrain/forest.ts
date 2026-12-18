import * as T from 'three'
import { seeded } from '../core/site.js'
import { group, matte } from '../three/primitives.js'
import { expansionPlan as plan } from '../expansion/plan.js'
import { kit } from '../expansion/architecture.js'
import { clearance, seasonalLevels } from './landform.js'
import { walkNetwork } from './network.js'
import { projectOnSpan } from './projection.js'

// Folded and arched fronds use one shared geometry at both palm and understory scales.
function leaf() {
  const points: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= 7; i++) {
    const t = i / 7,
      half = 0.14 * Math.sin(t * Math.PI) ** 0.75,
      z = t * (1.28 - 1.52 * t)
    points.push(t, -half, z - half * 0.58, t, 0, z, t, half, z - half * 0.58)
    if (i)
      for (let j = 0; j < 2; j++) {
        const p = (i - 1) * 3 + j
        indices.push(p, p + 3, p + 1, p + 1, p + 3, p + 4)
      }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}
type Plot = { x: number; y: number; z: number; r: number }
export function rainforest(
  parent: T.Group,
  batch: ReturnType<typeof kit>,
  heightAt: (x: number, y: number) => number,
) {
  const random = seeded(22035)
  const tall = group(parent, 'Upper canopy'),
    levels = group(parent, 'Understory and palms')
  const hardwood = batch(tall),
    low = batch(levels)
  const field = Object.values(plan.footprints)
  const matrix = new T.Object3D()
  const leaves: T.Matrix4[] = [],
    tints: number[] = []
  const plots: Plot[] = []
  let palms = 0,
    ferns = 0
  const [a, b, c, d] = plan.frame.extent_xy
  function clear(x: number, y: number, r: number) {
    if (
      x - r < a ||
      x + r > c ||
      y - r < b ||
      y + r > d ||
      clearance(x, y, plan.zones.C.rect) < r + 1 ||
      clearance(x, y, plan.zones.A.rect) < r ||
      field.some((p) => clearance(x, y, p.rect) < r + 1)
    )
      return false
    if (
      walkNetwork.some(
        (s) => s.id !== 'visitor' && projectOnSpan(s, x, y).distance < r + s.width / 2 + 0.8,
      )
    )
      return false
    return true
  }
  function spray(x: number, y: number, z: number, size: number, palm: boolean) {
    const n = palm ? 10 : 6
    const turn = random() * Math.PI * 2
    for (let i = 0; i < n; i++) {
      const len = (0.66 + random() * 0.33) * size
      matrix.position.set(x, y, z)
      matrix.scale.set(len, len * (palm ? 1 : 1.45), len)
      matrix.rotation.set(
        (random() - 0.5) * 0.5,
        palm ? -0.2 + random() * 0.35 : -0.42 - random() * 0.4,
        turn + 2.4 * i,
        'ZYX',
      )
      matrix.updateMatrix()
      leaves.push(matrix.matrix.clone())
      tints.push(i % 2 ? 0xd7ded3 : 0xf2f3eb)
    }
  }
  function plant(x: number, y: number, z: number, r: number) {
    const h = r * (1.9 + random() * 1.85)
    const tint = [0xd9dfd3, 0xf6f6ed, 0xe8ebe2, 0xf0eee3][Math.floor(random() * 4)]
    const yaw = random() * 6.28
    hardwood.add('trunk', 0xc0bfb2, x, y, z + h * 0.45 - 0.45, r * 0.14, r * 0.14, h * 0.94 + 1)
    const spread = 0.45 + random() * 0.16
    hardwood.add('crown', tint, x, y, z + h, 0.72 * r, 0.65 * r, r * (0.32 + random() * 0.47), yaw)
    for (let j = 0; j < 4; j++) {
      const angle = yaw + (Math.PI * j) / 2
      const dx = Math.cos(angle),
        dy = Math.sin(angle)
      const breadth = r * (0.42 + random() * 0.18)
      hardwood.add(
        'crown',
        tint,
        x + r * 0.43 * dx,
        y + r * 0.43 * dy,
        z + h - r * (0.12 + random() * 0.56),
        breadth,
        r * 0.45,
        r * spread,
        angle,
        random() * 0.25,
      )
      hardwood.add(
        'trunk',
        0xc5c4b7,
        x + r * 0.21 * dx,
        y + r * 0.21 * dy,
        z + h - r * 0.68,
        r * 0.075,
        r * 0.085,
        1.04 * r,
        angle,
        0,
        0.48,
      )
      if (r > 5)
        hardwood.add(
          'trunk',
          0xc9c7b9,
          x + dx * r * 0.13,
          y + dy * r * 0.13,
          z + r * 0.16,
          r * 0.14,
          r * 0.062,
          r * 0.76,
          angle,
          0,
          -0.56,
        )
    }
    plots.push({ x, y, z, r })
  }
  // Rejection sampling keeps regular planting grids out of the forest. Larger trees are placed first.
  for (let i = 0; i < 5800; i++) {
    const x = a + random() * (c - a),
      y = b + random() * (d - b)
    const r = i < 1350 ? 5.1 + random() * 4.1 : 2.5 + random() * 3
    const z = heightAt(x, y)
    if (z < seasonalLevels.high + 0.28 || !clear(x, y, r * 1.1)) continue
    if (plots.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < (0.83 * (p.r + r)) ** 2)) continue
    plant(x, y, z, r)
  }
  for (let i = 0; i < 7200; i++) {
    const x = a + random() * (c - a),
      y = b + random() * (d - b),
      z = heightAt(x, y)
    const palm = i < 800,
      r = palm ? 2.6 + random() * 2 : 1.1 + random() * 1.55
    if (z < seasonalLevels.high + 0.12 || !clear(x, y, r)) continue
    if (palm) {
      const h = r * (2.4 + random() * 1.3)
      low.add('trunk', 0xc5c2b7, x, y, z + h / 2 - 0.22, 0.48, 0.48, h + 0.55)
      spray(x, y, z + h, r, true)
      palms++
    } else {
      if (i % 3) low.add('crown', 0xd3dbcd, x, y, z + 0.2, r, r * 0.7, r * 0.63, random() * 6)
      else spray(x, y, z, r, false)
      ferns++
    }
  }
  hardwood.finish()
  low.finish()
  const m = matte(0xffffff)
  m.side = T.DoubleSide
  const foliage = new T.InstancedMesh(leaf(), m, leaves.length)
  leaves.forEach((mat, i) => {
    foliage.setMatrixAt(i, mat)
    foliage.setColorAt(i, new T.Color(tints[i]))
  })
  foliage.castShadow = foliage.receiveShadow = true
  levels.add(foliage)
  return { tall, levels, counts: { canopy: plots.length, palms, understory: ferns } }
}
