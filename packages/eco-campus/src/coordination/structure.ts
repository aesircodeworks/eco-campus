import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lift } from '../spatial/collision/layout.js'
import type { Campus } from '../index.js'
import type { Point } from '../core/site.js'
import { width } from '../architecture/structure/members.js'

function cutPit(slab: T.ExtrudeGeometry) {
  const source = slab.parameters.shapes
  if (Array.isArray(source)) throw Error('Expected one L00 plate')
  const s = source.clone()
  const w = lift.w / 2,
    d = lift.d / 2
  s.holes.push(
    new T.Path(
      [
        [-w, -d],
        [-w, d],
        [w, d],
        [w, -d],
      ].map(([a, b]) => new T.Vector2(lift.x + a, b)),
    ),
  )
  return new T.ExtrudeGeometry(s, slab.parameters.options)
}
function beam(a: Point, b: Point, w = width) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  return new T.BoxGeometry(length, w, 0.34)
    .rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]))
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.17)
}
function member(c: Campus, id: string) {
  const part = c.frame.index.get(id)
  if (!part) throw Error('Missing frame member ' + id)
  return part
}
function trimmer(c: Campus) {
  const tie = member(c, 'L00-B33').shape
  if (tie.kind !== 'rib') throw Error('Check the ground tie')
  const l = lift.x - lift.w / 2 - 0.15,
    r = lift.x + lift.w / 2 + 0.15,
    d = lift.d / 2 + 0.15
  const w = 0.26,
    half = w / 2
  const pieces = [beam([-tie.end, 0], [l - half, 0]), beam([r + half, 0], [-tie.start, 0])]
  for (const y of [-d, d]) pieces.push(beam([l - half, y], [r + half, y], w))
  for (const x of [l, r]) pieces.push(beam([x, -d + half], [x, d - half], w))
  const frame = mergeGeometries(pieces)
  pieces.forEach((g) => g.dispose())
  return frame
}
/** Dispose only parts marked owned. Other geometries are borrowed from the campus. */
export function frameParts(c: Campus, refined: boolean) {
  const parts = c.frame.decks.flatMap((d) =>
    d.children.map((mesh) => {
      const m = member(c, mesh.name)
      const source = (mesh as T.Mesh).geometry as T.BufferGeometry
      let geometry = source
      let z = m.base
      if (refined) {
        if (m.id === 'L00-S01') geometry = cutPit(source as T.ExtrudeGeometry)
        if (m.id === 'L00-B33') geometry = trimmer(c)
        if (m.id === 'L00-F28') z = -1.25 - (m.top - m.base)
      }
      return {
        id: m.id,
        i: m.i,
        family: m.family as string,
        z,
        geometry,
        owned: source !== geometry,
        revision: source !== geometry || z !== m.base,
      }
    }),
  )
  if (refined) {
    const axis = (id: string) => {
      const s = member(c, id).shape
      if (s.kind !== 'post') throw Error('Check the east bearing')
      return s.at
    }
    for (const id of ['L02-C14', 'L02-C26']) {
      const geometry = beam(axis('L03-C14'), axis(id), 0.28)
      parts.push({
        id: id + '-T',
        i: 2,
        family: 'transfer',
        geometry,
        z: member(c, id).top,
        owned: true,
        revision: true,
      })
    }
  }
  return parts
}
