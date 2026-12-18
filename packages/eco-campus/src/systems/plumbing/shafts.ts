import { type Point } from '../../core/site.js'
export const shaftHead = { height: 1.48, width: 1.39, depth: 0.45, thickness: 0.08 } as const
// Distances between wall faces. Each bay sits immediately outside the rear wall of its WC.
export const shafts = [160.02, 199.98].map((deg, i) => {
  const angle = (deg * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const offset = i ? 0.53 : -0.53
  const at = (t: number, v: number): Point => {
    const u = t + offset
    return [(14.76 + v) * c + u * s, (14.76 + v) * s - u * c]
  }
  const [x, y] = at(0, 0)
  return {
    offset,
    spaceCode: i ? 'ECO-SPC-000017' : 'ECO-SPC-000016',
    id: i ? 'S2' : 'S1',
    name: i ? 'South' : 'North',
    angle,
    x,
    y,
    at,
    turn: angle - Math.PI / 2,
    width: 1.36,
    depth: 0.42,
    cutW: 1.24,
    cutD: 0.3,
  }
})
export const serviceArea = shafts.reduce((v, s) => v + s.cutW * s.cutD, 0)
