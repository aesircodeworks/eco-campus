import { intersection } from 'polyclip-ts'
import { bowl, forum, polar, stepSize, TAU } from '../core/site.js'
import { forumAisleHalfWidth } from './footprints.js'
import { prepare, rectangle, type Outline } from './outlines.js'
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
