import * as T from 'three'
import { polar, type XYZ } from '../../../core/site.js'
import { createPresentationDome, domePlan, domeSeats } from './index.js'
import { createDomeFitOut, domeLayout } from './layout.js'
import { createDomeRig, domeEquipment, domeImage, rigSource, type RigPart } from './rig.js'

export const audienceLayouts = {
  banks: 'Twelve seats',
  accessible: 'Accessible seating',
  standing: 'Standing floor',
}
export type AudienceLayout = keyof typeof audienceLayouts

export function domeAudience(layout: AudienceLayout) {
  const arrangement = domeLayout(layout === 'standing' ? 'open' : 'seated')
  if (layout === 'banks') {
    arrangement.chairs = domeSeats.map((s) => ({ ...s, at: [...s.at] }))
    arrangement.parked = []
    const first = domeSeats[0]
    arrangement.people[0] = {
      ...arrangement.people[1],
      id: first.id,
      kind: 'guest',
      angle: first.angle,
      at: polar(0, 0, domePlan.seatRadius - 0.3, first.angle),
    }
    arrangement.people[1].kind = 'guest'
  }
  return arrangement
}

const vec = (p: XYZ) => new T.Vector3(...p)
function sky(name: string, dir: XYZ) {
  return { name, surface: 'shell' as const, at: vec(dir).setLength(domeImage.shell).toArray() }
}
// Sample the same normalized coordinates and river centreline as the film at t=0.
export const domeSamples = [
  sky('Sun', [-0.69, 0.38, 0.65]),
  sky('Vapour band', [0.6, 0.4, 0.7]),
  sky('Forest ridge', [-0.38, -0.83, 0.4]),
  sky('Zenith', [0, 0, 1]),
  ...[-0.55, 0, 0.65].map((y, i) => {
    const x = -(0.14 * Math.cos(4 * y) + 0.07 * Math.sin(8 * y - 0.8) + 0.018 * Math.cos(15 * y))
    return {
      name: ['Lower river', 'River centre', 'Upper river'][i],
      surface: 'floor' as const,
      at: [x * domePlan.stage, y * domePlan.stage, domeImage.height] as XYZ,
    }
  }),
  ...[-1, 1].map((s) => ({
    name: s < 0 ? 'West bank' : 'East bank',
    surface: 'floor' as const,
    at: [s * 1.32, 1.05, domeImage.height] as XYZ,
  })),
]

// Finite segments in the isolated drawing frame. Intersect the actual meshes,
// including parked furniture and both sides of the botanical leaf triangles.
function tracer(groups: T.Group[]) {
  const cast = new T.Raycaster()
  const meshes: T.Mesh[] = []
  const boxes = new Map<T.Mesh, T.Box3>()
  let leafMesh: T.Mesh | undefined
  let innerRadius = Infinity
  const labels = new Map<T.Object3D, string>()
  for (const group of groups) {
    group.updateMatrixWorld(true)
    group.traverseVisible((m) => {
      if (!(m instanceof T.Mesh) || m.userData.envelope) return
      labels.set(m, m.name === 'B07 / Fronds' ? 'Foliage' : m.parent!.name || m.name)
      meshes.push(m)
      boxes.set(m, new T.Box3().setFromObject(m))
      // A single mesh spans all eight beds. Bound the empty centre from
      // the closest triangle box, so short rays never scan the whole ring.
      if (m.name === 'B07 / Fronds') {
        leafMesh = m
        const vertices = m.geometry.getAttribute('position')
        const v = new T.Vector3(),
          origin = new T.Vector3(),
          box = new T.Box3()
        for (let i = 0; i < vertices.count; i += 3) {
          box.makeEmpty()
          for (let j = 0; j < 3; j++) {
            v.fromBufferAttribute(vertices, i + j)
              .applyMatrix4(m.matrixWorld)
              .setZ(0)
            box.expandByPoint(v)
          }
          innerRadius = Math.min(innerRadius, box.distanceToPoint(origin))
        }
      }
    })
  }
  return (from: XYZ, to: XYZ, ignore: string[]) => {
    const direction = vec(to).sub(vec(from))
    cast.far = direction.length() - 1e-5
    cast.near = 1e-5
    cast.set(vec(from), direction.normalize())
    const hits = new Map<string, XYZ>()
    const segment = new T.Box3().setFromPoints([vec(from), vec(to)])
    const inside = Math.max(Math.hypot(from[0], from[1]), Math.hypot(to[0], to[1])) < innerRadius
    const nearby = meshes.filter(
      (m) =>
        !(inside && m === leafMesh) &&
        !ignore.includes(labels.get(m)!) &&
        segment.intersectsBox(boxes.get(m)!) &&
        cast.ray.intersectsBox(boxes.get(m)!),
    )
    for (const h of cast.intersectObjects(nearby, false)) {
      const name = labels.get(h.object)!
      if (!hits.has(name)) hits.set(name, h.point.toArray())
    }
    return Array.from(hits, ([part, at]) => ({ part, at }))
  }
}
function within(source: XYZ, axis: XYZ, point: XYZ, degrees: number) {
  return (
    vec(axis)
      .sub(vec(source))
      .angleTo(vec(point).sub(vec(source))) <= T.MathUtils.degToRad(degrees)
  )
}
const covers = (p: RigPart, at: XYZ) => within(rigSource(p), p.aim!, at, p.halfAngle!)
const units = (kind: RigPart['kind']) => domeEquipment.filter((p) => p.kind === kind)

