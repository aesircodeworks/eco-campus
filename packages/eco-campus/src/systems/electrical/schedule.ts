import { plates, type XYZ, type Point } from '../../core/site.js'
import { railPath } from '../../architecture/buildings/B01/stairs.js'
import { lift, lastLift } from '../../spatial/collision/layout.js'
import { lamps, railRadii, type Lamp } from '../lighting/lamps.js'
import { circuits } from '../lighting/solar.js'
import { shafts } from '../plumbing/shafts.js'
import { pump, vault } from '../irrigation/water.js'
import { plant } from '../energy/energy.js'
import {
  foot,
  head,
  gates,
  threshold,
  westLink,
  west,
  eastBay,
  westBay,
  descent,
  length,
} from '../../safety/index.js'

// Logical connections in EC-LOCAL. Board coordinates are drawing anchors beside
// the cores. They don't claim space inside the existing wet service shafts.
export const supply = { plant, siteAllowanceKW: 15, emergencyKWh: 2 }
export const boards = plates.map(({ id, z }, floor) => ({
  id: 'DB-' + id,
  essential: 'EB-' + id,
  floor,
  at: [...shafts[0].at(-1.2, 0), z + 1.3] as XYZ,
  emergencyAt: [...shafts[1].at(1.2, 0), z + 1.3] as XYZ,
}))

export const groups = {
  ...circuits,
  fans: 'Ventilation',
  cooling: 'Cooling',
  sockets: 'Workstations',
  lift: 'Passenger lift',
  reuse: 'Irrigation pump',
  recovery: 'Return pump',
  east: 'East stair',
  west: 'West descent',
  exits: 'Exit thresholds',
  calls: 'Assistance calls',
}
export type Group = keyof typeof groups
export type Equipment = { id: string; name: string; at: XYZ; watts: number }
export type Branch = {
  id: string
  floor: number
  group: Group
  emergency: boolean
  board: string
  source: string
  protectionClass: string
  protection: string
  control: string
  items: Equipment[]
  kW: number
}

const rating: Record<Lamp['kind'], number> = {
  Pendant: 18,
  Downlight: 12,
  'Grazing light': 12,
  Uplight: 18,
  Planter: 5,
  Step: 3,
  Canopy: 15,
}

function scheduleBranches() {
  const result: Branch[] = []
  for (const [i, plate] of plates.entries()) {
    const here = (p: Point, h = 2.4): XYZ => [...p, plate.z + h]
    const item = (name: string, at: XYZ, watts: number) => ({ name, at, watts })
    function add(group: Group, control: string, items: Omit<Equipment, 'id'>[], emergency = false) {
      if (!items.length) return
      const board = emergency ? boards[i].essential : boards[i].id
      const id = plate.id + '-' + group.toUpperCase()
      const protection =
        group === 'cooling' ||
        group === 'fans' ||
        group === 'lift' ||
        group === 'recovery' ||
        group === 'reuse'
          ? 'Motor feeder'
          : group === 'sockets'
            ? 'Outlet circuit'
            : 'Branch'
      result.push({
        id,
        group,
        floor: i,
        control,
        board,
        emergency,
        source: emergency ? 'Transfer bus' : 'Main bus',
        protectionClass: protection,
        protection: 'Q-' + id,
        items: items.map((it, j) => ({ ...it, id: id + '-' + String(j + 1).padStart(2, '0') })),
        kW: items.reduce((n, e) => n + e.watts, 0) / 1000,
      })
    }
    for (const key of Object.keys(circuits) as (keyof typeof circuits)[]) {
      const points = lamps
        .filter((l) => l.circuit === key && l.floor === i)
        .map((l) => item(l.kind, [l.x, l.y, l.z], rating[l.kind]))
      if (key === 'tree')
        points.push(
          item('Atrium ring', [8.201, 0, plate.z + 0.101], Math.round(2 * Math.PI * 8.201 * 6)),
        )
      if (key === 'steps' && i < plates.length - 1)
        for (const radius of railRadii) {
          const line = railPath(radius, 0.879, false)
          points.push(
            item(
              'Rail strip',
              [line[0][0], line[0][1], plate.z + line[0][2]],
              Math.round(length(line) * 6),
            ),
          )
        }
      add(key, 'Daylight and storm dimming', points)
    }
    if (i < plates.length - 1) {
      add(
        'fans',
        'Occupied hours and vent position',
        shafts.map((s) => item(s.id + ' air unit', here(s.at(0, 0), 3.9), 750)),
      )
      add(
        'cooling',
        'Floor cooling request',
        shafts.map((s) => item(s.id + ' cooling unit', here(s.at(0.65, 0.8), 3.9), 8000)),
      )
      add('sockets', 'Occupied hours and standby', [
        item('Floor plug allowance', here(shafts[0].at(1.1, 0), 0.6), [4000, 6500, 7000, 5000][i]),
      ])
    }
    if (i === lastLift)
      add('lift', 'Trip duty and standby', [
        item('Lift drive', [lift.x, lift.y, plate.z + 4], 11000),
      ])
    if (!i) {
      add('reuse', 'Irrigation volume', [item('Reuse pump', pump, 1500)])
      add('recovery', 'Recovered volume', [item('Vault pump', [vault.x, vault.y, vault.base], 750)])
      add(
        'exits',
        'Maintained',
        gates.map((g) => item(g, here(threshold(g)), 8)),
        true,
      )
    }
    const east = []
    if (i) east.push(item('East arrival', here(head), 8))
    if (i < plates.length - 1) {
      east.push(item('East approach', here(foot), 8))
      const path = railPath(railRadii[0], 0.88, false)
      const mid = path[Math.floor(path.length / 2)]
      east.push(item('East half landing', [mid[0], mid[1], mid[2] + plate.z], 8))
    }
    add('east', 'Maintained', east, true)
    if (i) {
      const bridge = westLink(i).line,
        run = descent(i)
      add(
        'west',
        'Maintained',
        [
          item('Bridge entry', here(bridge[0]), 8),
          item('Bridge turn', here(bridge[3]), 8),
          item('West landing', here([run[0][0], run[0][1]]), 8),
          item('West half landing', [run[4][0], west.axis, run[4][2] + 1.2], 8),
        ],
        true,
      )
      add(
        'calls',
        'Continuous standby',
        [item('East bay', here(eastBay(i), 1.1), 10), item('West bay', here(westBay, 1.1), 10)],
        true,
      )
    } else {
      add(
        'west',
        'Maintained',
        [
          item('West foot', here([west.near + 1, west.south]), 8),
          item('P05', here(west.discharge), 8),
        ],
        true,
      )
    }
  }
  return result
}
export const schedule = scheduleBranches()
