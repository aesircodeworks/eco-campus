import type * as T from 'three'
import { deckWater } from '../water/decks.js'
import { decks } from './beds.js'
import type { LayerState, Mode } from '../../core/site.js'
import { facadeRadius, normalLayers, type Layout } from '../../spatial/collision/layout.js'
import { polar, plates } from '../../core/site.js'

export function outdoorStudy(levels: T.Group[], layout: Layout) {
  const state = {
    planting: true,
    beds: true,
    furniture: true,
    drainage: false,
    irrigation: false,
    plan: false,
  }
  const water = decks.map((i) => deckWater(levels[i], i))
  const groups: T.Object3D[] = []
  const outside = new Set<string>()
  for (const i of decks)
    levels[i].traverse((obj) => {
      if (obj.userData.outdoor) outside.add(obj.name)
      if (['Raised bed', 'Outdoor planting', 'Bench slats'].includes(obj.name)) groups.push(obj)
    })
  const zones = layout.zones.filter((z) => outside.has(z.id))
  function sync(mode: Mode, layers: LayerState, schematic: boolean) {
    const active = mode === 'landscape'
    for (const part of groups) {
      if (part.name === 'Raised bed') part.visible = !schematic && (!active || state.beds)
      else if (part.name === 'Bench slats')
        part.visible = !schematic && (active ? state.beds && state.furniture : layers.furniture)
      else part.visible = !schematic && (active ? state.beds && state.planting : layers.trees)
    }
    for (const w of water) {
      w.node.visible = !schematic
      w.drain.visible = active && state.drainage
      w.irrigation.visible = active && state.irrigation
    }
  }
  function viewpoint(i: number, angle: number) {
    const radius = i === 4 ? (Math.cos(angle) > 0.8 ? 11.26 : 10.14) : facadeRadius(i, angle) + 1.06
    for (const offset of [0, 0.06, -0.06, 0.12, -0.12, 0.18, -0.18]) {
      const [x, y] = polar(0, 0, radius, angle + offset)
      const z = plates[i].z
      if (layout.surface(x, y, z, normalLayers) === z) return { x, y, z }
    }
    throw new Error('No promenade viewpoint for deck ' + i + ' angle ' + angle)
  }
  return { zones, state, sync, water, viewpoint }
}
