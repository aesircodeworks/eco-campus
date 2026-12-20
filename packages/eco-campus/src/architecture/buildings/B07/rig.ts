import * as T from 'three'
import { polar, TAU, type XYZ } from '../../../core/site.js'
import { retainResources } from '../../../three/resources.js'
import { domePlan } from './index.js'

export const domeImage = {
  shell: domePlan.radius - 0.32,
  spring: 0.32,
  floor: domePlan.stage - 0.06,
  height: 0.021,
}

export const domeScenes = {
  daylight: {
    name: 'Daylight',
    sun: 2.05,
    fill: 1.87,
    task: 0,
    film: false,
    sound: false,
    note: 'Glazing admits daylight. The stage, garden and both portal markers remain visible. Check direct sun and glass reflections.',
  },
  presentation: {
    name: 'Presentation',
    sun: 0.08,
    fill: 0.55,
    task: 0,
    film: true,
    sound: true,
    note: 'Flying rivers at frame zero. Dim the shell, mute task lights and keep both portal markers on. Check spill and lens glare.',
  },
  cleaning: {
    name: 'Cleaning',
    sun: 0.18,
    fill: 1.72,
    task: 18,
    film: false,
    sound: false,
    note: 'Six work lights on. Inspect the floor, chair feet and planting edge for shadows before resetting the room.',
  },
  loss: {
    name: 'Power loss',
    sun: 0,
    fill: 0.12,
    task: 0,
    film: false,
    sound: false,
    note: 'Film, audio and work lights off. Two separately backed portal markers remain lit. Check the walk and thresholds with a physical blackout trial.',
  },
} as const
export type DomeScene = keyof typeof domeScenes

type Kind =
  | 'shell'
  | 'floor'
  | 'speaker'
  | 'task'
  | 'marker'
  | 'return'
  | 'lining'
  | 'power'
  | 'signal'
  | 'rail'
  | 'bracket'
  | 'crossbar'
export const rigLabels: Record<Kind, string> = {
  crossbar: 'Crossbar',
  shell: 'Shell projector',
  floor: 'Floor projector',
  speaker: 'Loudspeaker',
  task: 'Work light',
  marker: 'Portal marker',
  return: 'Air return',
  lining: 'Absorber',
  power: 'Power tray',
  signal: 'Signal tray',
  rail: 'Service arm',
  bracket: 'Rib bracket',
}
export type RigPart = {
  id: string
  kind: Kind
  at: XYZ
  size: XYZ
  angle: number
  mount: string
  feed: string
  aim?: XYZ
  halfAngle?: number
}
function schedule() {
  const items: RigPart[] = []
  const place = (
    kind: Kind,
    id: string,
    angle: number,
    r: number,
    z: number,
    size: XYZ,
    mount: string,
    feed = 'Passive',
    aim?: XYZ,
    halfAngle?: number,
  ) => {
    items.push({
      kind,
      id,
      angle,
      at: [...polar(0, 0, r, angle), z],
      size,
      mount,
      feed,
      aim,
      halfAngle,
    })
  }
  // Twin segmented trays and acoustic strips sit below the virtual spring.
  const step = TAU / 32
  for (let i = 0; i < 32; i++) {
    const a = i * step,
      mid = a + step / 2,
      n = String(i + 1).padStart(2, '0')
    const mount = 'B' + n
    place('bracket', mount, a, 9.32, 3.03, [0.28, 0.08, 0.06], 'Rib ' + n)
    for (const [kind, r, prefix] of [
      ['power', 9.35, 'P'],
      ['signal', 9.2, 'D'],
    ] as const)
      place(
        kind,
        prefix + n,
        mid,
        r * Math.cos(step / 2),
        3.015,
        [0.055, 2 * r * Math.sin(step / 2), 0.05],
        mount,
        kind === 'power' ? 'Supply' : 'Data / audio',
      )
    if (Math.abs(Math.cos(mid)) > 0.26)
      place('lining', 'A' + n, mid, 9.32, 2.78, [0.075, 1.57, 0.42], mount)
    if (i === 8 || i === 24) {
      place(
        'marker',
        i === 8 ? 'G2' : 'G1',
        a,
        8.91,
        2.94,
        [0.04, 0.86, 0.1],
        i === 8 ? 'Garden exit' : 'E07',
        'Backup',
        [...polar(0, 0, 6, a), 0],
      )
    }
    if (i % 4 || i === 8 || i === 24) continue
    const k = String(1 + items.filter((v) => v.kind === 'rail').length)
    const arm = 'R' + k
    place('rail', arm, a, 7.53, 3.047, [3.48, 0.15, 0.078], mount, 'Power + signal')
    const floor = i % 16 === 0
    place(
      floor ? 'floor' : 'shell',
      'J' + k,
      a,
      6.09,
      2.855,
      [0.47, 0.37, 0.3],
      arm,
      'Power + signal',
      floor ? [0, 0, domeImage.height] : [...polar(0, 0, -5, a), 7.5],
      floor ? 23 : 52,
    )
    place('crossbar', 'C' + k, a, 6.65, 3.036, [0.12, 1.51, 0.06], arm)
    place(
      'speaker',
      'S' + k,
      a + 0.085,
      6.68,
      2.79,
      [0.32, 0.36, 0.43],
      'C' + k,
      'Audio',
      [0, 0, 1.4],
      45,
    )
    place(
      'task',
      'L' + k,
      a,
      7.03,
      2.96,
      [0.28, 0.32, 0.09],
      arm,
      'Supply',
      [...polar(0, 0, 4, a), 0],
      55,
    )
    place('return', 'V' + k, a, 8.99, 2.87, [0.34, 0.52, 0.27], arm, 'Extract')
  }
  return items
}
export const domeEquipment = schedule()

