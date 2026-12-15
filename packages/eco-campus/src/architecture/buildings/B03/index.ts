import type { Group } from 'three'
import { site } from '../../../core/site.js'
import { pavilion } from '../pavilion.js'

export function innovationHub(parent: Group) {
  pavilion(parent, site.allocations.B03, 'fins')
}
