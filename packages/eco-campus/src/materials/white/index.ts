import * as T from 'three'

export function matte(color: number) {
  return new T.MeshLambertMaterial({ color, side: T.FrontSide })
}
export const clay = matte(0xfaf9f5),
  porcelain = matte(0xffffff),
  stone = matte(0xdfded7),
  shadow = matte(0xbabfbc)
export const foliage = matte(0xf2f2eb),
  branch = matte(0xd1cfc3),
  steel = matte(0x9ca7a6),
  glazing = matte(0x99b0b2)
export const bench = matte(0xe3d9c6)
export const water = new T.MeshPhongMaterial({ color: 0x9bbdbf, shininess: 43, specular: 0xc1d5d3 })
export const screen = new T.MeshPhongMaterial({
  color: 0xdcebea,
  specular: 0xffffff,
  shininess: 48,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.37,
  depthWrite: false,
})
