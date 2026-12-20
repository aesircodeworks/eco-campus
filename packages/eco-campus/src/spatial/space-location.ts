import {
  requireSpaceIdentity,
  requireSubspaceIdentity,
  type SpaceIdentity,
  type SubspaceIdentity,
} from '../core/spaces.js'
import {
  domeGate,
  forumAisleHalfWidth,
  forumStage,
  homeTerraceEdge,
  homes,
  homePartition,
  cropBeds,
  cropRows,
  focusBays,
  gardenBeds,
} from '../architecture/footprints.js'
import { finishAt, onConcourse, solar, solarBanks } from '../architecture/facility-plans.js'
import { withinSpace } from '../architecture/subspace-footprints.js'
import { shaftTop } from '../architecture/structure/members.js'
import { bowl, forum, grade, plates, site, TAU } from '../core/site.js'
import { bedAt, commonSpace } from '../architecture/buildings/B01/plan.js'
import { domePlan } from '../architecture/buildings/B07/index.js'
import { inRootBed } from '../architecture/buildings/B01/atrium.js'
import { shaftHead, shafts } from '../systems/plumbing/shafts.js'
import { stair, lift } from './collision/layout.js'
import { dimensions, expansionPlan, type FootprintId } from '../expansion/plan.js'
import type { LevelIdentity } from '../core/levels.js'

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

// EC-LOCAL coordinates rotated into the dome's local drawing, with E07 at -Y.
function dome(x: number, y: number) {
  const r = Math.hypot(x, y),
    angle = Math.atan2(y, x) - domePlan.yaw
  const { inner, outer, beds, opening, exitOpening } = domePlan.garden
  if (r >= inner && r <= outer) {
    // The walk between displays 4 and 5 remains part of the Botanical Garden.
    if (Math.sin(angle) > Math.cos(exitOpening / 2)) return space('ECO-SPC-000091')
    const across = ((angle + Math.PI / 2 + TAU) % TAU) - opening / 2
    const step = (TAU - opening) / beds
    if (across >= 0 && across < TAU - opening) {
      const gap = across % step
      if (gap < 0.0085 || gap > step - 0.0085) return space('ECO-SPC-000091')
      return part(gardenBeds[Math.floor(across / step)])
    }
  }
  if (r <= domePlan.stage) return part('ECO-SUB-000049')
  if (r >= domePlan.pathInner && r <= domePlan.pathOuter) return part('ECO-SUB-000052')
  if (
    Math.abs(r - domePlan.seatRadius) <= 0.5 &&
    Math.abs(Math.sin(angle)) <= Math.sin((domePlan.seatPitch * domePlan.seats) / 4)
  )
    return part(Math.cos(angle) > 0 ? 'ECO-SUB-000050' : 'ECO-SUB-000051')
  return space('ECO-SPC-000090')
}

// The gap in the sill has straight jambs. Include the whole threshold up to
// the tangent at the gate, including the cart lane just outside the arc.
export function onDomeThreshold(east: number, north: number) {
  const [cx, cy] = site.dome.center_xyz
  return (
    Math.abs(east - cx) <= domeGate.halfWidth &&
    Math.abs(north - cy) <= site.dome.radius &&
    Math.hypot(east - cx, north - cy) >= site.dome.radius - domeGate.sillDepth
  )
}

function onStage(x: number, y: number) {
  return (
    Math.abs(x - forumStage.x) <= forumStage.width / 2 + 1e-9 && Math.abs(y) <= forumStage.depth / 2
  )
}
function seatingBank(x: number, y: number) {
  return x < 0 && Math.hypot(x, y) > bowl.radius && Math.abs(y) >= forumAisleHalfWidth
}

// Match only the built surfaces to their parent datums. The ramp, central
// steps and air between tiers must not acquire a Level by rounding height.
export function forumDatum(east: number, north: number, z: number) {
  const x = east - forum.x,
    y = north - forum.y
  if (onStage(x, y) && Math.abs(z - (bowl.z + forumStage.height)) < 1e-6) return bowl.z
  if (seatingBank(x, y) && Math.abs(z - grade(east, north)) < 1e-6) return bowl.rim_z
  return z
}

