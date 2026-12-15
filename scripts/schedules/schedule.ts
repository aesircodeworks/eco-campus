import { beds, bedStats } from '@aesircodeworks/eco-campus/landscape'
import { lengthOf } from '@aesircodeworks/eco-campus/landscape'
import { measureBotany } from '../verification/treeDimensions'
import { entrances, bayCount, bayPoint, openingBay } from '@aesircodeworks/eco-campus/interactions'
import { opening, shaftHeight } from '@aesircodeworks/eco-campus/interactions'
import { stair, stairRadius, steps, stepAngle, rise } from '@aesircodeworks/eco-campus/spatial'
import { site } from '@aesircodeworks/eco-campus/core'
import { resolve } from 'node:path'
import { writeCSV } from './csv'
import { supportOpening } from '@aesircodeworks/eco-campus/architecture'
import { createCampus } from '@aesircodeworks/eco-campus'
import {
  degrees,
  families,
  projection,
  reserveRadius,
  width,
} from '@aesircodeworks/eco-campus/architecture'
import { lift, liftStops, floors, coreArea, netArea } from '@aesircodeworks/eco-campus/spatial'
import { serviceArea, shafts } from '@aesircodeworks/eco-campus/systems'
import { plates, eyeHeight } from '@aesircodeworks/eco-campus/core'

const output = resolve(process.argv[2] || 'dist')
const {
  tree,
  outdoor,
  root,
  layout: { zones },
  services,
  frame,
} = createCampus()
const csv = (name: string, rows: (string | number)[][]) => writeCSV(output, name, rows)
csv('Floors', [
  [
    'Level',
    'Proposed use',
    'Center X (m)',
    'Center Y (m)',
    'Elevation (m)',
    'Diameter (m)',
    'Atrium diameter (m)',
    'P01 plate excluding atrium (m²)',
    'P03.11 stair and lift cuts (m²)',
    'Service cuts (m²)',
    'P03.11 net plate (m²)',
    'Selectable spaces',
  ],
  ...plates.map((p, i) => [
    p.id,
    floors[i].name,
    ...p.center,
    p.z,
    p.radius * 2,
    p.opening_radius * 2,
    +(Math.PI * (p.radius ** 2 - p.opening_radius ** 2)).toFixed(3),
    +coreArea(i).toFixed(3),
    +serviceArea.toFixed(3),
    +netArea(i).toFixed(3),
    zones.filter((z) => z.floor === i).length,
  ]),
])
csv('Spaces', [
  [
    'Level',
    'Space',
    'Concept',
    'Anchor X (m)',
    'Anchor Y (m)',
    'Floor Z (m)',
    'View X (m)',
    'View Y (m)',
    'Eye Z (m)',
  ],
  ...zones.map((z) => [
    plates[z.floor].id,
    z.title,
    z.detail,
    ...[z.x, z.y, z.z, ...z.eye, z.z + eyeHeight].map((n) => +n.toFixed(3)),
  ]),
])
csv('Support', [
  [
    'Level',
    'Room',
    'Use',
    'X (m)',
    'Y (m)',
    'Floor Z (m)',
    'Wall centerline width (m)',
    'Wall centerline depth (m)',
    'Door center X (m)',
    'Door center Y (m)',
    'Nominal opening (m)',
    'Concept',
  ],
  ...zones
    .filter((z) => z.support)
    .map((z) => [
      plates[z.floor].id,
      z.title,
      z.support!,
      ...[z.x, z.y, z.z, ...z.size!, ...z.doorway!, supportOpening].map((n) => +n.toFixed(3)),
      z.detail,
    ]),
])

csv('Shafts', [
  [
    'ID',
    'Position',
    'X',
    'Y',
    'Rotation from east (deg)',
    'Width (m)',
    'Depth (m)',
    'Slab cut width (m)',
    'Slab cut depth (m)',
    'Cut area per plate (m²)',
    'Levels',
  ],
  ...shafts.map((s) => [
    s.id,
    s.name,
    +s.x.toFixed(4),
    +s.y.toFixed(4),
    +((s.turn * 180) / Math.PI).toFixed(2),
    s.width,
    s.depth,
    s.cutW,
    s.cutD,
    s.cutW * s.cutD,
    'L00 / L01 / L02 / L03 / RF',
  ]),
])
csv('Services', [
  [
    'Level',
    'Bay',
    'Network',
    'Type',
    'From',
    'To',
    'Centerline length (m)',
    'EC-LOCAL XYZ polyline (m)',
  ],
  ...services.runs.map((r) => [
    plates[r.i].id,
    r.from.includes('Café') || r.to.includes('Café')
      ? r.key === 'vent'
        ? r.shaft
        : 'East'
      : r.shaft,
    r.key,
    r.riser ? 'Riser' : 'Branch',
    r.from,
    r.to,
    +r.pts
      .slice(1)
      .reduce((len, p, j) => len + Math.hypot(...p.map((n, k) => n - r.pts[j][k])), 0)
      .toFixed(3),
    r.pts
      .map(([x, y, z]) => [x, y, z + plates[r.i].z].map((n) => n.toFixed(3)).join(' '))
      .join(' | '),
  ]),
])

