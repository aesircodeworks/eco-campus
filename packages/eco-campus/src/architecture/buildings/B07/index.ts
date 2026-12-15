import type { Group } from 'three'
import { shell } from '../../dome/shell.js'

export function secondaryDome(parent: Group) {
  return shell(parent, false)
}
