import type { SubspaceFootprint } from '../architecture/subspace-footprints.js'
import type { Fittings, KitTools } from './model.js'

const porcelain = 0xfffefa,
  bone = 0xf0efe9,
  ash = 0xd5d3ca,
  steel = 0xabaeaa,
  reveal = 0x84908f

// Split the floor finish into horizontal strips around the inlays. All top
// faces are at the Level datum, with no stacked surfaces or raised thresholds.
const finish = 0.03
export function insetFloor(
  box: KitTools['box'],
  width: number,
  depth: number,
  tint: number,
  pads: readonly SubspaceFootprint[],
) {
  if (!pads.length) {
    box(tint, 0, 0, -0.09, width, depth, 0.18)
    return
  }
  box(tint, 0, 0, -(0.18 + finish) / 2, width, depth, 0.18 - finish)
  const cuts = new Set([-depth / 2, depth / 2])
  for (const pad of pads) {
    cuts.add(pad.y - pad.depth / 2)
    cuts.add(pad.y + pad.depth / 2)
  }
  const edges = [...cuts].sort((a, b) => a - b)
  for (let i = 1; i < edges.length; i++) {
    const y = (edges[i - 1] + edges[i]) / 2,
      d = edges[i] - edges[i - 1]
    const row = pads.filter((p) => Math.abs(y - p.y) < p.depth / 2).sort((a, b) => a.x - b.x)
    let left = -width / 2
    const fill = (right: number) => {
      if (right > left) box(tint, (left + right) / 2, y, -finish / 2, right - left, d, finish)
    }
    for (const p of row) {
      fill(p.x - p.width / 2)
      left = p.x + p.width / 2
    }
    fill(width / 2)
  }
}

