import { tagFacility } from '../../three/facility.js'
import type { Group } from 'three'
import { buildings } from '../../core/site.js'
import { group, disc, ring, clay, water } from '../../three/primitives.js'
import { focusZone } from './B02/index.js'
import { innovationHub } from './B03/index.js'
import { connectLounge } from './B04/index.js'
import { workDeck } from './B05/index.js'
import { amphitheatre } from './B06/index.js'
import { secondaryDome } from './B07/index.js'

const builders = {
  B02: focusZone,
  B03: innovationHub,
  B04: connectLounge,
  B05: workDeck,
  B06: amphitheatre,
}

export function buildingsModel(parent: Group, includePavilions = true) {
  // B01 has separate storeys and moving parts. B07 uses its own dome assembly.
  for (const b of buildings) {
    if (b.id === 'B01' || b.id === 'B07') continue
    // The forum steps and basin floors fill permanent holes in the terrain.
    if (!includePavilions && b.id !== 'B06' && !b.id.startsWith('W')) continue
    const node = group(parent, b.id, true)
    if (b.id.startsWith('W')) {
      ring(node, clay, b.x, b.y, b.top_z, b.radius, 0.17, 0.36)
      disc(node, water, b.x, b.y, b.base_z, b.radius - 0.17, 0.14)
    } else {
      tagFacility(node, b.id)
      builders[b.id as keyof typeof builders](node)
    }
  }
  if (includePavilions) secondaryDome(parent)
}
