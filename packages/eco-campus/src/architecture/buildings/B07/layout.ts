import { Group } from 'three'
import { polar, type Point } from '../../../core/site.js'
import { kit } from '../../../expansion/architecture.js'
import { retainResources } from '../../../three/resources.js'
import { carrier, domePlan, domeSeats, placeChairs } from './index.js'

export type DomeLayout = 'seated' | 'open'
export type DomePosition = {
  id: string
  at: Point
  angle: number
  depth: number
  width: number
  height: number
  kind: 'host' | 'guest' | 'companion' | 'device'
  sitting: boolean
}
// Round up the 1.30 by 0.90 device diagonal to a 1.60 m turning circle.
export const domeProbe = { diameter: 0.9, height: 2.05, turn: 1.6 } as const

// Park upright, facing the disc. The back projects farther than the seat pan,
// so offset the pedestal 70 mm towards the front of each bay.
const rows = [
  ['W6', 'E1', 'E2'],
  ['W5', 'W4', 'E3', 'E4'],
  ['W3', 'W2', 'W1', 'E6', 'E5'],
]
export const parking = rows.flatMap((row, i) =>
  row.map((id, j) => ({
    id,
    row: i,
    at: [(j - (row.length - 1) / 2) * carrier.bay, 4.51 - carrier.bay * i] as Point,
  })),
)

export const changeover = [
  'Clear the room. Leave E1 in its bay and check that the aisle is empty.',
  'Complete the back row with W6 and E2 beside E1.',
  'Fill the middle row with W5, W4, E3 and E4.',
  'Park W1, E6, W2, E5 and W3 in front. Check the disc, loop and E07 before admission.',
  'Admit the group to the open floor. To reset, clear the room and reverse the rows.',
]

export function domeLayout(layout: DomeLayout, step?: number) {
  if (step !== undefined && (!Number.isInteger(step) || !changeover[step]))
    throw RangeError('Invalid changeover step')
  const parkedRows = step ?? (layout === 'open' ? rows.length : 0)
  const parked = parking.filter(({ id, row }) => id === 'E1' || row < parkedRows)
  const open = parked.length === domeSeats.length
  const chairs = domeSeats.map((seat) => {
    const slot = parked.find(({ id }) => seat.id === id)
    return slot
      ? {
          id: seat.id,
          at: [slot.at[0], slot.at[1] - carrier.postOffset] as Point,
          angle: Math.PI / 2,
        }
      : { ...seat, at: [...seat.at] as Point }
  })
  const people: DomePosition[] = []
  // The floor is already open while the hosts check it before admission.
  if (step === undefined || step === changeover.length - 1) {
    for (const seat of domeSeats) {
      const device = seat.id === 'E1'
      const sitting = device || !open
      const radius = open ? 3.85 : domePlan.seatRadius
      // E1 faces the centre at a vertex of the perimeter walk, farther
      // from E2 while still in the same bank.
      const angle = device ? -Math.PI / 4 : seat.angle
      // Allow for legs forward of the seat pan, with arms and backs measured
      // separately on the chair triangles. E1 always counts as one guest.
      people.push({
        kind: device ? 'device' : seat.id === 'E2' ? 'companion' : 'guest',
        id: seat.id,
        angle,
        sitting,
        at: polar(0, 0, device ? 3.85 : radius - (open ? 0 : 0.3), angle),
        depth: device ? 1.3 : sitting ? 1.1 : 0.6,
        width: device ? 0.9 : 0.6,
        height: sitting ? 1.46 : 1.85,
      })
    }
    for (const sign of [-1, 1])
      people.push({
        id: sign < 0 ? 'H1' : 'H2',
        at: [1.45 * sign, 1.05],
        angle: Math.PI / 2,
        sitting: false,
        kind: 'host',
        depth: 0.6,
        width: 0.6,
        height: 1.85,
      })
  }
  return { chairs, parked, people, open, step }
}

export type DomeArrangement = ReturnType<typeof domeLayout>

// Removable study layer in Dome-local metres. No changes to the registered
// Facility or the default drawing. Figures are scale models, without agents.
export function createDomeFitOut(arrangement: DomeArrangement, individualFigures = false) {
  const root = new Group()
  root.name = 'B07 / Occupied layout'
  const seating = placeChairs(root, arrangement.chairs, true, false)
  const batch = kit()
  const combined = batch(root)
  for (const person of arrangement.people) {
    const figure = individualFigures ? new Group() : root
    if (individualFigures) {
      figure.name = person.id
      root.add(figure)
    }
    const { add, box, finish } = individualFigures ? batch(figure) : combined
    const { kind, angle, sitting, at } = person
    const device = kind === 'device'
    const tint = kind === 'host' ? 0x688e80 : device || kind === 'companion' ? 0x94b4c4 : 0xd3dad4
    const [x, y] = polar(...at, sitting ? (device ? 0.12 : 0.27) : 0, angle)
    const p = (u: number, v = 0) => polar(...polar(x, y, u, angle), v, angle + Math.PI / 2)
    const z = sitting ? 0.9 : 1.25
    add('crown', tint, x, y, z, 0.17, 0.245, 0.36, angle)
    add('crown', 0xfbfaf4, ...p(-0.04), z + 0.405, 0.112, 0.105, 0.14, angle)
    if (device) {
      box(0x506f7e, x, y, 0.49, 0.52, 0.58, 0.1, angle)
      box(0x506f7e, ...p(0.27), 0.75, 0.07, 0.56, 0.56, angle)
    }
    for (const side of [-1, 1]) {
      const s = side * 0.105
      add(
        'round',
        tint,
        ...p(sitting ? -0.365 : 0, s),
        sitting ? 0.275 : 0.49,
        0.138,
        0.14,
        sitting ? 0.51 : 0.94,
        angle,
      )
      box(tint, ...p(sitting ? -0.43 : -0.055, s), 0.054, 0.24, 0.14, 0.09, angle)
      if (sitting) box(tint, ...p(-0.19, s), 0.62, 0.5, 0.17, 0.15, angle)
      add('round', tint, ...p(-0.025, side * 0.23), z - 0.04, 0.11, 0.11, 0.42, angle, 0, 0.18)
      if (device) {
        add('round', 0x496877, ...p(0.04, side * 0.325), 0.31, 0.62, 0.62, 0.05, angle, Math.PI / 2)
        add(
          'round',
          0x496877,
          ...p(-0.41, side * 0.255),
          0.09,
          0.18,
          0.18,
          0.05,
          angle,
          Math.PI / 2,
        )
      }
    }
    if (individualFigures) finish()
  }
  combined.finish()
  return { root, seating, dispose: retainResources(root) }
}
