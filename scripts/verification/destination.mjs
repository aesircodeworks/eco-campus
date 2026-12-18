// Run from the repository root. Emit repeatable evidence for the opt-in P-series studies.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCampus } from '@aesircodeworks/eco-campus'
import { plates } from '@aesircodeworks/eco-campus/core'
import { stormRun } from '@aesircodeworks/eco-campus/systems/stormwater'
import {
  coordinate,
  clashCSV,
  annual,
  yearCSV,
  occupancy,
  occupancyCSV,
  csv,
  layouts,
} from '@aesircodeworks/eco-campus/coordination'
import {
  balance,
  balanceCSV,
  domeRunoff,
  facilities,
  siteIdentity,
  zoneIdentities,
  levelIdentities,
  spaceIdentities,
  subspaceIdentities,
  descendantColumns,
  destinationLevels,
  stops,
  createDestination,
  route,
  laneCheck,
} from '@aesircodeworks/eco-campus/destination'
const dir = process.argv[2] ?? 'release/P11'
mkdirSync(dir, { recursive: true })
const write = (file, data) => writeFileSync(dir + '/EC-' + file, data + '\n')
const c = createCampus({ people: false }, { safetyStudy: true })
for (const refined of [false, true]) {
  const run = coordinate(c, refined)
  write('P03.15-' + (refined ? 'Refined' : 'Baseline') + '.csv', clashCSV(run))
  if (!refined) continue
  write(
    'P03.15-Routes.csv',
    csv([
      ['id', 'system', 'source', 'end', 'radius_m', 'vertex', 'x', 'y', 'z'],
      ...run.runs.flatMap((r) =>
        r.pts.map((p, i) => [r.id, r.system, r.source, r.end, r.radius, i, ...p]),
      ),
    ]),
  )
  write(
    'P03.15-Supports.csv',
    csv([
      ['id', 'axis', 'kind', 'x', 'y', 'offset_m', 'below', 'beam'],
      ...run.supports.map((r) => [r.id, r.axis, r.kind, ...r.at, r.offset, r.below, r.via]),
    ]),
  )
  write(
    'P03.15-Checks.json',
    JSON.stringify(
      {
        slots: run.slots,
        planting: run.planting,
        pads: run.pads,
        canopyGap: run.crownGap,
        soffits: run.overhangs,
        access: run.spaces,
      },
      null,
      2,
    ),
  )
}
const use = Object.keys(layouts).flatMap((layout) =>
  [0.5, 0.9].flatMap((d) => plates.map((_, i) => occupancy(c, i, layout, d))),
)
write('P03.16-Occupancy.csv', occupancyCSV(use))
c.dispose()
const scenarios = [
  {},
  { auto: false },
  { closed: true },
  { closed: true, auto: false },
  { zeroGapRain: true },
  { wind: 0.5 },
]
write('P03.17-Annual.csv', yearCSV(scenarios.map((v) => annual(v))))
const scenariosP10 = {
  reference: {},
  quiet: { visitors: 0 },
  outage: { backup: false },
  shade: { solarFactor: 0.7, yieldFactor: 0.65 },
  open: { closed: false },
}
for (const [key, opts] of Object.entries(scenariosP10))
  write('P10.8-' + key + '.csv', balanceCSV(balance(opts)))
