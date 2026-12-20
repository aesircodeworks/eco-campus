import { tagSite } from '../three/facility.js'
import * as T from 'three'
import { union } from 'polyclip-ts'
import { floorMesh, type Ring } from '../architecture/outlines.js'
import { polar, TAU } from '../core/site.js'
import { group } from '../three/primitives.js'
import { retainResources } from '../three/resources.js'
import { expansionPlan as plan, type FootprintId, type ZoneId } from '../expansion/plan.js'
import { building, kit } from '../expansion/architecture.js'
import { walkNetwork, levels, nearest, deckLevel } from './network.js'
import { surface } from './landform.js'
import { rainforest } from './forest.js'
export * from './network.js'
export { seasonalLevels } from './landform.js'

type Builder = ReturnType<typeof kit>
const ivory = 0xfffefa,
  limestone = 0xebe9e1,
  alloy = 0xb2bfba
// T1 lies on a single north-sloping plane, including the turns. Pitching
// individual boards along each span made their edges disagree at the bends.
function arrivalDeck(paths: T.Group) {
  const flights = walkNetwork.filter((s) => s.id === 'T1')
  const strips = flights.map((s) => [s.vertices.map(([x, y]): [number, number] => [x, y])])
  for (const { b, width } of flights.slice(0, -1))
    strips.push([
      Array.from({ length: 32 }, (_, i) => polar(b[0], b[1], width / 2, (TAU * i) / 32)),
    ])
  const grade = (x: number, y: number) => deckLevel('T1', y, x)
  function surface(name: string, outline: Ring[][], level: (x: number, y: number) => number) {
    const slab = floorMesh(paths, outline, ivory, 0.25)
    slab.name = name
    const p = slab.geometry.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + level(p.getX(i), p.getY(i)))
    slab.geometry.computeVertexNormals()
  }
  surface('T1 / continuous deck', union(strips[0], ...strips.slice(1)), grade)

  // T2 starts on the T1 centreline. Start its physical floor at the
  // outside edge instead. Fade the crossfall to zero over the next 2 m,
  // keeping the spur centreline at its registered 0.82 m.
  const spur = walkNetwork.find((s) => s.id === 'T2')!
  const [x, y, z] = spur.a
  const join = x - flights[0].width / 2,
    flat = join - 2
  const panels: Ring[][] = []
  for (const dy of [-spur.width / 2, spur.width / 2])
    panels.push([
      [
        [join, y],
        [join, y + dy],
        [flat, y + dy],
        [flat, y],
      ],
    ])
  surface('T2 / transition', panels, (u, v) => (u === join ? grade(u, v) : z))
  surface(
    'T2 / level deck',
    [
      [
        [
          [flat, y - spur.width / 2],
          [flat, y + spur.width / 2],
          [spur.b[0], y + spur.width / 2],
          [spur.b[0], y - spur.width / 2],
        ],
      ],
    ],
    () => z,
  )
}
function boardwalks(root: T.Group, batch: Builder, heightAt: (x: number, y: number) => number) {
  const paths = group(root, 'Decks, landings and rails'),
    canopies = group(root, 'Covered walks')
  const deck = batch(paths),
    roof = batch(canopies)
  arrivalDeck(paths)
  const circulation = group(root, 'Circulation study')
  const strips: number[] = [],
    tints: number[] = []
  const points = new Set<string>()
  for (const span of walkNetwork) {
    const { id, a, b, length, grade, width, vertices, access } = span
    const cart = access === 'Service',
      north = id === 'resident' || id === 'freight'
    const yaw = Math.atan2(b[1] - a[1], b[0] - a[0]),
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      pitch = -Math.atan(grade)
    const cover = ['R1', 'T1', 'T2', 'A3'].includes(id)
    const tint = new T.Color(
      cart ? 0xb77440 : access === 'Hosted' ? 0x49778b : access === 'Public' ? 0x246c57 : 0x488487,
    )
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z] = vertices[i]
      strips.push(x, y, z + 0.054)
      tints.push(tint.r, tint.g, tint.b)
    }
    if (id === 'visitor') continue
    function beam(
      target: typeof deck,
      colour: number,
      station: number,
      offset: number,
      dz: number,
      l: number,
      w: number,
      h: number,
      sloped = false,
    ) {
      target.box(
        colour,
        a[0] + cs * station - sn * offset,
        a[1] + sn * station + cs * offset,
        a[2] + grade * station + dz,
        l,
        w,
        h,
        yaw,
        0,
        sloped ? pitch : 0,
      )
    }
    const physical = Math.hypot(length, b[2] - a[2])
    const arrival = id === 'T1' || id === 'T2'
    if (!arrival && (!north || a[1] > 70)) {
      beam(deck, cart ? 0xc5cac5 : limestone, length / 2, 0, -0.116, physical, width, 0.25, true)
      if (!cart) {
        const n = Math.ceil(length / 0.6)
        for (let i = 0; i < n; i++)
          beam(
            deck,
            ivory,
            ((i + 0.5) * length) / n,
            0,
            0.016,
            physical / n - 0.021,
            width - 0.08,
            0.022,
            true,
          )
      }
    }
    if (north) {
      // Reversible overlay on the original 5 m P13 paving. Low-profile lane separator.
      beam(deck, cart ? 0xd4d7d1 : 0xf8f7f2, length / 2, 0, 0.028, length, width, 0.018)
      if (!cart) {
        beam(deck, alloy, length / 2, width / 2 + 0.1, 0.093, length, 0.19, 0.165)
        for (let s = 1; s < length; s += 3)
          beam(deck, alloy, s, width / 2 + 0.1, 0.52, 0.095, 0.09, 0.97)
        beam(deck, alloy, length / 2, width / 2 + 0.1, 1.02, length, 0.066, 0.075)
      }
      if (a[1] <= 70) continue
    }
    for (const p of [a, b]) {
      const key = p.map((n) => n.toFixed(2)).join(',')
      if (points.has(key)) continue
      points.add(key)
      if (
        span.neighbors.some(
          (i) => walkNetwork[i].id === id && nearest(walkNetwork[i], p[0], p[1]).distance < 0.001,
        )
      ) {
        if (!arrival)
          deck.add(
            'round',
            cart ? 0xc6c9c4 : limestone,
            p[0],
            p[1],
            p[2] - 0.125,
            width,
            width,
            0.26,
          )
        if (cover)
          roof.add('round', ivory, p[0], p[1], p[2] + 3.79, width + 0.56, width + 0.56, 0.22)
      }
    }
    const supports = Math.ceil(length / 4.5)
    for (let i = 0; i < supports; i++) {
      const s = ((i + 0.5) * length) / supports
      beam(deck, alloy, s, 0, -0.3, 0.24, width, 0.19)
      for (const sign of [-1, 1]) {
        const off = sign * (width / 2 - 0.26)
        const top = a[2] + grade * s - 0.2
        const h = Math.max(
          0.35,
          top - heightAt(a[0] + cs * s - sn * off, a[1] + sn * s + cs * off) + 0.45,
        )
        beam(deck, alloy, s, off, -0.2 - h / 2, 0.25, 0.25, h)
      }
    }
    if (cover) {
      beam(roof, ivory, length / 2, 0, 3.8, physical, width + 0.56, 0.22, true)
      for (let n = 0; n < supports; n++)
        beam(roof, limestone, ((n + 0.5) * length) / supports, 0, 3.57, 0.14, width + 0.32, 0.25)
    }
    for (const sign of [-1, 1]) {
      const off = sign * (width / 2 - 0.08)
      if (cart || north) {
        beam(deck, ivory, length / 2, off, 0.048, physical, 0.11, 0.01, true)
        continue
      }
      // Leave both the rail and the roof posts open at every side-path junction.
      const blocked = (station: number) => {
        const x = a[0] + cs * station - sn * off,
          y = a[1] + sn * station + cs * off
        return span.neighbors.some((k) => {
          const other = walkNetwork[k]
          return other.id !== id && nearest(other, x, y).distance < other.width / 2 + 0.18
        })
      }
      // Wrap the outer rail round a landing. Trim the inner rails to their
      // intersection so neither side projects into the next flight.
      function bend(start: boolean) {
        const p = start ? a : b
        const next = span.neighbors
          .map((i) => walkNetwork[i])
          .find((q) => {
            const end = start ? q.b : q.a
            return q.id === id && Math.hypot(p[0] - end[0], p[1] - end[1]) < 1e-5
          })
        if (!next) return 0
        const x = next.b[0] - next.a[0],
          y = next.b[1] - next.a[1]
        const angle = Math.atan2(cs * y - sn * x, cs * x + sn * y) * (start ? -1 : 1)
        if (Math.abs(angle) < 0.001) return 0
        if (angle * sign > 0) return Math.abs(off) * Math.tan(Math.abs(angle) / 2)
        if (start) return 0
        const count = Math.ceil(Math.abs(angle) * 5)
        const step = angle / count,
          rad = Math.abs(off)
        for (let i = 0; i < count; i++) {
          const phi = yaw + (sign * Math.PI) / 2 + step * (i + 0.5)
          const d = rad * Math.cos(step / 2)
          for (const h of [0.26, 0.62, 1.1])
            deck.box(
              h > 1 ? ivory : alloy,
              b[0] + Math.cos(phi) * d,
              b[1] + Math.sin(phi) * d,
              b[2] + h,
              2 * rad * Math.sin(Math.abs(step) / 2) + 0.015,
              0.083,
              0.074,
              phi + Math.PI / 2,
            )
          if (i && i % 3 === 0)
            deck.box(
              alloy,
              b[0] + Math.cos(phi - step / 2) * rad,
              b[1] + Math.sin(phi - step / 2) * rad,
              b[2] + 0.57,
              0.075,
              0.075,
              1.12,
            )
        }
        return 0
      }
      const trim = (start: boolean) => {
        let n = bend(start)
        while (n < length && blocked(start ? n : length - n)) n += 0.1
        return n
      }
      const lo = trim(true),
        hi = length - trim(false)
      if (hi - lo < 0.35) continue
      const rails = Math.ceil((hi - lo) / 1.8)
      for (let i = 0; i <= rails; i++) {
        const at = lo + ((hi - lo) * i) / rails
        if (blocked(at)) continue
        beam(deck, alloy, at, off, 0.57, 0.075, 0.075, 1.12)
        if (cover && i % 3 === 1) beam(roof, ivory, at, off, 1.87, 0.13, 0.13, 3.7)
      }
      for (const height of [0.26, 0.62, 1.1])
        beam(
          deck,
          height > 1 ? ivory : alloy,
          (hi + lo) / 2,
          off,
          height,
          ((hi - lo) * physical) / length,
          0.083,
          0.074,
          true,
        )
    }
  }
  deck.finish()
  roof.finish()
  const ribbon = new T.BufferGeometry()
  ribbon.setAttribute('position', new T.Float32BufferAttribute(strips, 3))
  ribbon.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  const trace = new T.Mesh(
    ribbon,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      depthTest: false,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  )
  trace.renderOrder = 100
  circulation.add(trace)
  circulation.visible = false
  return { paths, canopies, circulation }
}

