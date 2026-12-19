import { Matrix4, Mesh, Raycaster, type Object3D, Vector3 } from 'three'
import { auditAssociations } from './associations.js'
import { probeForum } from './forum.js'
import { exteriorRecords } from '../../src/navigation/register.js'
import { campus } from '../../src/campus.js'
import { placeModel } from '../../src/destination/model.js'
import {
  facilityIdentities,
  spatialIdentities,
  levelIdentities,
  levelsForFacility,
  type SpatialIdentity,
} from '../../src/core/identities.js'
import { components, evidence, crosses, type Component } from './geometry.js'
import { viewDistanceToleranceM, type Plane } from '../../src/view/index.js'

const ranks = ['Site', 'Zone', 'Facility', 'Level', 'Space', 'Subspace']
export const tolerancesM = [1e-7, viewDistanceToleranceM, 1e-5]
const plane = (axis: 'x' | 'z', offset: number): Plane => ({
  normal: axis === 'x' ? [1, 0, 0] : [0, 0, 1],
  offset,
})
const widths = (a: Component, axis: 'x' | 'z') => a[axis][1] - a[axis][0]

// Probe a physical component interior and graze the outermost face of that
// component at fixed metric depths. The planes do not move with the tolerance.
function sweep(parts: Component[], axis: 'x' | 'z') {
  const widest = parts.reduce((a, b) => (widths(a, axis) >= widths(b, axis) ? a : b))
  const [lo, hi] = widest[axis]
  const middle = plane(axis, (lo + hi) / 2)
  const depthsM = [-1e-6, 0, 5e-7, 2e-6, 2e-5]
  return {
    middle: middle.offset,
    spanM: hi - lo,
    through: tolerancesM.map((t) => crosses(parts, middle, t)),
    grazing: depthsM.map((depthM) => ({
      depthM,
      passes: tolerancesM.map((t) => crosses([widest], plane(axis, hi - depthM), t)),
    })),
  }
}
type Index = Map<string, Component[]>
const add = (index: Index, id: string, items: Component[]) => {
  const list = index.get(id) ?? []
  for (const item of items) list.push(item)
  index.set(id, list)
}

function describe(e: SpatialIdentity, index: Index, independent: Set<string>) {
  const parts = index.get(e.identifier) ?? []
  const address = e.spatialAddress
  const rank = ranks[address.length - 1]
  const entry = {
    rank,
    code: e.referenceCode,
    identifier: e.identifier,
    name: e.name,
    components: parts.length,
  }
  if (!parts.length) return { ...entry, status: 'unverified' as const }
  const g = evidence(parts, viewDistanceToleranceM)
  const level = levelIdentities[address[3]]
  const cutZ = (level?.elevationM ?? 0) + 1.2
  let minX = Infinity,
    maxX = -Infinity
  for (const part of parts) {
    minX = Math.min(minX, part.x[0])
    maxX = Math.max(maxX, part.x[1])
  }
  const sectionX = (minX + maxX) / 2
  const levels = rank === 'Facility' ? levelsForFacility(e.identifier) : []
  const exploded =
    levels.length < 2
      ? 'inapplicable'
      : levels.every((l) => independent.has(l.identifier))
        ? 'verified'
        : 'unverified'
  return {
    ...entry,
    status: 'measured' as const,
    footprint: g.footprint!,
    silhouette: [0, 90, 180, 270].map((a) => g.silhouette!(a)),
    cutZ,
    cut: tolerancesM.map((t) => crosses(parts, plane('z', cutZ), t)),
    sectionX,
    section: tolerancesM.map((t) => crosses(parts, plane('x', sectionX), t)),
    x: sweep(parts, 'x'),
    z: sweep(parts, 'z'),
    exploded,
  }
}

