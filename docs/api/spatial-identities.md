# Spatial identities API

Eco Campus assigns permanent UUIDv7 identifiers and human-readable Reference Codes to all **388 spatial Entities** across six strict ranks.

For the frozen spatial dictionary, parentage rules, and allocation ledger, see [docs/spatial.md](../spatial.md). This guide covers the TypeScript lookup API.

## Six-rank overview

| Rank        | Count | Reference code range                | Example                                       |
| ----------- | ----: | ----------------------------------- | --------------------------------------------- |
| 1. Site     |     1 | `ECO-SIT-000001`                    | Eco Campus                                    |
| 2. Zone     |     8 | `ECO-ZON-000001` – `ECO-ZON-000008` | Central Campus (`C`), Forest Village (`V`)    |
| 3. Facility |    41 | `ECO-FAC-000001` – `ECO-FAC-000041` | Tree Building (`B01`), Immersive Dome (`B07`) |
| 4. Level    |    46 | `ECO-LVL-000001` – `ECO-LVL-000046` | Ground Level (`L00`), Roof Level (`RF`)       |
| 5. Space    |   202 | `ECO-SPC-000001` – `ECO-SPC-000202` | Central Atrium, Botanical Garden              |
| 6. Subspace |    90 | `ECO-SUB-000001` – `ECO-SUB-000090` | Immersive Presentation, Botanical Display 1   |

Every identity record in `spatialIdentities` carries the four frozen schema fields:

- `identifier` — permanent lowercase UUIDv7 (persist this in external databases and saves).
- `referenceCode` — permanent Site + Rank + sequence code (display alongside `name`).
- `name` — mutable display label; multiple Entities may share a name.
- `spatialAddress` — ordered UUIDv7 array from Site down to the Entity itself (length 1 for Site, up to 6 for Subspace).

## Lookup API by rank

All core identity exports are available from `@aesircodeworks/eco-campus`, `/core`, `/spatial`, and `/destination`.

| Rank     | Record map (UUID-keyed)        | Non-throwing lookup                    | Throwing lookup                        | Child / spatial helpers                                                                                |
| -------- | ------------------------------ | -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Any      | `spatialIdentities`            | `resolveSpatialIdentity(idOrCode)`     | —                                      | —                                                                                                      |
| Site     | `siteIdentity` (single record) | `resolveSiteIdentity(key)`             | —                                      | `siteAt(x, y)` (`/expansion`, `/destination`)                                                          |
| Zone     | `zoneIdentities`               | `resolveZoneIdentity(key)`             | `requireZoneIdentity(key)`             | `siteZones`, `resolveZone`, `findZonesByName`, `zoneAt(x, y)`, `facilitiesInZone(id)` (`/destination`) |
| Facility | `facilityIdentities`           | `resolveFacilityIdentity(key)`         | `requireFacilityIdentity(key)`         | `facilities`, `resolveFacility`, `requireFacility`, `findFacilitiesByName` (`/destination`)            |
| Level    | `levelIdentities`              | `resolveLevelIdentity(key, facility?)` | `requireLevelIdentity(key, facility?)` | `levelsForFacility(key)`, `levelAtElevation(facility, z)`                                              |
| Space    | `spaceIdentities`              | `resolveSpaceIdentity(key, level?)`    | `requireSpaceIdentity(key, level?)`    | `spacesForLevel(key)`                                                                                  |
| Subspace | `subspaceIdentities`           | `resolveSubspaceIdentity(key, space?)` | `requireSubspaceIdentity(key, space?)` | `subspacesForSpace(key)`                                                                               |

### Resolution rules

- `resolveSpatialIdentity` accepts a lowercase UUIDv7 or full Reference Code across all 388 records.
- Rank-specific resolvers (`resolveZoneIdentity`, `resolveFacilityIdentity`, `resolveLevelIdentity`, `resolveSpaceIdentity`, `resolveSubspaceIdentity`) also accept exact legacy drawing keys scoped to that rank.
- Because legacy keys are scoped per rank, Zone `B` (Rain Field Station), Facility `B1` (Rain Laboratory), and Facility `B01` (Tree Building) never collide.
- `resolve*` returns `undefined` on unknown input; `require*` throws `RangeError`.
- An optional second argument on Level, Space, and Subspace resolvers restricts lookup to a specific direct parent.

## Worked examples

### Site and Zones

The eight Zones are issued in order `C, A, B, V, F, S, E, W` (`ECO-ZON-000001`–`000008`).

```ts
import {
  siteIdentity,
  requireZoneIdentity,
  resolveSpatialIdentity,
} from '@aesircodeworks/eco-campus'
import { facilitiesInZone, resolveZone, zoneAt } from '@aesircodeworks/eco-campus/destination'

const village = requireZoneIdentity('ECO-ZON-000004')
const homes = facilitiesInZone(village.identifier)
const home = resolveSpatialIdentity('ECO-FAC-000018')!

console.log(home.spatialAddress) // [Site UUID, Forest Village UUID, H04 UUID]
console.log(siteIdentity.identifier, homes.length) // Site UUID, 19 Facilities
console.log(zoneAt(-120, -132)?.name, resolveZone('B')?.name) // Rain Field Station
```

- `resolveSiteIdentity` also accepts `'ECO'`.
- `siteZones`, `resolveZone`, `findZonesByName`, `siteAt`, and `zoneAt` (on `/expansion` and `/destination`) use the MP-X01 rectangles in EC-LOCAL metres. Points outside a registered Zone can still lie on the Site.
- Original drawing definitions remain on `expansionPlan.zones` and the deprecated `destinationZones`.

### Facilities

