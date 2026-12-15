import type { Group } from 'three'
import { site } from '../../../core/site.js'
import { pavilion } from '../pavilion.js'

export function focusZone(parent: Group) {
  pavilion(parent, site.allocations.B02, 'posts')
}