const round = (n: number) => +n.toFixed(4)
const pair = (p: number[]) => p.map(round).join(' ')
csv('Structure', [
  [
    'ID',
    'Plate supported',
    'Family',
    'Element',
    'Base Z (m)',
    'Top Z (m)',
    'Modeled measure',
    'Geometry in EC-LOCAL metres',
    'Study note',
  ],
  ...frame.members.map((m) => {
    const s = m.shape
    const dims = () => {
      switch (s.kind) {
        case 'deck':
          return (
            'Center ' +
            pair(plates[m.i].center) +
            ' | R ' +
            plates[m.i].radius +
            ' | see floor and shaft registers'
          )
        case 'pad':
          return (
            'Center ' +
            pair(s.at) +
            ' | radial width ' +
            s.w +
            ' | tangential depth ' +
            s.d +
            ' | degrees ' +
            round(degrees(s.angle))
          )
        case 'post':
          return s.axis + ' | center ' + pair(s.at) + ' | R ' + s.radius
        case 'rib':
          return (
            'Degrees ' +
            round(degrees(s.a)) +
            ' | start radius ' +
            round(s.start) +
            ' | end radius ' +
            round(s.end) +
            ' | flange width ' +
            width
          )
        case 'band':
          return 'Width ' + s.thickness + ' | centerline ' + s.path.map(pair).join(' | ')
        case 'walls':
          return 'Center ' + pair([lift.x, lift.y]) + ' | wall 0.22'
        case 'root':
          return 'Center 0 0 | provisional radius ' + reserveRadius
      }
    }
    return [
      m.id,
      plates[m.i].id,
      families[m.family],
      m.name,
      round(m.base),
      round(m.top),
      m.measure,
      dims(),
      m.description,
    ]
  }),
])
csv('Projections', [
  [
    'Plate',
    'Below',
    'Max projection past lower slab (m)',
    'Longest modeled edge beam extension (m)',
    'Extension ID',
    'Angle from east (deg)',
    'Tip X at max projection (m)',
    'Tip Y at max projection (m)',
  ],
  ...plates.slice(1).map((p, j) => {
    const i = j + 1
    const runs = frame.members
      .flatMap((m) =>
        m.i === i && m.family === 'tips' && m.shape.kind === 'rib'
          ? [{ id: m.id, length: m.shape.end - m.shape.start, a: m.shape.a }]
          : [],
      )
      .sort((a, b) => b.length - a.length)
    const longest = runs[0],
      ext = projection(i)!
    return [
      p.id,
      plates[j].id,
      round(ext.length),
      round(longest.length),
      longest.id,
      round(degrees(longest.a)),
      ...(ext.length ? ext.tip.map(round) : ['', '']),
    ]
  }),
])

csv('Vertical', [
  [
    'Level',
    'Z (m)',
    'Access',
    'West elevator X (m)',
    'West elevator Y (m)',
    'Door (m)',
    'Enclosure top (m)',
    'Crown envelope overlap (m)',
    'Stair up to',
    'Risers',
    'Riser (mm)',
    'Sector width (m)',
    'Half landing Z (m)',
    'Landing arc at centerline (m)',
  ],
  ...plates.map((p, i) => {
    const next = plates[i + 1],
      top = p.z + shaftHeight(i)
    return [
      p.id,
      p.z,
      liftStops[i] ? 'Stair and elevator' : 'Stair only',
      liftStops[i] ? lift.x : '',
      liftStops[i] ? lift.y : '',
      liftStops[i] ? opening : '',
      liftStops[i] ? top : '',
      liftStops[i] ? round(Math.max(0, top - site.tree.crown_base_z)) : '',
      next?.id ?? '',
      next ? steps : '',
      next ? round((1000 * rise) / steps) : '',
      round(stair.outer - stair.inner),
      next ? p.z + rise / 2 : '',
      next ? round(stairRadius * (stepAngle(steps / 2) - stepAngle(steps / 2 - 1))) : '',
    ]
  }),
])

