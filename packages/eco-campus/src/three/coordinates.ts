import { Vector3 } from 'three'
import type { XYZ } from '../core/site.js'

export const world = (x: number, y: number, z: number) => new Vector3(x, z, -y)
export const local = (v: Vector3): XYZ => [v.x, -v.z, v.y]