export function scan() {
  const index: Index = new Map(),
    independent = new Set<string>()
  let forum: ReturnType<typeof probeForum> | undefined
  let meshes = 0,
    faces = 0,
    componentCount = 0
  // A coordinate match is a separate diagnostic. A point never assigns
  // the containing triangle (which can span several rooms) to that Entity.
  const contacts = new Map<string, number>()
  function sample(facility: string, a: Vector3, b: Vector3, c: Vector3) {
    const levels = levelsForFacility(facility)
    const z = (a.z + b.z + c.z) / 3
    if (!levels.some((l) => Math.abs(l.elevationM - z) <= 1e-5)) return
    // Include the interior of large, shared floor triangles.
    const steps = Math.min(
      24,
      Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 1.5)),
    )
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < steps - i; j++) {
        const s = (i + 1 / 3) / steps,
          t = (j + 1 / 3) / steps
        const x = a.x + (b.x - a.x) * s + (c.x - a.x) * t,
          y = a.y + (b.y - a.y) * s + (c.y - a.y) * t
        const height = a.z + (b.z - a.z) * s + (c.z - a.z) * t
        for (const l of levels) {
          const error = Math.abs(height - l.elevationM)
          if (error > 1e-5) continue
          const address = core.spatial.locate({ x, y, z: l.elevationM }).spatialAddress
          if (address?.[3] !== l.identifier) continue
          for (const id of address) contacts.set(id, Math.min(error, contacts.get(id) ?? Infinity))
        }
      }
  }
  // Traverse the actual EC-LOCAL children. Skip the core's display-only
  // Y-up root rotation, proxy massing, studio, stencil clones and study overlays.
  function collect(node: Object3D, parentMatrix: Matrix4, inherited?: SpatialIdentity) {
    node.updateMatrix()
    const matrix = new Matrix4().multiplyMatrices(parentMatrix, node.matrix)
    const tag = node.userData.spatialAddress as string[] | undefined
    const entity = tag ? spatialIdentities[tag.at(-1)!] : inherited
    if (tag && (!entity || entity.spatialAddress.join('/') !== tag.join('/')))
      throw Error('Invalid mesh tag ' + node.name)
    if (node instanceof Mesh && entity && entity.spatialAddress.length >= 3) {
      const facility = entity.spatialAddress[2]
      const panel =
        node.name.startsWith('Floor slab ') || node.name.startsWith('Threshold ECO-SPC-')
      const inspect =
        panel ||
        entity.spatialAddress.length <= 4 ||
        (entity.spatialAddress.length === 5 && facilityIdentities[facility].legacyKey !== 'B01')
      const items = components(
        node,
        matrix,
        inspect
          ? (a, b, c) => {
              if (panel) audit.surface(node, entity, a, b, c)
              sample(facility, a, b, c)
            }
          : undefined,
      )
      audit.instances(entity, items)
      if (items.length) {
        meshes++
        componentCount += items.length
        for (const part of items) faces += part.faces
        // Ancestors include descendant geometry. Never give every Space its
        // parent's triangles or treat a list of selectable IDs as ownership.
        for (const id of entity.spatialAddress) add(index, id, items)
      }
    }
    for (const child of node.children) collect(child, matrix, entity)
  }
  const core = campus(
    { people: false },
    { safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'] },
  )
  const audit = auditAssociations((p) => core.spatial.locate(p))
  try {
    for (const level of core.levels) {
      collect(level, new Matrix4())
      const id = level.userData.levelIdentifier
      if (index.get(id)?.length && level.position.z === levelIdentities[id].elevationM)
        independent.add(id)
    }
    const atrium = core.root.getObjectByName('atrium')
    if (atrium) collect(atrium, new Matrix4())
    // Shared paving sits outside the individual Facility model. Probe the
    // registered exterior Targets against its real upper face in Three.js.
    const paving = core.ground.getObjectByName('United paving')!
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
    for (const p of exteriorRecords.points) {
      const hit = core.spatial.locate(p.target)
      if (!hit.spatialAddress?.includes(p.containingIdentifier)) continue
      ray.ray.origin.set(p.target.x, p.target.z + 1, -p.target.y)
      const face = ray.intersectObject(paving, false)[0]
      if (!face) continue
      const distance = Math.abs(face.point.y - p.target.z)
      if (distance <= 1e-5)
        for (const id of hit.spatialAddress)
          contacts.set(id, Math.min(distance, contacts.get(id) ?? Infinity))
    }
    const before = core.levels.map((l) => l.position.z)
    core.sync(
      'exploded',
      { dome: false, trees: true, people: false, labels: false, furniture: true, facade: true },
      1,
    )
    core.levels.forEach((l, i) => {
      if (l.position.z !== before[i] + 8 * i) throw Error('Unexpected Level separation')
    })
    for (const facility of Object.values(facilityIdentities)) {
      if (facility.legacyKey === 'B01') continue
      const model = placeModel(facility.identifier, { roof: true, detail: true, wet: false })
      try {
        collect(model.root, new Matrix4())
        if (facility.legacyKey === 'B06') {
          forum = probeForum(model.root)
          for (const l of forum.levels)
            if (index.get(l.identifier)?.length) independent.add(l.identifier)
        }
      } finally {
        model.dispose()
      }
    }
  } finally {
    core.dispose()
  }
  const rows = Object.values(spatialIdentities).map((e) => ({
    ...describe(e, index, independent),
    assignmentSampled: audit.confirmed.has(e.identifier),
    minContactDistanceM: contacts.get(e.identifier) ?? null,
  }))
  const measured = rows.filter((r) => r.status === 'measured')
  const byRank = ranks.map((rank) => {
    const samples = measured.filter((r) => r.rank === rank)
    const total = rows.filter((r) => r.rank === rank).length
    return {
      rank,
      total,
      measured: samples.length,
      unverified: total - samples.length,
      footprint: samples.filter((r) => r.footprint).length,
      silhouettes: [0, 1, 2, 3].map((i) => samples.filter((r) => r.silhouette[i]).length),
      cut: tolerancesM.map((_, i) => samples.filter((r) => r.cut[i]).length),
      section: tolerancesM.map((_, i) => samples.filter((r) => r.section[i]).length),
    }
  })
  const positive = (series: boolean[][]) =>
    tolerancesM.map((_, i) => series.filter((row) => row[i]).length)
  const sweeps = measured.flatMap((r) => [r.x, r.z])
  const contactOnly = rows.filter(
    (r) => r.status === 'unverified' && r.minContactDistanceM !== null,
  )
  const summary = {
    approvedDistanceToleranceM: viewDistanceToleranceM,
    tolerancesM,
    contactOnly: tolerancesM.map(
      (t) => contactOnly.filter((r) => r.minContactDistanceM! <= t).length,
    ),
    associations: audit.report(),
    meshes,
    faces,
    componentCount,
    entities: rows.length,
    byRank,
    measured: measured.length,
    unverified: rows.filter((r) => r.status === 'unverified').map((r) => r.code),
    standardCuts: positive(measured.map((r) => r.cut)),
    standardSections: positive(measured.map((r) => r.section)),
    through: positive(sweeps.map((s) => s.through)),
    grazing: sweeps[0].grazing.map(({ depthM }, j) => ({
      depthM,
      passes: positive(sweeps.map((s) => s.grazing[j].passes)),
    })),
    changedStandard: measured
      .filter((r) => r.cut[0] !== r.cut[2] || r.section[0] !== r.section[2])
      .map((r) => r.code),
    changedInteriors: measured
      .filter((r) => r.x.through[0] !== r.x.through[2] || r.z.through[0] !== r.z.through[2])
      .map((r) => r.code),
    forum,
    multilevel: measured
      .filter((r) => r.exploded !== 'inapplicable')
      .map((r) => [r.code, r.exploded]),
  }
  return { summary, rows }
}
