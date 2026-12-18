import { plates, type Mode } from './site.js'

// The studio plane and the structural decks must agree on which levels are visible.
const isolated: Record<Mode, boolean> = {
  orbit: true,
  plan: true,
  landscape: true,
  walk: false,
  campus: false,
  exploded: false,
  assembly: false,
  envelope: false,
  tree: false,
  water: false,
  energy: false,
  climate: false,
}

export function singleLevel(mode: Mode, index: number, amount: number, heading = 0) {
  if (typeof mode !== 'string' || !Object.hasOwn(isolated, mode))
    throw new RangeError('Unknown view mode')
  if (!Number.isInteger(index) || index < 0 || index >= plates.length)
    throw new RangeError('Invalid level index')
  if (!Number.isFinite(amount) || amount < 0 || amount > 1)
    throw new RangeError('Expected explosion amount from 0 to 1')
  if (!Number.isFinite(heading)) throw new RangeError('Invalid heading')
  return isolated[mode]
}
