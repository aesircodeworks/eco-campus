import { difference, intersection } from 'polyclip-ts'
import { requireSpaceIdentity } from '../core/spaces.js'
import { bowl, forum, polar, stepSize, TAU } from '../core/site.js'
import { dimensions, expansionPlan } from '../expansion/plan.js'
import { receiver } from '../systems/stormwater/index.js'
import { forumAisleHalfWidth } from './footprints.js'
import { prepare, rectangle, type Outline } from './outlines.js'
import { subspaceFootprints } from './subspace-footprints.js'

// Local metres, with the positive Y axis pointing north. A single Space
// may contain several separate floor panels, e.g. the dry storage racks.
function finish(code: string, outline: Outline, tint: number) {
  const space = requireSpaceIdentity(code)
  const parts = subspaceFootprints(space.facilityIdentifier).filter(
    (p) => p.part.spaceIdentifier === space.identifier,
  )
  const paving = parts.length
    ? difference(outline, ...parts.map((p) => rectangle(p.x, p.y, p.width, p.depth)))
    : outline
  return { code, space, paving, tint, contains: prepare(outline) }
}
const porcelain = 0xf9f8f3,
  stone = 0xd6d9d1,
  linen = 0xe7e5db
const hall = dimensions(expansionPlan.footprints.V1.rect)
const care = dimensions(expansionPlan.footprints.V2.rect)
const stores = dimensions(expansionPlan.footprints.S1.rect)
export const kitchenEdge = 5.9,
  loungeEdge = -6,
  entranceHalfWidth = 1
const strip = (left: number, right: number, d: number) =>
  rectangle((left + right) / 2, 0, right - left, d)

export const counter = { width: 7.4, depth: 1.17, y: -7.4, clearance: 1.2 }
export const cold = { west: 1.3, east: 6.95, aisle: 1.2, back: 4.8, wall: 0.1 }
export const rack = { first: 2.55, pitch: 3, width: 2.23, shelf: 2.31, depth: 3.05 }
export const rackCount = (halfWidth: number) =>
  Math.max(1, Math.floor((halfWidth - 1) / rack.pitch))
const dry: Outline = [],
  chillers: Outline = []
for (const t of [-1, 1]) {
  chillers.push(
    ...rectangle(
      (cold.west + cold.east) / 2,
      (t * (cold.back + cold.aisle)) / 2,
      cold.east - cold.west,
      cold.back - cold.aisle,
    ),
  )
  for (const s of [-1, 1])
    for (let j = 0; j < rackCount(stores.width / 2); j++)
      dry.push(
        ...rectangle(
          s * (rack.first + j * rack.pitch),
          t * stores.depth * 0.275,
          rack.shelf,
          rack.depth,
        ),
      )
}

export const finishes: Record<string, ReturnType<typeof finish>[]> = {
  B04: [
    finish(
      'ECO-SPC-000085',
      rectangle(
        0,
        counter.y - counter.clearance / 2,
        counter.width,
        counter.depth + counter.clearance,
      ),
      porcelain,
    ),
  ],
  V1: [
    finish('ECO-SPC-000100', strip(kitchenEdge, hall.width / 2, hall.depth), stone),
    finish('ECO-SPC-000102', strip(-hall.width / 2, loungeEdge, hall.depth), linen),
    finish('ECO-SPC-000101', strip(loungeEdge, kitchenEdge, hall.depth), porcelain),
  ],
  V2: [
    finish('ECO-SPC-000104', strip(-care.width / 2, -entranceHalfWidth, care.depth), linen),
    finish('ECO-SPC-000105', strip(entranceHalfWidth, care.width / 2, care.depth), stone),
    finish('ECO-SPC-000103', strip(-entranceHalfWidth, entranceHalfWidth, care.depth), porcelain),
  ],
  F3: [finish('ECO-SPC-000194', chillers, porcelain)],
  S1: [finish('ECO-SPC-000196', dry, stone)],
  // Measure to the wall centrelines of the trial receiver. Its maintenance
  // reserve is part of the Level only.
  W2: [finish('ECO-SPC-000201', rectangle(0, 0, receiver.width, receiver.depth), stone)],
}
export function finishAt(id: string, x: number, y: number) {
  return finishes[id]?.find((f) => f.contains(x, y))?.space
}

export const solar = {
  x: 8.2,
  width: 14,
  depth: 3.6,
  thickness: 0.15,
  tilt: -0.16,
  rows: Array.from({ length: 11 }, (_, j) => (j === 0 ? -24 : -14.7 + (j - 1) * 4.4)),
}
const projection =
  solar.depth * Math.cos(solar.tilt) + solar.thickness * Math.abs(Math.sin(solar.tilt))
export const solarBanks = [-1, 1].map((sign) => {
  const x = sign * solar.x,
    code = sign < 0 ? 'ECO-SUB-000081' : 'ECO-SUB-000082'
  return {
    x,
    code,
    contains: prepare(solar.rows.flatMap((y) => rectangle(x, y, solar.width, projection))),
  }
})

// The east apron is clear of the descending ramp. On the west only the
// top landing of the central stair is concourse. The flanks are seating.
const arc = (r: number) => Array.from({ length: 256 }, (_, i) => polar(0, 0, r, (TAU * i) / 256))
export const performance: Outline = [[arc(bowl.radius)]]
const rim: Outline = [[arc(forum.radius), arc(forum.radius - stepSize)]]
export const eastApron = intersection(
  rim,
  rectangle(forum.radius / 2, 0, forum.radius, 2 * forum.radius),
)
export const westLanding = intersection(
  rim,
  rectangle(-forum.radius / 2, 0, forum.radius, 2 * forumAisleHalfWidth),
)
export const onConcourse = prepare([...eastApron, ...westLanding])