write(
  'P10.9-Places.csv',
  csv([
    [
      'identifier',
      'referenceCode',
      'legacyKey',
      'zone',
      'name',
      'phase',
      'access',
      'capacity',
      'x',
      'y',
      'z',
      'door_x',
      'door_y',
      'door_z',
      'notes',
      'siteIdentifier',
      'siteReferenceCode',
      'zoneIdentifier',
      'zoneReferenceCode',
      'zoneName',
      'spatialAddress',
      'levelIdentifiers',
      'levelReferenceCodes',
      'spaceIdentifiers',
      'spaceReferenceCodes',
      'subspaceIdentifiers',
      'subspaceReferenceCodes',
    ],
    ...Object.values(facilities).map((p) => [
      p.identifier,
      p.referenceCode,
      p.legacyKey,
      p.zone,
      p.name,
      p.phase,
      p.access,
      p.capacity,
      ...p.center,
      ...p.entry,
      p.brief,
      p.siteIdentifier,
      siteIdentity.referenceCode,
      p.zoneIdentifier,
      zoneIdentities[p.zoneIdentifier].referenceCode,
      zoneIdentities[p.zoneIdentifier].name,
      JSON.stringify(p.spatialAddress),
      JSON.stringify(p.levelIdentifiers),
      JSON.stringify(p.levelIdentifiers.map((id) => levelIdentities[id].referenceCode)),
      ...descendantColumns(p.levelIdentifiers),
    ]),
  ]),
)
write(
  'Levels.csv',
  csv([
    [
      'identifier',
      'referenceCode',
      'name',
      'elevationM',
      'legacyKey',
      'facilityIdentifier',
      'facilityReferenceCode',
      'facilityName',
      'zoneIdentifier',
      'zoneReferenceCode',
      'siteIdentifier',
      'siteReferenceCode',
      'spatialAddress',
    ],
    ...destinationLevels.map((l) => [
      l.identifier,
      l.referenceCode,
      l.name,
      l.elevationM,
      l.legacyKey ?? '',
      l.facilityIdentifier,
      facilities[l.facilityIdentifier].referenceCode,
      facilities[l.facilityIdentifier].name,
      l.zoneIdentifier,
      zoneIdentities[l.zoneIdentifier].referenceCode,
      l.siteIdentifier,
      siteIdentity.referenceCode,
      JSON.stringify(l.spatialAddress),
    ]),
  ]),
)
for (const [name, records] of [
  ['Spaces', spaceIdentities],
  ['Subspaces', subspaceIdentities],
]) {
  write(
    name + '.csv',
    csv([
      [
        'identifier',
        'referenceCode',
        'name',
        'legacyKey',
        'stopKey',
        'siteIdentifier',
        'zoneIdentifier',
        'facilityIdentifier',
        'facilityReferenceCode',
        'facilityName',
        'levelIdentifier',
        'levelReferenceCode',
        'levelName',
        'spaceIdentifier',
        'spaceReferenceCode',
        'spaceName',
        'spans',
        'spatialAddress',
      ],
      ...Object.values(records).map((r) => {
        const facility = facilities[r.facilityIdentifier],
          level = levelIdentities[r.levelIdentifier],
          parent = spaceIdentities[r.spaceIdentifier ?? r.identifier]
        return [
          r.identifier,
          r.referenceCode,
          r.name,
          r.legacyKey ?? '',
          r.stopKey ?? '',
          r.siteIdentifier,
          r.zoneIdentifier,
          r.facilityIdentifier,
          facility.referenceCode,
          facility.name,
          r.levelIdentifier,
          level.referenceCode,
          level.name,
          parent.identifier,
          parent.referenceCode,
          parent.name,
          JSON.stringify(parent.spans),
          JSON.stringify(r.spatialAddress),
        ]
      }),
    ]),
  )
}
const journeys = [
  ['A1', 'E01', 'visitor'],
  ['A2', 'A1', 'hosted'],
  ['cargo', 'S1.inside', 'service'],
  ['dispatch', 'cart-lane', 'service'],
  ['V1', 'home-lane', 'resident'],
  ['H17.inside', 'V2.inside', 'resident'],
  ['spur', 'B1', 'hosted'],
  ['B03.sample', 'B2', 'service'],
  ['F1.inside', 'F3.inside', 'service'],
  ['E01', 'B02.inside', 'visitor'],
  ['B04.inside', 'B05.inside', 'visitor'],
  ['E06', 'bowl', 'visitor'],
  ['bowl', 'west-exit', 'visitor'],
]
write(
  'P10.9-Journeys.csv',
  csv([
    ['from', 'to', 'role', 'length_m', 'min_nominal_m', 'paths'],
    ...journeys.flatMap(([x, y, role]) =>
      [
        [x, y],
        [y, x],
      ].map(([a, b]) => {
        const r = route(a, b, { role })
        if (!r) throw Error('No link ' + a + ' to ' + b)
        return [a, b, role, r.length, r.width, r.paths.join(' / ')]
      }),
    ),
  ]),
)
write(
  'P11.1-Locations.csv',
  csv([
    [
      'id',
      'kind',
      'access',
      'east',
      'north',
      'up',
      'facilityIdentifier',
      'referenceCode',
      'siteIdentifier',
      'siteReferenceCode',
      'zoneIdentifier',
      'zoneReferenceCode',
      'levelIdentifier',
      'levelReferenceCode',
      'spaceIdentifier',
      'spaceReferenceCode',
      'subspaceIdentifier',
      'subspaceReferenceCode',
    ],
    ...[...stops.values()].map((s) => [
      s.id,
      s.kind,
      s.access,
      ...s.at,
      s.facilityIdentifier ?? '',
      s.facilityIdentifier ? facilities[s.facilityIdentifier].referenceCode : '',
      s.siteIdentifier,
      siteIdentity.referenceCode,
      s.zoneIdentifier ?? '',
      s.zoneIdentifier ? zoneIdentities[s.zoneIdentifier].referenceCode : '',
      s.levelIdentifier ?? '',
      s.levelIdentifier ? levelIdentities[s.levelIdentifier].referenceCode : '',
      s.spaceIdentifier ?? '',
      s.spaceIdentifier ? spaceIdentities[s.spaceIdentifier].referenceCode : '',
      s.subspaceIdentifier ?? '',
      s.subspaceIdentifier ? subspaceIdentities[s.subspaceIdentifier].referenceCode : '',
    ]),
  ]),
)
const start = performance.now(),
  campus = createDestination(),
  loadMs = performance.now() - start
const detailed = campus.cost()
write(
  'P10.1-Grades.csv',
  csv([
    ['path', 'min_m', 'max_m', 'rise_per_m'],
    ...campus.layer.grades().map((s) => [s.id, s.min, s.max, s.grade]),
  ]),
)
const begin = performance.now()
campus.focus([0, -94, 1], 50, false)
const switchMs = performance.now() - begin
const overview = campus.cost()
const end = performance.now()
campus.dispose()
const teardownMs = performance.now() - end
if (campus.root.children.length) throw Error('Scene teardown failed')
write(
  'P11.6-Scene.json',
  JSON.stringify(
    {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      loadMs,
      switchMs,
      teardownMs,
      detailed,
      overview,
      cart: laneCheck(),
      dome60mm: domeRunoff(60),
      stressM3: stormRun().last.uncontained,
    },
    null,
    2,
  ),
)
console.log('Destination studies and bidirectional paths verified in ' + dir)
