import type { Group } from 'three'
import { site } from '../../../core/site.js'
import { pavilion } from '../pavilion.js'

export function connectLounge(parent: Group) {
  pavilion(parent, site.allocations.B04, 'rings')
}
