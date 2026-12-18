import {
  requireSpaceIdentity,
  requireSubspaceIdentity,
  type SpaceIdentity,
  type SubspaceIdentity,
} from '../core/spaces.js'
import { shaftTop } from '../architecture/structure/members.js'
import { plates, site } from '../core/site.js'
import { bedAt, commonSpace } from '../architecture/buildings/B01/plan.js'
import { inRootBed } from '../architecture/buildings/B01/atrium.js'
import { shaftHead, shafts } from '../systems/plumbing/shafts.js'
import { stair, lift } from './collision/layout.js'

type Match = SpaceIdentity | SubspaceIdentity
const space = requireSpaceIdentity,
  part = requireSubspaceIdentity

/** Preserve a Space's base address even at a different elevation of its span. */
export function addressAt(record: Match | undefined) {
  const sub = record && 'spaceIdentifier' in record ? record : undefined
  return {
    spaceIdentifier: sub?.spaceIdentifier ?? record?.identifier,
    subspaceIdentifier: sub?.identifier,
  }
}

// Bounds follow the Tree Building's openings. A void has no walkable Level.
export function verticalSpace(x: number, y: number, z: number) {
  const roof = plates[plates.length - 1].z
  if (z < 0 || z > roof + shaftHead.height + shaftHead.thickness + 1e-6) return
  const cap = z >= roof + shaftHead.height - 1e-6
  for (const s of shafts) {
    const dx = x - s.x,
      dy = y - s.y,
      c = Math.cos(s.turn),
      t = Math.sin(s.turn)
    const { width, depth } = cap ? shaftHead : s
    if (
      Math.abs(dx * c + dy * t) <= width / 2 + 1e-9 &&
      Math.abs(dy * c - dx * t) <= depth / 2 + 1e-9
    )
      return space(s.spaceCode)
  }
  if (z > roof) return
  const r = Math.hypot(x, y)
  if (r < site.tree.open_radius)
    return z === 0 && inRootBed(x, y) ? part('ECO-SUB-000001') : space('atrium')
  if (r >= stair.inner && r <= stair.outer && Math.abs(Math.atan2(y, x)) <= stair.end)
    return space('ECO-SPC-000014')
  if (
    z <= shaftTop + 1e-6 &&
    Math.abs(x - lift.x) <= lift.w / 2 &&
    Math.abs(y - lift.y) <= lift.d / 2
  )
    return space('ECO-SPC-000015')
}

// Called only on the plate after the vertical cores have been excluded.
// The Gallery (Roof Garden on RF) is the remaining net floor finish.
export function treeSpace(floor: number, x: number, y: number, zone?: string) {
  return bedAt(floor, x, y) ?? space(zone ?? commonSpace(floor))
}