csv('Envelope', [
  [
    'Level',
    'Base Z (m)',
    'Bays',
    'Fixed glazed bays',
    'Bays used for doors',
    'Door sets',
    'Façade length incl. returns (m)',
    'Glazed bay width min (m)',
    'Glazed bay width max (m)',
  ],
  ...plates.slice(0, -1).map((p, i) => {
    const portals = entrances.filter((d) => d.floor === i)
    const chords = Array.from({ length: bayCount }, (_, k) => {
      const [x, y] = bayPoint(i, k),
        [u, v] = bayPoint(i, k + 1)
      return Math.hypot(x - u, y - v)
    }).filter((_, k) => !openingBay(i, k))
    const length =
      chords.reduce((a, b) => a + b, 0) + portals.reduce((a, d) => a + d.width + 2 * d.recess, 0)
    return [
      p.id,
      p.z,
      bayCount,
      chords.length,
      bayCount - chords.length,
      portals.length,
      round(length),
      round(Math.min(...chords)),
      round(Math.max(...chords)),
    ]
  }),
])
csv('Doors', [
  [
    'Level',
    'ID',
    'Location',
    'Operation',
    'Moving panels',
    'Door center X (m)',
    'Door center Y (m)',
    'Base Z (m)',
    'Nominal width (m)',
    'Nominal height (m)',
    'Head rotation from X (degrees)',
    'Recess (m)',
  ],
  ...entrances.map((d) => [
    plates[d.floor].id,
    d.id,
    d.name,
    d.floor ? 'Automatic telescopic' : 'Automatic sliding',
    2 * d.pairs,
    round(d.x),
    round(d.y),
    plates[d.floor].z,
    d.clear,
    d.height,
    round((d.angle * 180) / Math.PI),
    d.recess,
  ]),
  ...zones
    .filter((z) => z.support)
    .map((z) => [
      plates[z.floor].id,
      z.id,
      z.title,
      'Manual telescopic',
      4,
      ...z.doorway!.map((n) => round(n)),
      z.z,
      supportOpening,
      2.34,
      round((z.angle * 180) / Math.PI - 90),
      0,
    ]),
])

csv('Tree', [
  [
    'T01 component',
    'Bottom Z (m)',
    'Top Z (m)',
    'Max radius (m)',
    'Reference',
    'Limit radius (m)',
    'Radial margin (m)',
  ],
  ...measureBotany(tree, root.getObjectByName('atrium')!).map(
    ({ name, low, high, radius, crown, limit }) => [
      name,
      round(low),
      round(high),
      round(radius),
      crown ? 'P01 crown' : 'Atrium opening',
      limit,
      round(limit - radius),
    ],
  ),
])

csv('Landscape', [
  [
    'Level',
    'Bed',
    'Form',
    'Center X (m)',
    'Center Y (m)',
    'Base Z (m)',
    'Height (m)',
    'Plan footprint (m²)',
    'Curved bench (m)',
    'Drip main',
    'Storm outlet',
  ],
  ...beds.map((b) => {
    const { at, height, area, seatLength } = bedStats(b)
    const paths = outdoor.water.find((w) => w.i === b.floor)!.paths
    return [
      plates[b.floor].id,
      b.id,
      b.island ? 'Island' : 'Perimeter',
      ...at.map(round),
      plates[b.floor].z,
      height,
      round(area),
      round(seatLength),
      paths.find((p) => p.kind === 'Drip lateral' && p.target === b.id)!.source,
      paths.find((p) => p.kind === 'Bed drain' && p.source === b.id)!.target,
    ]
  }),
])
csv('Deck-Water', [
  [
    'Level',
    'System',
    'Path',
    'From',
    'To',
    'Start X (m)',
    'Start Y (m)',
    'Start Z (m)',
    'End X (m)',
    'End Y (m)',
    'End Z (m)',
    'Plan length (m)',
    'Proposed fall (%)',
    'Status',
  ],
  ...outdoor.water.flatMap(({ i, paths }) =>
    paths.map(({ kind, source, target, points }) => {
      const a = points[0],
        b = points.at(-1)!,
        length = lengthOf(points)
      const drip = kind.startsWith('Drip')
      return [
        plates[i].id,
        drip ? 'Irrigation' : 'Stormwater',
        kind,
        source,
        target,
        round(a[0]),
        round(a[1]),
        round(a[2] + plates[i].z),
        round(b[0]),
        round(b[1]),
        round(b[2] + plates[i].z),
        round(length),
        drip || !length ? '' : round((100 * (a[2] - b[2])) / length),
        'Concept only',
      ]
    }),
  ),
])