```ts
import { facilityIdentities, resolveFacilityIdentity } from '@aesircodeworks/eco-campus'
import { facilities, requireFacility, resolveStop } from '@aesircodeworks/eco-campus/destination'

const dome = requireFacility('ECO-FAC-000007')
const id = dome.identifier

console.log(facilityIdentities[id].name, facilities[id].capacity) // Immersive Dome, 14
console.log(resolveFacilityIdentity('B07')?.identifier === id) // true
console.log(resolveStop(id)?.at) // EC-LOCAL entrance coordinates
```

- `facilities` (on `/destination`) uses the same UUID keys as `facilityIdentities` and adds dimensions, position, entry, access, and occupancy. The deprecated `places` export retains legacy keys.
- `findFacilitiesByName` searches both approved and historical names and returns every match.
- `placeModel`, `session.reserve`, `route`, `session.travel`, and route exclusions accept UUIDs, Reference Codes, or legacy Facility keys. `resolveStop` also handles activity suffixes such as `.inside`.
- `A2` (passenger) and `cargo` stops share the Aircraft Transfer Apron Facility UUID while keeping distinct coordinates.
- Each Facility record carries `zoneIdentifier` (parent UUID), `zoneKey` (compatibility), and `spatialAddress`. Records in `facilities` add `zone` (compatibility) and `levelIdentifiers` (immediate children).
- Use `campus.spatial.resolveEntity` for central model entities and `expansion.resolveFootprint` for expansion footprints.

### Levels

The Tree Building (`B01`) has five Levels (`L00`–`L03`, `RF`), the Circular Forum (`B06`) has two (`Ground` and `Recessed` at `-1.5` m), and the other 39 Facilities each have a single Ground Level.

```ts
import { levelsForFacility, resolveLevelIdentity } from '@aesircodeworks/eco-campus'
import { resolveStop } from '@aesircodeworks/eco-campus/destination'

const [ground, recessed] = levelsForFacility('ECO-FAC-000006')
console.log(ground.referenceCode, recessed.elevationM) // ECO-LVL-000010, -1.5
console.log(resolveStop(recessed.identifier)?.id) // 'bowl'
console.log(resolveLevelIdentity('L03', 'B01')?.referenceCode) // ECO-LVL-000004
```

- Legacy keys `L00`–`L03` and `RF` belong exclusively to the Tree Building.
- `elevationM` is a design datum in EC-LOCAL metres; Ground Levels vary by Facility. `levelAtElevation` matches a registered datum within a Facility (intermediate stairs and ramps have no separate Level).
- `destinationLevels` lists all 46 Levels (`id` preserves the five drawing keys for compatibility). Use `levelsForFacility('B01')` for the original five.
- In outdoor routing, Ground Level addresses resolve to the Facility entrance, and the Circular Forum's Recessed Level resolves to `bowl`. The elevator accepts Level UUIDs and codes through `L03`; `RF` remains stairs-only.

### Spaces and Subspaces

Each Space belongs to one base Level; each Subspace belongs to one Space (an undivided Space returns `[]` from `subspacesForSpace`).

```ts
import {
  levelsForFacility,
  spacesForLevel,
  subspacesForSpace,
  resolveSpaceIdentity,
  resolveSubspaceIdentity,
} from '@aesircodeworks/eco-campus'
import { resolveStop } from '@aesircodeworks/eco-campus/destination'

const [apron] = levelsForFacility('A2')
const [passenger, cargo] = spacesForLevel(apron.identifier)
console.log(resolveStop(passenger.identifier)?.id, resolveStop(cargo.identifier)?.id) // 'A2', 'cargo'

const beds = subspacesForSpace('ECO-SPC-000091') // Botanical Garden
console.log(beds.length, resolveSubspaceIdentity(beds[0].identifier)?.spatialAddress.length) // 8, 6
console.log(resolveSpaceIdentity('atrium')?.spans.length) // 5
```

- **Multilevel `spans`:** `spans` lists every Level UUID a Space physically extends through, starting at its base Level. The atrium, east stairwell, and service shafts span five Levels; the lift shaft spans four (ending at `L03`). `spacesForLevel` lists each Space once under its base Level. A void has no floor.
- **Aliases and routing:** The 70 Tree Building drawing keys (`zone-0`–`zone-69`) remain aliases. `session.interior` accepts Space UUIDs and Reference Codes. Outdoor routes use explicit `stopKey` associations only — passing a garden bed UUID does not invent a walkable destination.
- **Physical lookup priority:** `campus.spatial.locate` returns the most specific available address; modeled planting footprints take precedence over approximate radii of outdoor drawing labels. Use `resolveEntity` to pick a drawing label directly.
- **Flush floor inlays:** Fourteen work and storage Subspaces across the Rain Laboratory, care/laundry, harvest, receiving, workshop, energy storage, water treatment, and resource recovery Facilities have flush floor inlays defined in [subspace-footprints.ts](../../packages/eco-campus/src/architecture/subspace-footprints.ts) (metres east and north of each Facility center). The perimeter belongs to the Subspace; immediately outside returns the parent Space.

## Three.js scene tagging

Three.js groups built by `createCampus`, `createDestination`, and `placeModel` expose spatial metadata in `object.userData` (`siteIdentifier`, `zoneIdentifier`, `facilityIdentifier`, `referenceCode`, `spaceIdentifier`, `spatialAddress`). At the Level datum the identifiers match `campus.spatial.locate()` for a point inside that Entity. `locate()` returns the address of the most specific Entity, so its `spatialAddress` can be longer than the group's. It does not return `referenceCode`. A Space that spans several Levels, such as an atrium or stairwell, is tagged with the Level it is registered under, while `locate()` reports the Level at the point, or none in a void.

In a workspace checkout, run `node scripts/verification/destination.mjs <output-dir>` after building to export `EC-Spaces.csv` and `EC-Subspaces.csv` with full UUID addresses and parent links.
