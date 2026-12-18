import {
  requireSubspaceIdentity,
  type SpaceIdentity,
  type SubspaceIdentity,
} from '../core/spaces.js'

// Facility-local metres from the drawing centre, east and north positive.
// The perimeter of each floor inlay is also the limit of its address.
const rectangles = {
  // Rain Laboratory, south demonstration benches and north analysis benches.
  'ECO-SUB-000064': [0, -5, 35.2, 6],
  'ECO-SUB-000065': [0, 5, 35.2, 6],
  // Laundry, eastern end of the two rack runs.
  'ECO-SUB-000066': [14.6, 0, 8.8, 10.4],
  // Harvest Processing, west of the entry and either side of the cart route.
  'ECO-SUB-000077': [-3.9, -2.8, 5.4, 3.2],
  'ECO-SUB-000078': [-3.9, 2.8, 5.4, 3.2],
  // Receiving Hall and Repair Workshop.
  'ECO-SUB-000079': [-9.5, 0, 13, 6],
  'ECO-SUB-000080': [0, -7.9, 9.6, 2.8],
  // Electrical Plant Room, north and southeast of the service routes.
  'ECO-SUB-000084': [0, 7.7, 20, 7.4],
  'ECO-SUB-000085': [5.6, -7.7, 8, 6.2],
  // Water Processing Hall, clear of both legs of the filter route.
  'ECO-SUB-000086': [-7.4, 0, 12.4, 20],
  'ECO-SUB-000087': [7.6, -6, 12.4, 8],
  // Resource Sorting Hall, with an east-west collection aisle.
  'ECO-SUB-000088': [-4.3, 8.8, 6.2, 7.6],
  'ECO-SUB-000089': [4.3, 8.8, 6.2, 7.6],
  'ECO-SUB-000090': [0, -8.8, 14.8, 7.6],
} as const satisfies Record<string, readonly [x: number, y: number, width: number, depth: number]>

export type SubspaceFootprint = Readonly<{
  code: keyof typeof rectangles
  part: SubspaceIdentity
  x: number
  y: number
  width: number
  depth: number
}>

const byFacility = new Map<string, SubspaceFootprint[]>()
for (const code of Object.keys(rectangles) as (keyof typeof rectangles)[]) {
  const [x, y, width, depth] = rectangles[code]
  const part = requireSubspaceIdentity(code)
  const siblings = byFacility.get(part.facilityIdentifier) ?? []
  siblings.push({ code, part, x, y, width, depth })
  byFacility.set(part.facilityIdentifier, siblings)
}

export function subspaceFootprints(facilityIdentifier: string): readonly SubspaceFootprint[] {
  return byFacility.get(facilityIdentifier) ?? []
}

export function withinSpace(parent: SpaceIdentity, x: number, y: number) {
  // Include the perimeter. Allow for subtraction of the EC-LOCAL origin.
  for (const pad of subspaceFootprints(parent.facilityIdentifier)) {
    if (
      pad.part.spaceIdentifier === parent.identifier &&
      Math.abs(x - pad.x) <= pad.width / 2 + 1e-9 &&
      Math.abs(y - pad.y) <= pad.depth / 2 + 1e-9
    )
      return pad.part
  }
  return parent
}
