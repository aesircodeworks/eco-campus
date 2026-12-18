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
  const { inner, outer, beds, opening } = domePlan.garden
  if (r >= inner && r <= outer) {
    const across = ((angle + Math.PI / 2 + TAU) % TAU) - opening / 2
    const step = (TAU - opening) / beds
    if (across >= 0 && across < TAU - opening) {
      const gap = across % step
      if (gap < 0.0085 || gap > step - 0.0085) return space('ECO-SPC-000091')
      return part(
        [
          'ECO-SUB-000053',
          'ECO-SUB-000054',
          'ECO-SUB-000055',
          'ECO-SUB-000056',
          'ECO-SUB-000057',
          'ECO-SUB-000058',
          'ECO-SUB-000059',
          'ECO-SUB-000060',
        ][Math.floor(across / step)],
      )
    }
  }
  if (r <= domePlan.stage) return part('ECO-SUB-000049')
  if (r >= 5.16 && r <= 6.86) return part('ECO-SUB-000052')
  if (
    Math.abs(r - domePlan.seatRadius) <= 0.5 &&
    Math.abs(Math.sin(angle)) <= Math.sin((domePlan.seatPitch * domePlan.seats) / 4)
  )
    return part(Math.cos(angle) > 0 ? 'ECO-SUB-000050' : 'ECO-SUB-000051')
  return space('ECO-SPC-000090')
}

// Distinct UUIDs even though the homes use the same local drawing.
// Columns are shared entrance, west bedroom, east bedroom, washroom, shaded terrace.
const homes: Record<string, readonly string[]> = {
  H01: ['ECO-SPC-000106', 'ECO-SPC-000107', 'ECO-SPC-000108', 'ECO-SPC-000109', 'ECO-SPC-000110'],
  H02: ['ECO-SPC-000111', 'ECO-SPC-000112', 'ECO-SPC-000113', 'ECO-SPC-000114', 'ECO-SPC-000115'],
  H03: ['ECO-SPC-000116', 'ECO-SPC-000117', 'ECO-SPC-000118', 'ECO-SPC-000119', 'ECO-SPC-000120'],
  H04: ['ECO-SPC-000121', 'ECO-SPC-000122', 'ECO-SPC-000123', 'ECO-SPC-000124', 'ECO-SPC-000125'],
  H05: ['ECO-SPC-000126', 'ECO-SPC-000127', 'ECO-SPC-000128', 'ECO-SPC-000129', 'ECO-SPC-000130'],
  H06: ['ECO-SPC-000131', 'ECO-SPC-000132', 'ECO-SPC-000133', 'ECO-SPC-000134', 'ECO-SPC-000135'],
  H07: ['ECO-SPC-000136', 'ECO-SPC-000137', 'ECO-SPC-000138', 'ECO-SPC-000139', 'ECO-SPC-000140'],
  H08: ['ECO-SPC-000141', 'ECO-SPC-000142', 'ECO-SPC-000143', 'ECO-SPC-000144', 'ECO-SPC-000145'],
  H09: ['ECO-SPC-000146', 'ECO-SPC-000147', 'ECO-SPC-000148', 'ECO-SPC-000149', 'ECO-SPC-000150'],
  H10: ['ECO-SPC-000151', 'ECO-SPC-000152', 'ECO-SPC-000153', 'ECO-SPC-000154', 'ECO-SPC-000155'],
  H11: ['ECO-SPC-000156', 'ECO-SPC-000157', 'ECO-SPC-000158', 'ECO-SPC-000159', 'ECO-SPC-000160'],
  H12: ['ECO-SPC-000161', 'ECO-SPC-000162', 'ECO-SPC-000163', 'ECO-SPC-000164', 'ECO-SPC-000165'],
  H13: ['ECO-SPC-000166', 'ECO-SPC-000167', 'ECO-SPC-000168', 'ECO-SPC-000169', 'ECO-SPC-000170'],
  H14: ['ECO-SPC-000171', 'ECO-SPC-000172', 'ECO-SPC-000173', 'ECO-SPC-000174', 'ECO-SPC-000175'],
  H15: ['ECO-SPC-000176', 'ECO-SPC-000177', 'ECO-SPC-000178', 'ECO-SPC-000179', 'ECO-SPC-000180'],
  H16: ['ECO-SPC-000181', 'ECO-SPC-000182', 'ECO-SPC-000183', 'ECO-SPC-000184', 'ECO-SPC-000185'],
  H17: ['ECO-SPC-000186', 'ECO-SPC-000187', 'ECO-SPC-000188', 'ECO-SPC-000189', 'ECO-SPC-000190'],
}
const cropBeds = {
  F1: ['ECO-SUB-000067', 'ECO-SUB-000068', 'ECO-SUB-000069', 'ECO-SUB-000070'],
  F2: ['ECO-SUB-000072', 'ECO-SUB-000073', 'ECO-SUB-000074', 'ECO-SUB-000075'],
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
    const index = y < homeTerraceEdge ? 4 : Math.abs(x) < 1.38 ? (y >= 1.8 ? 3 : 0) : x < 0 ? 1 : 2
    return space(homes[key][index])
  }
  const finish = finishAt(key, x, y)
  if (finish) return withinSpace(finish, x, y)
  switch (key) {
    case 'B02': {
      const bay = [-5, 0, 5].findIndex((px) => Math.abs(px - x) <= 1.84)
      if (bay >= 0 && Math.abs(Math.abs(y) - 4.9 + 0.8) <= 1.42)
        return part(
          (y < 0
            ? ['ECO-SUB-000040', 'ECO-SUB-000041', 'ECO-SUB-000042']
            : ['ECO-SUB-000043', 'ECO-SUB-000044', 'ECO-SUB-000045'])[bay],
        )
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
      const i = [-10, -4, 4, 10].findIndex((px) => Math.abs(x - px) <= 2.25)
      if (i >= 0 && Math.abs(y) <= 24.5) return part(cropBeds[key][i])
      if (Math.abs(x) <= 1.75) return part(key === 'F1' ? 'ECO-SUB-000071' : 'ECO-SUB-000076')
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