// The mouth of each unit is the origin of the nominal beam, in local metres.
export function rigSource(p: RigPart): XYZ {
  const [x, y, z] = p.at
  return p.kind === 'task'
    ? [x, y, z - p.size[2] / 2]
    : [...polar(x, y, -p.size[0] / 2, p.angle), z]
}

export function createDomeRig() {
  const root = new T.Group()
  root.name = 'B07 / Presentation equipment'
  const shape = new T.BoxGeometry()
  const shell = new T.MeshLambertMaterial({ color: 0xf4f4ec })
  const aluminium = new T.MeshLambertMaterial({ color: 0x9bada7 })
  const charcoal = new T.MeshLambertMaterial({ color: 0x445d56 })
  const light = new T.MeshBasicMaterial()
  const marker = new T.MeshBasicMaterial({ color: 0xa4ffd7 })
  const lens = new T.MeshBasicMaterial()
  const lamps: T.PointLight[] = []
  for (const p of domeEquipment) {
    const group = new T.Group()
    group.name = p.id
    group.position.set(...p.at)
    group.rotation.z = p.angle
    root.add(group)
    const [d, w, h] = p.size
    const box = (
      mat: T.Material,
      x: number,
      z: number,
      depth: number,
      width: number,
      height: number,
    ) => {
      const m = new T.Mesh(shape, mat)
      m.position.set(x, 0, z)
      m.scale.set(depth, width, height)
      m.castShadow = m.receiveShadow = true
      group.add(m)
    }
    const projector = p.kind === 'floor' || p.kind === 'shell'
    box(
      p.kind === 'marker'
        ? marker
        : p.kind === 'signal' || p.kind === 'lining' || p.kind === 'rail'
          ? aluminium
          : shell,
      0,
      0,
      d,
      w,
      h,
    )
    if (projector || p.kind === 'speaker' || p.kind === 'return')
      box(charcoal, -d / 2, 0, 0.008, w * 0.86, h * 0.78)
    if (projector) box(lens, -d / 2 - 0.005, 0, 0.008, 0.12, 0.12)
    if (p.kind === 'task' || p.kind === 'marker') {
      if (p.kind === 'task') box(light, 0, -h / 2, 0.23, 0.26, 0.008)
      const lamp = new T.PointLight(
        p.kind === 'task' ? 0xfff6e5 : 0xaaffd5,
        2,
        p.kind === 'task' ? 9 : 4,
      )
      lamp.position.set(-0.1, 0, -0.14)
      if (p.kind === 'task') lamps.push(lamp)
      group.add(lamp)
    }
  }
  function setScene(scene: DomeScene) {
    const s = domeScenes[scene]
    light.color.set(s.task ? 0xfffee8 : 0xb9c3c0)
    lens.color.set(s.film ? 0xfffbdc : 0x1a3430)
    for (const l of lamps) l.intensity = s.task
  }
  setScene('presentation')
  return { root, setScene, dispose: retainResources(root) }
}