function analyse(layout: AudienceLayout, dome: T.Group, rig: T.Group, daylight: XYZ) {
  const arrangement = domeAudience(layout)
  const figures = createDomeFitOut(arrangement, true)
  try {
    const trace = tracer([dome, rig, figures.root])
    const paths = domeSamples.map((sample) => ({
      sample,
      beams: units(sample.surface)
        .filter((p) => covers(p, sample.at))
        .map((p) => ({
          id: p.id,
          from: rigSource(p),
          hits: trace(rigSource(p), sample.at, [p.id]),
        })),
    }))
    return arrangement.people.map((person) => {
      const { id, at, sitting, angle, kind } = person
      const shift = sitting ? (kind === 'device' ? 0.12 : 0.27) : 0
      const eye: XYZ = [...polar(...at, shift - 0.04, angle), sitting ? 1.24 : 1.62]
      const sources = domeEquipment
        .filter((p) => ['shell', 'floor', 'speaker', 'task', 'marker'].includes(p.kind))
        .map((p) => ({
          id: p.id,
          kind: p.kind,
          at: rigSource(p),
          inCone: p.halfAngle === undefined || covers(p, eye),
          hits: trace(rigSource(p), eye, [id, p.id]),
        }))
      const speakers = sources
        .filter((p) => p.kind === 'speaker' && p.inCone && !p.hits.length)
        .sort((a, b) => vec(a.at).distanceTo(vec(eye)) - vec(b.at).distanceTo(vec(eye)))
      // First-order specular estimate only. The centre disc sits 8 mm above the slab.
      const speaker = speakers[0]
      const sound = (() => {
        if (!speaker) return null
        const start = vec(speaker.at)
        const direct = start.distanceTo(vec(eye))
        const bounce = (z: number) =>
          start
            .clone()
            .lerp(vec(eye), (start.z - z) / (start.z + eye[2] - 2 * z))
            .setZ(z)
        let point = bounce(0)
        if (point.length() < domePlan.stage) point = bounce(0.008)
        return {
          direct,
          reflection: point.toArray(),
          extra: start.distanceTo(point) + point.distanceTo(vec(eye)) - direct,
        }
      })()
      const fans = units('return')
        .map((p) => ({ id: p.id, distance: vec(p.at).distanceTo(vec(eye)) }))
        .sort((a, b) => a.distance - b.distance)
      const sun = vec(daylight)
        .setLength(domePlan.radius * 2)
        .add(vec(eye))
        .toArray()
      const directSun = !trace(eye, sun, [id]).length
      const rays = paths.map(({ sample, beams }) => {
        const hits = trace(eye, sample.at, [id])
        const glare = sources.filter(
          (p) =>
            p.kind !== 'speaker' && p.inCone && !p.hits.length && within(eye, sample.at, p.at, 30),
        )
        return {
          sample,
          beams,
          hits,
          glare,
          sunGlare: directSun && within(eye, sample.at, sun, 30),
        }
      })
      return { layout, id, kind, eye, rays, speakers, sound, fan: fans[0] }
    })
  } finally {
    figures.dispose()
  }
}

/** Daylight is the illustrative studio direction in the Z-up drawing frame. */
export function studyDomePresentation(daylight: XYZ = [-82, -49, 114]) {
  const dome = createPresentationDome()
  const rig = createDomeRig()
  try {
    dome.root.position.set(0, 0, 0)
    dome.root.rotation.set(0, 0, 0)
    dome.seating.visible = false
    return (Object.keys(audienceLayouts) as AudienceLayout[]).flatMap((layout) =>
      analyse(layout, dome.root, rig.root, daylight),
    )
  } finally {
    rig.dispose()
    dome.dispose()
  }
}
export type DomeObserver = ReturnType<typeof studyDomePresentation>[number]