/** MP-X02 is optional. Attach beside the original campus. Terrain and levels are illustrative. */
export function createTerrainSite() {
  const root = new T.Group()
  root.rotation.x = -Math.PI / 2
  root.name = 'MP-X02'
  tagSite(root)
  const batch = kit()
  const terrain = surface()
  root.add(terrain.ground)
  const buildings = group(root, 'Expansion buildings')
  const trees = group(root, 'Rainforest')
  const footprints = new Map<FootprintId, T.Group>()
  const foundations = batch(group(root, 'Footings'))
  for (const id of Object.keys(plan.footprints) as FootprintId[]) {
    const item = plan.footprints[id],
      zone = item.zone as ZoneId
    const node = group(buildings, id)
    node.userData.zone = zone
    node.userData.footprint = id
    node.position.z = levels[zone] - 0.18
    building(node, id, batch(node))
    footprints.set(id, node)
    const [w, s, e, n] = item.rect
    if (zone === 'V') {
      const cols = Math.ceil((e - w) / 5),
        rows = Math.ceil((n - s) / 5)
      for (let i = 0; i <= cols; i++)
        for (let j = 0; j <= rows; j++) {
          const x = w + 0.5 + (i * (e - w - 1)) / cols,
            y = s + 0.5 + (j * (n - s - 1)) / rows
          const h = Math.max(0.3, node.position.z - terrain.heightAt(x, y) + 0.3)
          foundations.box(alloy, x, y, node.position.z - h / 2, 0.33, 0.33, h + 0.08)
        }
    } else
      foundations.box(
        limestone,
        (w + e) / 2,
        (s + n) / 2,
        node.position.z - 2.4,
        e - w - 0.12,
        n - s - 0.12,
        4.81,
      )
  }
  foundations.finish()
  const network = boardwalks(root, batch, terrain.heightAt)
  const forest = rainforest(trees, batch, terrain.heightAt)
  return {
    root,
    buildings,
    footprints,
    trees,
    terrain,
    forest,
    ...network,
    dispose: retainResources(root),
  }
}
