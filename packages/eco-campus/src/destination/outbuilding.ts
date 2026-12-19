import {
  cold,
  entranceHalfWidth,
  kitchenEdge,
  rack,
  rackCount,
} from '../architecture/facility-plans.js'
import { slab } from './slabs.js'
import type { Group } from 'three'
import { homeTerraceEdge, homes, cropRows, cropBeds } from '../architecture/footprints.js'
import type { SubspaceFootprint } from '../architecture/subspace-footprints.js'
import { insetFloor } from './subspaces.js'
import type { KitTools, Fittings } from './model.js'
import type { XYZ } from '../core/site.js'
import type { Facility } from './places.js'
import { receiver } from '../systems/stormwater/index.js'
type Tools = KitTools &
  Fittings & {
    pane: (a: XYZ, b: XYZ, c: XYZ, d: XYZ) => number
    plant: (x: number, y: number, k?: number) => void
    furniture: (code: string) => Fittings
  }
const chalk = 0xfdfcf8,
  linen = 0xe3e5de,
  ash = 0xcfc5b5,
  metal = 0x95a8a4,
  sage = 0xa0bca5
export function outbuilding(
  root: Group,
  p: Facility,
  { box, round, pane, seat, plant, table, furniture }: Tools,
  roof: boolean,
  detail: boolean,
  wet: boolean,
  pads: readonly SubspaceFootprint[],
) {
  const [w, d] = p.size,
    a = w / 2,
    b = d / 2,
    id = p.legacyKey,
    home = id.startsWith('H'),
    farm = id === 'F1' || id === 'F2'
  const open = ['A2', 'B2', 'E1', 'W2'].includes(id)
  const eave = home ? 3 : 4
  if (!slab(root, p, linen)) insetFloor(box, w, d, linen, pads)
  if (!open) {
    for (const s of [-1, 1]) {
      for (let i = 0; i <= Math.ceil(w / 4); i++) {
        const x = (i / Math.ceil(w / 4) - 0.5) * (w - 0.36)
        if (
          (farm && s < 0 && Math.abs(x) <= 11) ||
          Math.abs(x) < 1.6 ||
          Math.abs(x + p.center[0] - p.entry[0]) < 1.5 ||
          (id === 'A1' && x > 21)
        )
          continue
        box(chalk, x, s * (b - 0.18), eave / 2, 0.2, 0.2, eave)
      }
      for (let i = 1; i < Math.ceil(d / 4); i++) {
        const y = (i / Math.ceil(d / 4) - 0.5) * (d - 0.36)
        if (Math.abs(y) < 1.6 || (id === 'A1' && Math.abs(y + 2) < 2)) continue
        box(chalk, s * (a - 0.18), y, eave / 2, 0.2, 0.2, eave)
      }
      box(chalk, 0, s * (b - 0.17), eave, w, 0.32, 0.28)
      box(chalk, s * (a - 0.17), 0, eave, 0.32, d, 0.28)
      if (roof) {
        const h = eave + b * 0.075 + 0.18
        box(
          farm ? 0xc6d8d6 : chalk,
          0,
          (s * (b + 0.6)) / 2,
          h,
          w + 0.95,
          (b + 0.64) * 1.011,
          0.18,
          0,
          -s * 0.15,
        )
        box(wet ? 0x789ba0 : metal, 0, s * (b + 0.56), eave, w + 1, 0.14, 0.16)
      }
      if (home) {
        for (const t of [-1, 1]) {
          box(chalk, s * 5.9, t * 2.46, 1.48, 0.2, 4.92, 2.96)
          box(chalk, s * 3.55, t * 4.9, 0.48, 4.8, 0.2, 0.96)
          // The shaded south terrace stays open above its low parapet.
          if (t > 0)
            pane(
              [s * 1.2, t * 4.9, 0.96],
              [s * 5.9, t * 4.9, 0.96],
              [s * 5.9, t * 4.9, 3],
              [s * 1.2, t * 4.9, 3],
            )
        }
        box(chalk, s * 1.38, 2.2, 1.4, 0.16, 5.5, 2.8)
        // End the bedroom returns at the partition. One continuous terrace
        // now opens onto the shared entrance, retaining both bedroom doorways.
        const end = homeTerraceEdge - 0.08
        box(chalk, s * 1.38, (end - 1.95) / 2, 1.4, 0.16, -1.95 - end, 2.8)
        box(chalk, s * 3.63, homeTerraceEdge, 1.4, 4.34, 0.16, 2.8)
        const bedroom = furniture(homes[id][s < 0 ? 1 : 2])
        bedroom.box(ash, s * 4.6, 2.62, 0.24, 1.4, 2.35, 0.48)
        bedroom.box(chalk, s * 4.6, 2.62, 0.58, 1.35, 2.3, 0.2)
        bedroom.box(linen, s * 4.6, 3.35, 0.76, 1, 0.46, 0.16)
        if (detail) {
          bedroom.table(s * 3.1, -0.3, 1.58, 0.66)
          bedroom.seat(s * 3.1, 0.68, Math.PI)
          bedroom.box(ash, s * 4.9, -1.84, 1, 0.98, 0.78, 2)
        }
      }
    }
    if (home) {
      box(chalk, 0, 4.9, 1.42, 2.68, 0.2, 2.84)
      box(chalk, -0.52, 1.8, 1.42, 1.6, 0.14, 2.84)
      const washroom = furniture(homes[id][3])
      washroom.box(metal, 0, 4.18, 0.4, 1.9, 0.73, 0.8)
      washroom.round(-0.6, 2.67, 0.23, 0.59, 0.46)
    }
  }
  if (id === 'A2') {
    for (const x of [0, 24]) {
      const { box } = furniture(x === 0 ? 'ECO-SPC-000096' : 'ECO-SPC-000097')
      box(chalk, x, 10, 0.015, 3, 14, 0.03)
      for (let i = 0; i < 14; i++) box(metal, x, 3.5 + i, 0.04, 0.11, 0.6, 0.035)
      for (const s of [-1, 1]) box(metal, x + 1.6 * s, 16, 0.06, 0.18, 2, 0.12)
    }
  } else if (id === 'A1') {
    for (const s of [-1, 1]) {
      const { box } = furniture('ECO-SUB-000061')
      box(ash, s * 5, 3, 0.5, 5, 1.4, 1)
      box(chalk, s * 5, 3, 1.1, 5.3, 1.6, 0.2)
      plant(s * 12, 5, 1.6)
      for (let i = 0; i < 6; i++)
        furniture('ECO-SUB-000062').seat(-21 + i * 2.4, s * 3, s === 1 ? Math.PI : 0)
    }
    for (let i = 0; i < 4; i++)
      furniture('ECO-SUB-000063').box(metal, -24 + i * 2.6, 7, 0.84, 2.5, 2.1, 1.68)
    box(chalk, 19, 0, 1.67, 0.2, d, 3.34)
    for (let i = 0; i < 4; i++)
      furniture('ECO-SPC-000095').box(
        ash,
        23 + (i % 2) * 2,
        2 + Math.floor(i / 2) * 2,
        0.8,
        1.92,
        1.9,
        1.6,
      )
    if (roof) box(chalk, 24, -13, 3.8, 4.4, 6.3, 0.24)
  } else if (id === 'B2') {
    round(0, 3, 3.1, 0.16, 6.2, metal)
    for (const s of [-1, 1]) {
      round(s * 3, -3, 1, 0.14, 2, metal)
      round(s * 3, -3, 2, 0.88, 0.55)
      round(s * 3, -3, 2.29, 0.72, 0.03, metal)
    }
    box(metal, 0, 3, 6.21, 2, 0.09, 0.09)
  } else if (id === 'V1') {
    for (const s of [-1, 1])
      for (let j = 0; j < 2; j++) {
        const y = s * (3 + j * 3.5)
        table(-1, y, 9, 1.3)
        for (const t of [-1, 1])
          for (let i = 0; i < 4; i++) seat(-4.2 + i * 2.13, y + t * 1.2, t === 1 ? Math.PI : 0)
      }
    for (const s of [-1, 1]) {
      box(ash, kitchenEdge + 0.6, s * 4, 0.55, 1.2, 5, 1.1)
      seat(-7.3, s * 2, Math.PI * 1.5)
    }
  } else if (farm) {
    for (const [index, x] of cropRows.x.entries()) {
      const { box, round } = furniture(cropBeds[id][index])
      box(ash, x, 0, 0.45, 4.5, 49, 0.9)
      box(sage, x, 0, 0.94, 4.38, 48.9, 0.1)
      for (const dx of [-1, 1]) {
        box(metal, x + dx, 0, 1.03, 0.07, 49, 0.07)
        if (detail) for (let j = -15; j <= 15; j++) round(x + dx, j * 1.56, 1.16, 1.2, 0.26, sage)
      }
    }
  } else if (id === 'W2') {
    const { width, depth } = receiver
    for (const s of [-1, 1]) {
      box(chalk, 0, (s * depth) / 2, 0.44, width, 0.26, 0.88)
      box(chalk, (s * width) / 2, 0, 0.44, 0.26, depth, 0.88)
    }
    box(0xa0babf, 0, 0, wet ? 0.65 : 0.17, width - 0.26, depth - 0.26, 0.16)
  } else if (id === 'V2' || id === 'S1' || id === 'S2' || id === 'F3') {
    if (id === 'V2') {
      // Straight sightline from the north door, with a cross aisle to
      // the laundry and the screened care bays.
      for (const t of [-1, 1]) {
        for (const s of [-1, 1])
          box(chalk, s * (entranceHalfWidth + 0.06), (t * (b + 1.2)) / 2, 1.35, 0.12, b - 1.2, 2.7)
        for (let j = 1; j < rackCount(a); j++)
          box(linen, -(rack.first + (j - 0.5) * rack.pitch), t * 3.35, 1.02, 0.08, 2.8, 2.04)
      }
    }
    if (id === 'F3') {
      // Two insulated cells open onto the cart aisle. The sliding
      // panels are shown parked behind the jambs in the white model.
      const { west, east, wall, aisle, back } = cold
      const x = (west + east) / 2,
        w = east - west,
        h = 2.85,
        opening = 1.6
      for (const t of [-1, 1]) {
        const y = (t * (back + aisle)) / 2,
          front = t * (aisle + wall / 2)
        for (const side of [west + wall / 2, east - wall / 2])
          box(chalk, side, y, h / 2, wall, back - aisle, h)
        box(chalk, x, t * (back - wall / 2), h / 2, w - 2 * wall, wall, h)
        for (const sign of [-1, 1])
          box(
            chalk,
            x + (sign * (w + opening - 2 * wall)) / 4,
            front,
            h / 2,
            (w - opening) / 2 - wall,
            wall,
            h,
          )
        box(chalk, x, front, h - 0.225, opening, wall, 0.45)
        box(metal, x - opening, front + t * wall, 1.2, opening, wall, 2.4)
        if (roof) box(linen, x, y, h + wall / 2, w, back - aisle, wall)
      }
    }
    const n = rackCount(a)
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        for (let j = 0; j < n; j++) {
          const x = s * (rack.first + rack.pitch * j),
            y = t * b * 0.55
          if (id === 'V2') {
            if (s < 0) {
              box(ash, x, y, 0.32, 1.33, 2.36, 0.64)
              box(chalk, x, y, 0.73, 1.3, 2.3, 0.18)
            } else if (j < 3) {
              // The washers face the central aisle. Linen occupies the east end.
              box(chalk, x, y, 0.67, 2.23, 2.3, 1.34)
              if (detail) {
                box(metal, x, y - t * 1.16, 1.12, 2.04, 0.02, 0.16)
                for (const dx of [-0.52, 0.52])
                  box(ash, x + dx, y - t * 1.17, 0.59, 0.88, 0.04, 0.83)
              }
            }
          } else if (id === 'S2') {
            // Keep the south spares rack accessible behind the benches.
            table(x, t < 0 ? -4.3 : y, 2.35, 1.34)
          } else if (id === 'S1' || s > 0) {
            const h = id === 'F3' ? 2.36 : 1.75
            box(
              id === 'S1' ? ash : chalk,
              x,
              y,
              h / 2,
              rack.width,
              Math.min(rack.depth - 0.05, b * 0.48),
              h,
            )
            if (detail)
              for (let k = 1; k < 4; k++)
                box(
                  metal,
                  x,
                  y,
                  (h * k) / 4,
                  rack.shelf,
                  Math.min(rack.depth, b * 0.48 + 0.05),
                  0.05,
                )
          }
        }
  }
}
