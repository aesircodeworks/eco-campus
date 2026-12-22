import { tagSpace } from '../../three/facility.js'
import * as T from 'three'
import { floors, lift, rise, liftStops } from '../../spatial/collision/layout.js'
import { shaftHeight } from '../../architecture/structure/members.js'
import {
  Batch,
  group,
  nameplate,
  clay,
  porcelain,
  stone,
  steel,
  matte,
  mesh,
  screen,
} from '../../three/primitives.js'
import { Elevator } from './elevator.js'

const metal = matte(0xc6cdcb)
const inset = matte(0x74837f)
const glow = new T.MeshBasicMaterial({ color: 0xfffefa })
const indicator = new T.MeshBasicMaterial({ color: 0xdef0e5 })
const { x, w, d } = lift
const front = x + w / 2
const doorHeight = 2.26
export const opening = 1.24
export { shaftHeight }
const half = opening / 2

// Two tracks on each side allow a wider opening within the existing jambs.
// Each leading leaf travels twice as far as its follower, ending in the same pocket.
function doors(parent: T.Group, at: number) {
  const width = half / 2
  const leaves = [-1, 1].map((sign) => {
    const side = sign < 0 ? 'South' : 'North'
    const leaf = group(parent, side + ' leaf')
    const b = new Batch(leaf)
    const center = (sign * width) / 2
    b.box(metal, at, center, 0.45, 0.044, width, 0.9)
    b.box(metal, at, center, (1.9 + doorHeight) / 2, 0.044, width, doorHeight - 1.9)
    for (const edge of [-1, 1]) {
      b.box(metal, at, center + (edge * (width + 0.13)) / 4, 1.4, 0.044, (width - 0.13) / 2, 1)
      b.box(inset, at, center + edge * 0.065, 1.4, 0.048, 0.012, 1)
    }
    b.box(screen, at, center, 1.4, 0.01, 0.13, 1)
    b.box(inset, at, sign * 0.004, doorHeight / 2, 0.046, 0.009, doorHeight)
    b.finish()
    const follower = group(parent, side + ' follower')
    const second = new Batch(follower)
    second.box(
      metal,
      at + 0.052,
      sign * width * 1.5,
      doorHeight / 2,
      0.044,
      width + 0.012,
      doorHeight,
    )
    second.box(steel, at + 0.052, sign * width, doorHeight / 2, 0.046, 0.009, doorHeight)
    second.finish()
    return (fraction: number) => {
      leaf.position.y = sign * (half + 0.01) * fraction
      follower.position.y = leaf.position.y / 2 + sign * 0.006 * fraction
    }
  })
  return (fraction: number) => leaves.forEach((move) => move(fraction))
}
function landing(level: T.Group, i: number) {
  const lobby = group(level, 'lift')
  const h = shaftHeight(i)
  const shaft = group(lobby, 'Lift shaft walls')
  tagSpace(shaft, 'ECO-SPC-000015')
  const walls = new Batch(shaft)
  const b = new Batch(lobby)
  // Wall thicknesses and east rough opening match the P03.3 frame.
  walls.box(stone, x - w / 2 + 0.11, 0, h / 2, 0.22, d, h)
  for (const sign of [-1, 1]) {
    walls.box(clay, x, sign * (d / 2 - 0.11), h / 2, w - 0.44, 0.22, h)
    walls.box(clay, front - 0.11, sign * (d / 2 - 0.15), h / 2, 0.22, 0.3, h)
    b.box(steel, x, sign * 1.083, h / 2, 0.075, 0.066, h)
    for (let j = 0; j < 19; j++)
      b.box(porcelain, x - w / 2 + 0.1 + j * 0.12, sign * (d / 2 + 0.008), h / 2, 0.03, 0.016, h)
    b.box(stone, front + 0.008, sign * 0.84, 1.24, 0.094, 0.4, 2.48)
    b.box(steel, front + 0.066, sign * (half + 0.04), 1.16, 0.125, 0.08, 2.32)
    b.box(porcelain, front + 0.054, sign * 0.985, 1.24, 0.08, 0.11, 2.48)
  }
  walls.box(clay, front - 0.11, 0, (2.48 + h) / 2, 0.22, d - 0.6, h - 2.48)
  walls.finish()
  b.box(steel, front + 0.05, 0, 2.3, 0.17, opening + 0.16, 0.08)
  b.box(glow, front + 0.13, 0, 2.27, 0.036, opening - 0.03, 0.015)
  b.box(stone, front + 0.01, 0, 2.41, 0.105, 1.9, 0.14)
  b.box(stone, front + 0.034, 0, 2.614, 0.08, 1.48, 0.289)
  nameplate(lobby, floors[i].name, liftStops[i].id, [front + 0.077, 0, 2.614], Math.PI / 2, 1.44)
  b.box(steel, front + 0.078, 0.814, 1.16, 0.04, 0.16, 0.38)
  for (const j of [-1, 1])
    b.box(porcelain, front + 0.101, 0.814, 1.16 + j * 0.085, 0.012, 0.085, 0.051)
  b.box(steel, front - 0.096, 0, -0.03, 0.25, opening + 0.052, 0.06)
  for (let k = 0; k < 3; k++) b.box(inset, front - k * 0.045, 0, 0.001, 0.012, opening, 0.002)
  b.finish()
  const lamp = mesh(lobby, new T.BoxGeometry(0.015, 0.26, 0.039), indicator, false)
  lamp.position.set(front + 0.075, 0, 2.403)
  const slide = doors(lobby, front - 0.134)
  return (amount: number, lit: boolean) => {
    slide(amount)
    lamp.material = lit ? indicator : inset
  }
}
// A small illuminated display stays legible in the car even with labels hidden.
function lettering(
  parent: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  text: string,
) {
  if (typeof document === 'undefined') return () => {}
  const image = document.createElement('canvas')
  image.width = Math.round((w / h) * 128)
  image.height = 128
  const ctx = image.getContext('2d')
  if (!ctx) return () => {}
  const map = new T.CanvasTexture(image)
  map.colorSpace = T.SRGBColorSpace
  const face = mesh(
    parent,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    false,
  )
  face.rotation.set(Math.PI / 2, 0, -Math.PI / 2, 'ZXY')
  face.position.set(x, y, z)
  let last = ''
  const write = (value: string) => {
    if (last === value) return
    last = value
    ctx.clearRect(0, 0, image.width, 128)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 88px monospace'
    ctx.fillStyle = '#fbfcf3'
    ctx.fillText(value, image.width / 2, 68, image.width - 10)
    map.needsUpdate = true
  }
  write(text)
  return write
}
export function liftModel(root: T.Group, levels: T.Group[]) {
  const elevator = new Elevator()
  const lobbies = liftStops.map((_, i) => landing(levels[i], i))
  const car = group(root, 'West elevator car')
  const b = new Batch(car)
  // Car floor stops short of the landing sill. The car moves with its inner leaves.
  b.box(stone, x, 0, -0.038, 1.844, 2.056, 0.084)
  b.box(clay, x, 0, 2.427, 1.84, 2.056, 0.094)
  b.box(steel, x, 0, 2.369, 1.36, 1.49, 0.025)
  b.box(glow, x, 0, 2.35, 1.29, 1.42, 0.018)
  b.box(porcelain, x - 0.88, 0, 1.19, 0.08, 2.056, 2.38)
  for (let j = -4; j <= 4; j++) b.box(metal, x - 0.836, j * 0.2, 1.19, 0.008, 0.009, 2.38)
  b.box(steel, x - 0.835, 0, 0.08, 0.022, 1.996, 0.152)
  b.rod(steel, [x - 0.752, -0.87, 0.94], [x - 0.752, 0.87, 0.94], 0.031)
  nameplate(car, 'Tree building', 'B01', [x - 0.825, 0, 1.58], Math.PI / 2, 1.04)
  for (const sign of [-1, 1]) {
    b.box(clay, x, sign * 0.991, 1.19, 1.72, 0.072, 2.38)
    b.box(steel, x, sign * 0.947, 0.08, 1.67, 0.022, 0.152)
    b.box(porcelain, x + 0.776, sign * 0.788, 1.19, 0.091, 0.332, 2.38)
    b.box(steel, x + 0.721, sign * (half + 0.018), 1.13, 0.03, 0.036, 2.26)
    b.rod(steel, [x - 0.74, sign * 0.88, 0.94], [x + 0.62, sign * 0.88, 0.94], 0.03)
    for (const a of [-0.59, 0.51]) {
      b.box(steel, x + a, sign * 0.917, 0.94, 0.034, 0.08, 0.034)
      b.box(steel, x - 0.79, a, 0.94, 0.1, 0.034, 0.034)
    }
    b.box(inset, x + sign * 0.697, 0, 0.005, 0.014, 1.64, 0.002)
    b.box(inset, x, sign * 0.82, 0.005, 1.41, 0.014, 0.002)
  }
  b.box(steel, x + 0.775, 0, 2.32, 0.122, opening + 0.01, 0.12)
  b.box(metal, x + 0.714, -0.786, 1.35, 0.036, 0.214, 0.64)
  b.box(inset, x + 0.701, 0, 2.315, 0.03, 0.36, 0.105)
  const readout = lettering(car, x + 0.684, 0, 2.315, 0.34, 0.098, 'L00')
  const lit = new T.MeshBasicMaterial({ color: 0x326652 })
  const buttons = liftStops.map((p, i) => {
    const light = mesh(car, new T.BoxGeometry(0.018, 0.084, 0.054), indicator, false)
    light.name = p.id
    light.position.set(x + 0.689, -0.786, 1.177 + 0.116 * i)
    lettering(car, x + 0.676, -0.786, light.position.z, 0.081, 0.049, p.id)
    return light
  })
  b.finish()
  const slide = doors(car, x + 0.849)
  function sync(showCar: boolean) {
    const changed = car.visible !== showCar
    car.visible = showCar
    car.position.z = elevator.z
    slide(elevator.door)
    const direction =
      elevator.phase === 'travel' ? (elevator.target > elevator.stop ? '↑  ' : '↓  ') : ''
    readout(direction + liftStops[Math.round(elevator.z / rise)].id)
    lobbies.forEach((update, i) => {
      update(elevator.openingAt(i), i === elevator.stop && elevator.phase !== 'travel')
      buttons[i].material = i === elevator.target ? lit : inset
    })
    return changed
  }
  sync(true)
  function pick(camera: T.Camera, uv: T.Vector2) {
    if (elevator.phase !== 'inside') return -1
    const ray = new T.Raycaster()
    ray.setFromCamera(uv, camera)
    const hit = ray.intersectObjects(buttons, false)[0]
    return hit ? liftStops.findIndex((p) => p.id === hit.object.name) : -1
  }
  return { elevator, car, sync, pick }
}