/** Unsubdivided portions of a Space retain their own address. */
export function spaceOnPlan(
  key: string,
  level: LevelIdentity,
  east: number,
  north: number,
): Match | undefined {
  if (key === 'D01') {
    if (onDomeThreshold(east, north))
      return space(north < site.dome.center_xyz[1] ? 'ECO-SPC-000092' : 'ECO-SPC-000093')
    return
  }
  const centre =
    site.allocations[key as keyof typeof site.allocations] ??
    dimensions(expansionPlan.footprints[key as FootprintId].rect)
  const x = east - centre.x,
    y = north - centre.y
  if (key in homes) {
    const index =
      y < homeTerraceEdge
        ? 4
        : Math.abs(x) < homePartition.halfWidth
          ? y >= homePartition.washroom
            ? 3
            : 0
          : x < 0
            ? 1
            : 2
    return space(homes[key][index])
  }
  const finish = finishAt(key, x, y)
  if (finish) return withinSpace(finish, x, y)
  switch (key) {
    case 'B02': {
      const bay = focusBays.x.findIndex((px) => Math.abs(px - x) <= focusBays.halfWidth)
      if (bay >= 0 && Math.abs(Math.abs(y) - focusBays.y) <= focusBays.halfDepth)
        return part((y < 0 ? focusBays.south : focusBays.north)[bay])
      return space('ECO-SPC-000081')
    }
    case 'B03':
      return space(y > 2.2 ? 'ECO-SPC-000083' : 'ECO-SPC-000082')
    case 'B04':
      return space('ECO-SPC-000084')
    case 'B05':
      return space('ECO-SPC-000086')
    case 'B06': {
      const r = Math.hypot(x, y)
      if (level.elevationM === site.forum_floor.z) {
        if (r > site.forum_floor.radius) return
        return onStage(x, y) ? part('ECO-SUB-000048') : space('ECO-SPC-000089')
      }
      if (seatingBank(x, y)) return part(y > 0 ? 'ECO-SUB-000046' : 'ECO-SUB-000047')
      if (onConcourse(x, y)) return space('ECO-SPC-000087')
      return
    }
    case 'B07':
      return dome(x, y)
    case 'A1':
      if (x >= 19) return space('ECO-SPC-000095')
      if (Math.abs(Math.abs(x) - 5) <= 2.65 && Math.abs(y - 3) <= 0.8) return part('ECO-SUB-000061')
      if (x >= -25.25 && x <= -14.95 && Math.abs(y - 7) <= 1.05) return part('ECO-SUB-000063')
      if (x >= -22 && x <= -8 && Math.abs(y) <= 3.5) return part('ECO-SUB-000062')
      return space('ECO-SPC-000094')
    case 'A2':
      if (y >= 3 && Math.abs(x) <= 1.5) return space('ECO-SPC-000096')
      if (y >= 3 && Math.abs(x - 24) <= 1.5) return space('ECO-SPC-000097')
      return
    case 'B1':
      return withinSpace(space('ECO-SPC-000098'), x, y)
    case 'B2':
      return space('ECO-SPC-000099')
    case 'F1':
    case 'F2': {
      const i = cropRows.x.findIndex((px) => Math.abs(x - px) <= cropRows.halfWidth)
      if (i >= 0 && Math.abs(y) <= cropRows.halfDepth) return part(cropBeds[key][i])
      if (Math.abs(x) <= cropRows.aisle)
        return part(key === 'F1' ? 'ECO-SUB-000071' : 'ECO-SUB-000076')
      return space(key === 'F1' ? 'ECO-SPC-000191' : 'ECO-SPC-000192')
    }
    case 'F3':
      return withinSpace(space('ECO-SPC-000193'), x, y)
    case 'S1':
      return withinSpace(space('ECO-SPC-000195'), x, y)
    case 'S2':
      return withinSpace(space('ECO-SPC-000197'), x, y)
    case 'E1': {
      const bank = solarBanks.find((b) => b.contains(x, y))
      if (bank) return part(bank.code)
      if (Math.abs(x) < solar.x - solar.width / 2 - 1e-9) return part('ECO-SUB-000083')
      return space('ECO-SPC-000198')
    }
    case 'E2':
      return withinSpace(space('ECO-SPC-000199'), x, y)
    case 'W1':
      return withinSpace(space('ECO-SPC-000200'), x, y)
    case 'W3':
      return withinSpace(space('ECO-SPC-000202'), x, y)
  }
}