export function furnishSubspace(
  pad: SubspaceFootprint,
  { box, round, table, seat }: Fittings,
  detail: boolean,
) {
  const { width: w, depth: d } = pad
  const strip = 0.09
  box(bone, 0, 0, -finish / 2, w - strip * 2, d - strip * 2, finish)
  for (const s of [-1, 1]) {
    box(steel, 0, (s * (d - strip)) / 2, -finish / 2, w, strip, finish)
    box(steel, (s * (w - strip)) / 2, 0, -finish / 2, strip, d - strip * 2, finish)
  }

  // Open shelves keep their working face clear towards the interior aisle.
  function rack(x: number, y: number, width: number, depth: number, height: number) {
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        box(
          steel,
          x + s * (width / 2 - 0.04),
          y + t * (depth / 2 - 0.04),
          height / 2,
          0.08,
          0.08,
          height,
        )
    for (let j = 0; j <= 4; j++) box(ash, x, y, 0.06 + (j * (height - 0.1)) / 4, width, depth, 0.08)
  }
  switch (pad.code) {
    case 'ECO-SUB-000064':
    case 'ECO-SUB-000065': {
      const demo = pad.code === 'ECO-SUB-000064'
      for (let i = -2; i <= 2; i++) {
        const x = i * 7
        table(x, 0, 4, 1.46)
        if (demo) {
          // Presentation board and a circular exhibit plinth.
          box(porcelain, x, -0.6, 1.5, 3.6, 0.09, 1.4)
          round(x, 0.06, 0.925, 1.02, 0.24, ash)
          if (detail) box(steel, x, -0.54, 0.91, 3.58, 0.04, 0.08)
        } else {
          round(x + 1, 0, 1.14, 0.8, 0.67)
          box(ash, x - 0.86, 0, 0.88, 1.24, 0.79, 0.15)
          if (detail)
            for (let j = -2; j <= 2; j++) round(x - 0.86 + j * 0.21, 0, 1.09, 0.14, 0.27, porcelain)
        }
        if (detail) for (const u of [-1, 1]) seat(x + u, demo ? 1.44 : -1.44, demo ? Math.PI : 0)
      }
      break
    }
    case 'ECO-SUB-000066':
      // Linen shelving with pairs of folded stacks on each shelf.
      for (const y of [-3.3, 3.3])
        for (const x of [-3, 0, 3]) {
          rack(x, y, 2.24, 2.9, 1.8)
          if (detail)
            for (let i = 0; i < 4; i++)
              for (const s of [-1, 1])
                box(porcelain, x + s * 0.5, y, 0.25 + i * 0.425, 0.86, 2.45, 0.29)
        }
      break
    case 'ECO-SUB-000077':
      for (const x of [-1.3, 1.3]) {
        table(x, 0, 2.35, 1.34)
        box(steel, x, 0, 0.84, 1.94, 1.04, 0.07)
        box(reveal, x, 0, 0.88, 1.76, 0.86, 0.02)
        box(porcelain, x, -0.58, 1.07, 0.07, 0.07, 0.54)
        box(porcelain, x, -0.4, 1.31, 0.07, 0.42, 0.06)
      }
      break
    case 'ECO-SUB-000078':
      for (const x of [-1.3, 1.3]) {
        table(x, 0, 2.35, 1.34)
        for (const dx of [-0.73, 0, 0.73]) {
          box(ash, x + dx, 0, 0.91, 0.64, 0.96, 0.21)
          if (detail) box(bone, x + dx, 0, 1.02, 0.55, 0.86, 0.02)
        }
      }
      break
    case 'ECO-SUB-000079':
      // Two pallet positions flank a low roller table.
      for (const x of [-4.3, 4.3]) {
        box(ash, x, 0, 0.09, 2.4, 2, 0.18)
        for (const s of [-1, 1]) box(porcelain, x + s * 0.57, 0, 0.66, 1.08, 1.8, 0.96)
      }
      table(0, 0, 4.4, 1.6)
      if (detail) for (let i = -8; i <= 8; i++) box(steel, i * 0.25, 0, 0.85, 0.14, 1.48, 0.09)
      break
    case 'ECO-SUB-000080':
      for (const x of [-3, 0, 3]) {
        rack(x, -0.65, 2.8, 1.1, 2.1)
        if (detail)
          for (let i = 0; i < 4; i++)
            for (let j = -1; j <= 1; j++)
              box(porcelain, x + j * 0.86, -0.65, 0.27 + i * 0.5, 0.8, 0.94, 0.32)
      }
      break
    case 'ECO-SUB-000084':
      for (const s of [-1, 1])
        for (const t of [2.55, 5.55, 8.55]) {
          const x = s * t
          box(ash, x, 0, 1.18, 2.23, 3, 2.36)
          if (detail)
            for (let i = 0; i < 5; i++) {
              box(porcelain, x, -1.53, 0.32 + i * 0.43, 2.08, 0.06, 0.36)
              box(steel, x + 0.74, -1.575, 0.32 + i * 0.43, 0.28, 0.03, 0.08)
            }
        }
      break
    case 'ECO-SUB-000085':
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 1.14
        box(steel, x, -0.7, 1.09, 1.14, 1, 2.18)
        box(porcelain, x, -0.17, 1.09, 1.07, 0.06, 2.07)
        if (detail) {
          box(reveal, x, -0.13, 1.54, 0.48, 0.025, 0.31)
          box(steel, x + 0.35, -0.1, 1, 0.06, 0.08, 0.26)
        }
      }
      break
    case 'ECO-SUB-000086':
    case 'ECO-SUB-000087': {
      const treatment = pad.code === 'ECO-SUB-000086'
      for (const y of treatment ? [-6, 6] : [0])
        for (const x of treatment ? [-2.6, 3.4] : [-3, 3]) {
          round(x, y, 1.5, 5, 3)
          round(x, y, 3.04, 4.6, 0.08, steel)
          if (treatment) {
            round(x, y, 3.16, 1.5, 0.16, porcelain)
            if (detail) box(ash, x, y, 3.28, 4.3, 0.24, 0.08)
          } else round(x, y, 3.13, 3.8, 0.1, bone)
        }
      break
    }
    case 'ECO-SUB-000088':
      for (const x of [-1.5, 1.5])
        for (const y of [-1.65, 1.65]) {
          round(x, y, 0.8, 2.1, 1.6, ash)
          round(x, y, 1.65, 2.22, 0.1, porcelain)
          if (detail) box(steel, x, y, 1.75, 0.64, 0.15, 0.1)
        }
      break
    case 'ECO-SUB-000089':
      for (const x of [-1.5, 1.5]) {
        rack(x, 1, 2.38, 2.6, 1.98)
        if (detail)
          for (let i = 0; i < 4; i++) box(porcelain, x, 1, 0.28 + i * 0.47, 2.04, 2.26, 0.34)
      }
      break
    case 'ECO-SUB-000090':
      for (const x of [-5.4, -1.8, 1.8, 5.4]) {
        box(ash, x, 0, 0.1, 2.8, 3, 0.2)
        box(porcelain, x, 0, 0.95, 2.6, 2.8, 1.5)
        if (detail) for (const dx of [-0.73, 0.73]) box(steel, x + dx, 0, 1.705, 0.08, 2.8, 0.01)
      }
      break
  }
}
