# @aesircodeworks/eco-campus

Build the architectural white model—along with optional site extensions, engineering studies and the P11 destination assembly—in an existing Three.js scene. The host provides the renderer, lights, camera, controls and timing. The module does not open a window, install input handlers or start a render loop.

## Installation

Use an ES module project with Node 24 or a browser bundler such as Vite. The package shares the host's Three.js instance. Use Three.js r187 and the matching declarations for TypeScript.

The workspace manifest currently reports version `0.7.0`. Stage and verify a local tarball from the repository root with `npm run release:npm`, then install the resulting archive by path alongside Three.js 0.187 (adjust the path to match your checkout):

```sh
npm install ./release/npm/aesircodeworks-eco-campus-0.7.0.tgz three@^0.187.0
```

Use the archive SHA-256 digest in `release/npm/SHA256SUMS` to identify a local build. Existing registry installations may predate the additive entry points added in the workspace (`/safety`, `/terrain`, `/expansion`, `/systems/electrical`, `/systems/stormwater`, `/coordination` and `/destination`). Once the corresponding release is published to npm, install by name:

```sh
npm install @aesircodeworks/eco-campus@0.7.0 three@^0.187.0
```

For TypeScript, also install the optional type peer:

```sh
npm install --save-dev @types/three@^0.187.0
```

## Add the campus

```ts
import { Scene, HemisphereLight } from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'

const scene = new Scene()
const campus = createCampus({ dome: true, people: false })
scene.add(campus.root, new HemisphereLight(0xffffff, 0xe2dfd6, 2))

campus.doors.get('E01')?.open()
campus.elevator.call('L00')

// Call this in the host's render loop. Time is in seconds.
function tick(deltaSeconds: number) {
  campus.update(deltaSeconds)
}

// Call this on teardown.
function unload() {
  campus.dispose()
}
```

The initial campus shows the white model with the exterior dome hidden by default. Visibility options (`LayerState`) are `dome`, `people`, `trees`, `furniture`, `facade` and `labels`. They control visibility, not geometry creation (physical room signs remain part of the browser model regardless of `labels`). Creation in Node omits canvas-based physical signs.

## Units and coordinates

One unit equals one metre. The tree axis is the origin. Model coordinates (`EC-LOCAL`) use east (+X), north (+Y) and up (+Z). The returned group already rotates them into Three.js Y-up space. Import `world(x, y, z)` and `local(vector)` from `@aesircodeworks/eco-campus/three` for the conversion from `(X, Y, Z)` to `(X, Z, −Y)` and back.

## Interactions

- `doors` maps `E01`, `E08`, six terrace door IDs (`D11`–`D13`, `D21`–`D23`) and sixteen support-room zone IDs (`zone-54`–`zone-69`) to controllers. Call `open()` or `close()`, advance time and read `state` or `fraction`.
- `elevator.call('L00')` requests a stop. Once open, `elevator.go('L03')` boards and travels. Call `elevator.leave()` on arrival. Requests return a Boolean. `RF` is stairs-only. `floor` reports the last completed stop.
- `layout.advance(feet, dx, dy, flags)` moves an EC-LOCAL point against the model's walkable surfaces and moving doors. Use `normalLayers` from `/spatial` as the starting flags. Set the flags to match the furniture and tree visibility supplied to the factory.
- `update(seconds)` advances manual doors and lift travel. The architectural viewer uses `updateDoors` and a separate guided lift timeline. Use only one driving clock for each mechanism. Time steps must be finite and non-negative. Invalid steps throw `RangeError` before advancing the simulation.
- `dispose()` detaches the root and releases its original render resources. Host additions, lighting extensions and the renderer remain the host's responsibility.

### Commands, events and controls

`nearby(feet, metres)` lists entities and available actions by anchor distance. `actions(id)` also works remotely. Call `interact('E01', 'open')` and advance the host clock with `update(seconds)`. Rejected actions return `false`. The caller decides reach and line of sight. An entrance opened by command remains open across walking and viewer ticks until closed. A nearby visitor can still trigger automatic opening. Call the elevator at `lift:L00`, then `board` at the same stop or `dismiss` the empty car. Once inside, use `go` on the destination such as `lift:L03` and `leave` there. Use the existing elevator phase and passenger view for timing.

`events.on('door:opened', handler)` returns an unsubscribe function. Events contain `type` and `entityId`. Door completion and closure (`door:closed`) fire at the end of `updateDoors`, including calls made by `update`. Lift phase changes emit synchronously during commands and ticks, including direct elevator calls. The `lift:changed` entity identifies the last completed stop. The payload also contains `phase` and `target`. Listener exceptions are logged independently and disposal disables subscriptions. `configure({ storm: 60, lighting: 'auto' })` sets package study inputs (0–100 mm daily storm depth) and emits `controls:changed` only for changed values. The architectural viewer maintains independent climate and lighting panel state. Read a copy with `controls()`. The host renders lights and decides how to apply the study.

## Spatial API

Positions are in EC-LOCAL metres (x east, y north, z up), measured at the walker's feet. Headings are in radians counterclockwise from east. Convert to Three.js only at the rendering boundary. IDs are stable within model revision `P03.11`. The entity catalog includes destinations, buildings, floors, doors, stair approaches and elevator lobbies. A support room such as `zone-54` has a distinct door `door:zone-54` with legacy controller key `zone-54`.

```ts
const spawn = campus.spawns.get('south-entrance')!
const [door] = campus.spatial.queryRadius(spawn.position, 3, 'door')
campus.doors.get(door.doorKey!)!.open()
campus.update(1)
const feet = campus.spatial.move(
  spawn.position,
  3 * Math.cos(spawn.heading),
  3 * Math.sin(spawn.heading),
)
const location = campus.spatial.locate(feet)
```

Radius queries measure 3D distance to anchors. Use `Infinity` to return every match sorted by distance. Floor anchors are plate centers and can lie in the atrium. Use `locate(feet).floor` to identify the current floor. Between floors, `locate` preserves `B01` membership without assigning a floor or room. `locate(feet).room` matches oriented partitions (including shifted walls). `locate(feet).zone` identifies the room or open bay containing the point. Use `spaceIdentifier` for all Spaces, including circulation galleries. Check clearance separately. `surface` returns a walkable point near the previous elevation or `null`, including moving obstructions. `ground(x, y)` gives walking grade, with steps in the `B06` forum and zero elsewhere. For basin beds use the `W01` and `W02` entity elevations. `move` returns a new point, honors furniture and tree settings, and rejects displacements longer than the site diagonal. For non-finite coordinates, `surface` returns `null` and `move` throws `RangeError`. Set a validated position directly for teleports.

## Collision data

`campus.physics.staticShapes()` exports EC-LOCAL support-room ceiling and lamp boxes in `ceilings`, plan obstacle boxes in `boxes` (full sizes, yaw radians), footprint discs (`footprints`), `trunks`, `slabs` with openings and stair sectors (`treads`). Slab centers are top surfaces. Stair and atrium cuts use the tree axis. Slab undersides provide ceiling bounds. Rebuild after changing layer visibility. `dynamicShapes()` samples the current sliding barriers and elevator platform. Call after `update`. These are simplified movement proxies, with nominal obstacle heights and paired barriers for multi-track doors.

`physics.clear(feet, { radius: 0.3, height: 1.8 })` checks standing clearance near a walking surface. Pass `true` as the third argument for fully open doors. Use `portals` and `landings` for widths and thresholds. The shaft stays excluded from walking. The host owns physics bodies and collision response. Import `Body`, `Box`, `Portal`, `CollisionData` and `pedestrian` from `@aesircodeworks/eco-campus/physics`.

## Navigation v1

The exterior campus and Tree Building interior share one navigation contract. Import `getNavigationRegister` from `@aesircodeworks/eco-campus/destination` to read the immutable v1 document. Each graph publishes its context, points, connections, defaults and compatibility inputs. Existing string routes keep their return shapes. Use a Navigation Reference to persist a point independently of its coordinates.

```ts
import {
  exteriorContext,
  interiorContext,
  resolveNavigationEndpoint,
  resolveNavigationPoint,
  type NavigationReferenceDocument,
} from '@aesircodeworks/eco-campus/destination'

const gate = resolveNavigationPoint(exteriorContext, 'E01')!
const savedGate: NavigationReferenceDocument = {
  version: 1,
  namespace: '@aesircodeworks/eco-campus',
  type: 'navigationReference',
  value: gate.reference,
}
const threshold = resolveNavigationEndpoint(interiorContext, 'E01')!
const ground = resolveNavigationEndpoint(interiorContext, 'L00')!
// With the destination session and the south entrance open
const outside = session.travel('A1', savedGate)
const inside = session.interior(threshold, ground)
const lobby = session.interior({ kind: 'side', transitionKey: 'E01', side: 'inner' }, 'L01', true)
```

`resolveNavigationEndpoint` accepts an exact legacy input, Entity UUID or reference code with an explicit default, a Navigation Reference, its v1 document, or a typed Endpoint. The result identifies a point, a Transition Side or a Level rule. Unknown inputs and references from another graph return `undefined`. Route methods return `null` for unavailable journeys. The same drawing key may have different meanings in the two contexts. For example, the exterior `L00` resolves to B01 while the interior `L00` accepts every reachable arrival Region on the Ground Level.

The `kind` on existing stops now matches the frozen role. A2 is a transfer. `spur`, `receiving`, `home-lane`, `cart-lane` and `west-exit` are waypoints. Mesh activities expose `reference`. A registered door, stair or elevator link exposes `transition`. Door sides are `outer` and `inner`. Vertical sides are `lower` and `upper`. Temporary mesh cell and Region indices expire with the mesh.

Load `navigationSchemas` and `spatialIdentitySchema` from `@aesircodeworks/eco-campus/navigation/schemas` when validating external documents. Register the spatial schema and the 17 navigation schemas by their `$id` values in a Draft 2020-12 validator. Then resolve the reference against the live register. The host remains responsible for authorizing interior travel and individual grants. Published interior access groups describe the planned policy.

## Representation and View v1

A View references one Entity UUID and embeds resolved Representation parameters. Import the frozen contracts separately from the viewer. Register the complete offline schema set once with a JSON Schema 2020-12 validator. The example uses Ajv 8, which the host supplies.

```ts
import { Ajv2020 } from 'ajv/dist/2020.js'
import { createViewValidator } from '@aesircodeworks/eco-campus/view'
import {
  viewSchemaSet, viewSchema, representationSchema, viewPresetSchema, defaultViewSchema,
} from '@aesircodeworks/eco-campus/view/schemas'

const ajv = new Ajv2020({ strict: true, ownProperties: true })
for (const schema of viewSchemaSet) ajv.addSchema(schema)
const views = createViewValidator({
  view: ajv.getSchema(viewSchema.$id)!,
  representation: ajv.getSchema(representationSchema.$id)!,
  preset: ajv.getSchema(viewPresetSchema.$id)!,
  defaultView: ajv.getSchema(defaultViewSchema.$id)!,
})
const result = views.validate({
  entityIdentifier: '01a2877b-dd17-7034-a750-b72e96f5a049',
  representation: { kind: 'plan', form: 'cut', cutElevationM: 11.2, upAzimuthDeg: 0 },
  framing: { mode: 'fit' },
  visualStyle: 'whiteModel',
})
```

This Level 2 example passes shape and register checks. It returns `unverified` at the geometry stage until the host supplies evidence. Provide `geometry`, `supports` and, for Walkthrough, `movement` callbacks as the second argument of `validate`. Supply the current model's physical evidence, the application's capabilities and the result of evaluating navigation for the current actor and conditions. Never issue access from a View. Missing evidence, unsupported rendering, unavailable travel and invalid data have distinct results. Only `valid` passes all four stages.

Use `defaultStart(entityIdentifier, navigationContext)` at authoring time only when no Endpoint was supplied. An absent exact rule yields `undefined`. Use `applyPreset` to merge parameters onto a View of the same Kind and validate the result. `validateDefaults` checks uniqueness by application and normalized Entity UUID.

All positions use EC-LOCAL metres. Supply absolute Z for Cut Plan. Measure bearings clockwise from north toward the observer for inclined views and Elevation Drawings. The Section normal points toward the observer. `cuttingPlane` returns the normal and plane offset. The retained side satisfies `normal · point ≤ offset`. `explodedLevels` orders the Levels by physical Elevation and returns display-only offsets. The underlying Level register remains in Reference Code order. For an Isometric Preset use the exported `isometricInclinationDeg` value. The rounded drawing label is for display.

From a repository checkout, run `npm run test:view-review` for the serial validation suite and `npm run --silent inspect:view-review -- --all` for every Entity's D15 evidence. See the [v1 dictionary and decisions](assets/view/v1.md). The package passes `viewDistanceToleranceM` (10⁻⁶ m) to the geometry callback `crosses(plane, toleranceM)`. Check for a connected component extending strictly beyond this distance on both sides. Area tests use their own units.

## Navigation for external agents

Import `NavigationMesh`, `Polygon`, `Transition` and `BuildOptions` as types from `@aesircodeworks/eco-campus/navigation`. Build once after configuring the model. Rebuild after changing geometry, furniture or tree visibility. The default extent covers `B01`, terraces and both approach spawns. `includeSite: true` extends `L00` across the site and forum. The optional `body` uses radius and height in metres.

```ts
const mesh = campus.navigation.build({ body: { radius: 0.217, height: 1.8 } })
const feet = campus.spawns.get('south-entrance')!.position
const origin = mesh.at(feet)
const transitions = mesh.available({ stepFree: true, allowClosedDoors: true })
const counts = campus.navigation.occupancy([feet])
```

- Each polygon is an axis-aligned rectangle in EC-LOCAL, bounded by `min` and `max`. Neighbor indices share an edge and a connected region. Polygons and IDs are local to the build. `at` returns the containing polygon. `nearest` searches nearby surfaces and may snap across a barrier. Check connectivity in the host.
- `links` are bidirectional, with entry and exit anchors, polygon indices and a mechanism ID. Use `available()` to sample the current door gaps. Enabling closed doors assumes the host can open them. Lift links describe potential travel, not immediate boarding. Use the two lobby floor IDs with the elevator commands. The roof requires stairs.
- Each of the 70 entries in `destinations` has a `target` inside its registered Space. The viewer uses this same point for walking. The optional `access` anchor must be clear for the selected body and belong to that same Space. Check that it exists and that its region is reachable before routing. Occupancy counts are computed from host-supplied feet each call. No routes, reservations, agent AI or time loop run in the package.
- The mesh excludes cells that overlap static obstacles, doorways or stair sectors, even when their corners and centre are clear. A coarse grid may miss narrow passages. With 0.50 m cells the pedestrian mesh can omit narrow approaches or disconnect rooms from their gallery. Use the default resolution to reach all 70 destinations with doors open. The default cell size is 0.25 m. For radii of 0.36 m or more, the grid uses 0.10 m spacing around `B01` to keep the Materials and Archive approaches connected for the tested 0.38, 0.39 and 0.45 m profiles. With `includeSite: true` those wider bodies use 0.50 m spacing along each axis outside ±26 m (`outerCellSize`). An explicit `cellSize` of 0.10–0.50 m applies across the whole grid. Check exact movement against live geometry. Step-free filtering excludes stair and forum step links and does not certify accessibility.

See the [independent navigation example](https://github.com/aesircodeworks/eco-campus/tree/main/examples/navigation) for the entrance, lift and roof stair sequence.

## Snapshots and environment time

`getState()` returns a detached JSON value with schema and model revision. `restoreState(snapshot)` resumes manual doors, queued elevator trips, control inputs and the climate study without emitting past transitions. It excludes the host, viewer camera, transient proximity sensors, rendering layers and visitors. Keep motion on `update(seconds)`. Drive the P03.11 study separately with `advanceEnvironment(seconds)` in chunks up to seven days. The first interval starts at midnight. Each complete 600-second tick uses the current controls and returns updated water stores, battery and floor temperatures. Partial intervals carry across snapshots. The snapshot includes the host's lighting preference. Restoration is silent, so refresh panels and lighting from `controls()` after restoring. Saving in a synchronous event listener is supported. Calling `restoreState()` inside one throws to prevent an interrupted update from advancing the restored model. Defer restoration until the event returns, for example with `queueMicrotask`.

## Rendering budgets

The optional second argument to `createCampus` (`RenderOptions`) controls construction. `{ omit: ['groves', 'pavilions', 'people', 'dome'] }` skips the above-ground pavilions, groves, people and dome including its portals and ring. The sunken forum and water basins remain as terrain, including at long viewing distances. Metadata and collision rules remain available. Use `{ distantMassing: true }` to enable shared, instanced white proxies for distant above-ground pavilions.

`sync(mode, layers, amount, index, heading)` requires a supported mode, an explosion amount from 0 to 1, an integer level index from 0 to 4 and a finite heading. The index and heading default to zero. Invalid values throw `RangeError` before the scene or camera focus changes.

Every successful `sync()` restores the original visibility, including on camera updates. To keep culling active, call `rendering.focus(feet, { detailDistance: 35, farDistance: 100, floorRadius: 1 })` after **every** `sync()` and when the observer moves. Use EC-LOCAL coordinates. Pavilion distances start at their edges in metres. In `campus` and `walk` modes, `floorRadius` counts neighboring plates when the observer is within the nearest `B01` plate footprint. Exterior viewpoints keep all floors. Isolated and study views keep their selected levels.

`rendering.focus()` and `rendering.reset()` return `true` when visibility changes. `sync()` also reports changes caused by resetting focus. If shadows update manually, refresh them when any of these calls returns `true`. Import `RenderOptions` and `FocusOptions` from the package root or `/three`.

`rendering.stats()` counts visible meshes, instances, triangles, materials and unique geometry/instance buffer bytes. Pass `false` for the full scene. The workspace `npm run benchmark` reports 120 CPU update samples per profile after warmup, excluding renderer and GPU work.

## Spatial identities

Eco Campus uses `ECO-SIT-000001`. The eight Zones use `ECO-ZON-000001` through `ECO-ZON-000008` in the issued order C, A, B, V, F, S, E, W. The Site and Zone register is stored in `assets/identity/site-zones.json`. Keep its UUIDv7 values and reference codes when updating drawings or labels.

The root, `/core`, `/spatial` and `/destination` exports include `spatialIdentities`, keyed by UUID. Each of the 388 records contains exactly the four fields in the frozen spatial identity schema. `resolveSpatialIdentity` accepts a UUID or full reference code. The address includes the subject and every parent, starting with the Site.

```ts
import { siteIdentity, requireZoneIdentity, resolveSpatialIdentity } from '@aesircodeworks/eco-campus'
import { facilitiesInZone, resolveZone, zoneAt } from '@aesircodeworks/eco-campus/destination'

const village = requireZoneIdentity('ECO-ZON-000004')
const homes = facilitiesInZone(village.identifier)
const home = resolveSpatialIdentity('ECO-FAC-000018')!
console.log(home.spatialAddress) // Site UUID, Forest Village UUID, H04 UUID
console.log(siteIdentity.identifier, homes.length) // Site UUID and 19 Facilities
console.log(zoneAt(-120, -132)?.name, resolveZone('B')?.name) // Rain Field Station
```

- `resolveSiteIdentity` also accepts `ECO`. Use `zoneIdentities` or `resolveZoneIdentity` for Zone records. Exact legacy keys are scoped to the rank, so Zone `B`, Rain Laboratory `B1` and Tree Building `B01` remain distinct.
- `/expansion` and `/destination` expose `siteZones`, `resolveZone`, `findZonesByName`, `siteAt` and `zoneAt`. They use the original MP-X01 rectangles in EC-LOCAL metres. Points outside a registered Zone can still be on the Site. The original drawings remain available through `expansionPlan.zones` and the deprecated `destinationZones`.
- `campus.spatial.locate` reports `siteIdentifier` and `zoneIdentifier` separately from the historical indoor `zone` key. Three.js groups expose the corresponding identifiers and `spatialAddress` in `userData`. Navigation stops expose stable references and retain existing keys for compatibility.

## Facility identities

The package and viewer share the 41 Facility identities approved on 18 December 2026. Persist the UUIDv7 `identifier` and display the `referenceCode` and `name`. Each code is permanent within its Site and rank. The name can change and several Facilities can share it. The approved allocation is fixed independently of file order. Only Marco can approve changes.

```ts
import { facilityIdentities, resolveFacilityIdentity } from '@aesircodeworks/eco-campus'
import { facilities, requireFacility, resolveStop } from '@aesircodeworks/eco-campus/destination'

const dome = requireFacility('ECO-FAC-000007')
const id = dome.identifier
console.log(facilityIdentities[id].name, facilities[id].capacity) // Immersive Dome, 14
console.log(resolveFacilityIdentity('B07')?.identifier === id) // true
console.log(resolveStop(id)?.at) // EC-LOCAL entrance
```

- `facilityIdentities` and `facilities` use UUID keys. The latter adds dimensions, position, entry, access and occupancy. `resolveFacilityIdentity` and `resolveFacility` accept the exact UUID, reference code or legacy Facility key and return `undefined` for unknown input. The corresponding `require` functions throw a RangeError. `findFacilitiesByName` searches approved and original names and returns every match.
- Keep drawing, object and stop keys in their original registries. The deprecated `places` export supports existing keys. `B1` means Rain Laboratory and `B01` means Tree Building. The `A2` passenger stop and the `cargo` stop share the Aircraft Transfer Apron UUID and retain distinct coordinates.
- `placeModel`, `session.reserve`, `route`, `session.travel` and route exclusions accept all three forms. `resolveStop` also handles activity suffixes such as `.inside`. Model groups expose `userData.facilityIdentifier` and `userData.referenceCode`. Use `campus.spatial.resolveEntity` for central model entities and `expansion.resolveFootprint` for expansion drawings. Existing scene object names and device keys remain usable.
- `zoneIdentifier` is the Facility’s immediate parent UUID. `zoneKey` and `zone` retain the drawing key for compatibility. `spatialAddress` contains the Site UUID, Zone UUID and Facility UUID. Each Facility lists its immediate children in `levelIdentifiers`.

## Level identities

[The Level register](assets/identity/levels.json) assigns `ECO-LVL-000001` through `ECO-LVL-000046` in Facility reference order. Keep these codes and UUIDv7 values when geometry, names or programmes change. The Tree Building has five Levels, the Circular Forum has two and the other 39 Facilities each have a Ground Level. The four UUIDs in each Level address identify the Site, Zone, Facility and Level in order.

```ts
import { levelsForFacility, resolveLevelIdentity } from '@aesircodeworks/eco-campus'
import { resolveStop } from '@aesircodeworks/eco-campus/destination'

const [ground, recessed] = levelsForFacility('ECO-FAC-000006')
console.log(ground.referenceCode, recessed.elevationM) // ECO-LVL-000010, -1.5
console.log(resolveStop(recessed.identifier)?.id) // bowl
console.log(resolveLevelIdentity('L03', 'B01')?.referenceCode) // ECO-LVL-000004
```

- Use `levelIdentities` by UUID or `resolveLevelIdentity` by UUID or full code. The optional Facility argument restricts the lookup. The original drawing keys `L00` through `L03` and `RF` refer only to the Tree Building. Programme names remain display labels.
- `elevationM` is a design elevation in EC-LOCAL metres. Ground Levels can have different elevations. `levelAtElevation` matches a registered datum within a Facility. Intermediate stair and ramp positions have no separate Level.
- `destinationLevels` now lists all 46 Levels. Use `levelsForFacility('B01')` for the original five. Use `identifier` for persistence. The compatibility field `id` preserves the five drawing keys.
- Outdoor routing uses existing stops. Ground Level addresses select the corresponding Facility entrance. The Circular Forum’s Recessed Level selects the bowl. Use `session.interior` for upper Tree Building Levels. The lift accepts Level UUIDs and codes through L03. Roof access remains stairs-only.

## Space and Subspace identities

The package shares [202 Spaces](assets/identity/spaces.json) and [90 Subspaces](assets/identity/subspaces.json) with the viewer. Persist the UUIDv7. Reference codes run from `ECO-SPC-000001` to `ECO-SPC-000202` and from `ECO-SUB-000001` to `ECO-SUB-000090`. Each Space belongs to one Level. Each Subspace belongs to one Space. An undivided Space returns an empty list.

```ts
import {
  levelsForFacility, spacesForLevel, subspacesForSpace,
  resolveSpaceIdentity, resolveSubspaceIdentity,
} from '@aesircodeworks/eco-campus'
import { resolveStop } from '@aesircodeworks/eco-campus/destination'

const [apron] = levelsForFacility('A2')
const [passenger, cargo] = spacesForLevel(apron.identifier)
console.log(resolveStop(passenger.identifier)?.id, resolveStop(cargo.identifier)?.id) // A2, cargo
const beds = subspacesForSpace('ECO-SPC-000091') // Botanical Garden
console.log(beds.length, resolveSubspaceIdentity(beds[0].identifier)?.spatialAddress.length) // 8, 6
console.log(resolveSpaceIdentity('atrium')?.spans.length) // 5
```

- `spaceIdentities` and `subspaceIdentities` are keyed by UUID. The rank-specific resolvers accept a UUID, a full code or an exact drawing key. An optional second argument checks the direct parent. Use `requireSpaceIdentity` and `requireSubspaceIdentity` for throwing lookups.
- `spans` lists Level UUIDs beginning at the base Level. The atrium, stairwell and service shafts span five Levels. The lift shaft ends at L03. `spacesForLevel` lists direct children once. A physical Level underfoot can differ from the base Level in a Space address. A void has no floor.
- The 70 existing Tree Building drawing keys (`zone-0` through `zone-69`) remain aliases. The navigation mesh and Three.js groups expose `spaceIdentifier`. `session.interior` accepts the corresponding Space UUIDs and codes. Outdoor routes use only explicit `stopKey` associations. Passing a garden bed UUID does not invent a walkable destination.
- `campus.spatial.locate` returns the most specific available address. Modelled planting footprints take priority over the approximate radii of outdoor drawing labels. Use `resolveEntity` to select a drawing label directly.
- The 14 work and storage Subspaces in the Rain Laboratory, care and laundry, harvest, receiving, workshop, energy storage, water treatment and resource recovery Facilities have flush floor inlays. The [drawing dimensions](src/architecture/subspace-footprints.ts) are metres east and north of each Facility centre. The inlay perimeter belongs to the Subspace. Immediately outside, lookup returns its parent Space. Each tagged Three.js group in `placeModel` carries the same six-rank address as `locate` at the Level datum. Shared aisles and existing stops keep their original addresses.
- Run `node scripts/verification/destination.mjs <output-directory>` after building to export `EC-Spaces.csv` and `EC-Subspaces.csv`. Each row includes the full UUID address and parent references.

## Destination candidate in this workspace

The additive `/coordination` and `/destination` entry points are available in the local P11 build (staged with `npm run release:npm`).

```ts
import { Scene } from 'three'
import { createDestination, alignDoor, requireFacility } from '@aesircodeworks/eco-campus/destination'

const scene = new Scene()
const campus = createDestination()
scene.add(campus.root) // already transformed to Three.js Y-up
const { core, session } = campus
const off = session.on(({ action, id }) => console.log(action, id))
const pose = alignDoor('passenger', [0, 0, 0], 0)
console.log(pose.origin, pose.heading)
session.transfer('arrive', 'party', 'passenger', 'origin-site', 12)
core.interact('E01', 'open')
core.update(2) // example animation interval in seconds
const walk = session.travel('A1', 'E01', { role: 'hosted', stepFree: true })
const links = session.interior('E01', 'L03', true)
if (walk && links) session.reserve('party', requireFacility('ECO-FAC-000002').identifier, 'hosted', 12)
const saved = session.snapshot()
session.weather(true)
session.restore(saved)
campus.focus([0, -94, 1], 50, false)
session.release('party')
session.transfer('depart', 'party', 'passenger', 'origin-site', 12)
off()
campus.dispose()
```

- `facilities` contains the occupancy briefs. `stops` holds named locations. `surfaces` exposes polygon strips in EC-LOCAL metres. `route` is a static connectivity query. `session.travel` checks live exterior gates and rain closures. A missing or forbidden connection returns `null`. The shared registers are read-only. To transform coordinates, copy a stop with `[...stop.at]` or edit the independent points returned by `route()`. A route with no segments has length zero and `width: null`. Allow 0.12 m on either side of the stated probe. Strips represent nominal clear corridors. Furniture sweeps and agent avoidance remain separate checks.
- Both `session.travel` and `session.interior` require a door to be fully `Open` to use it as an endpoint or cross it. The rule applies in both directions, including after a restore. The lower-level `mesh.available()` reports physical clearance and can include a partly open door.
- `session.interior` returns `B01` transition IDs between an open entrance and a level, or between levels. Each floor uses all eligible stair and lift landings. Entrances use the exterior approach, independent of link order. Pass `true` for step-free links. `L03` is the highest lift stop. Use `core.navigation.build()` for detailed polygons and `core.physics` for collision checks. The host operates lifts, validates access, runs time and handles movement.
- `session.control(device, on, role)` requires the `service` role (valid roles: `visitor`, `hosted`, `resident`, `service`; valid devices: `D01.vents`, `F1.irrigation`, `F2.irrigation`, `E2.backup`, `W1.treatment`). Equipment flags describe intent. Rain closes the crown vents and blocks both travel and reservations for `B05` and `B06`, including their entrances, the `B05` interior and the forum bowl. `P02` remains open for through travel. The session applies all closures before sending a `control` event for a newly closed vent, one `release` per cancelled booking, then `weather`. Dry weather restores route access. It does not reopen the vents or reinstate bookings. The host handles relocation. Wet snapshots with bookings in closed spaces (or with `D01.vents` open) are rejected before any state changes. `session.reserve` takes one place per actor or party. Release before moving or departing. Roles and actor strings are host assertions. The event stream carries changed IDs. Listeners can query routes and snapshots. Apply further session changes after the callback returns. Listen to `core.events` separately for door and lift transitions.
- `session.snapshot()` writes `EC-P11/2` with the Facility UUID in `reservations[].place`. `restore()` also accepts `EC-P11/1` and translates legacy keys on a private copy before validation. Old saves are upgraded on the next snapshot. Transfer destinations, device keys and the embedded core snapshot keep their original formats. Keep the same campus options on restore. Weather and control flags, admissions and transfers round-trip as data. Host time, vehicles, people, save files and camera state stay external. Dispose a standalone `destinationSession(core)` separately from its caller-owned core.
- `alignDoor(kind, offset, heading)` takes the aircraft-local XYZ door offset in metres and its outward bearing clockwise from north in degrees. It returns a registration transform (`{ origin, heading }`) for the stationary handoff. Passenger and cargo anchors are provisional. `session.transfer` records a round trip. Departure must match the arrival's actor, kind, count and site identifier. A new arrival can start a different trip. It does not move an aircraft or call a server.
- `campus.focus(point, radius, roof)` selects building detail, with a simplified canopy at 60 m or less. `B01` keeps its detail when `radius` is above 60 m or the focus point lies within `Math.max(radius, 22)` m of `B01`'s center. Use the default radius of 70 m or higher for close review. `placeModel` creates a single EC-LOCAL group except for `B01`, which uses `createCampus`. `destinationSite` supplies a Three.js sibling layer for a core created with `{ omit: ['groves', 'people', 'pavilions', 'dome'] }` and paired with `syncDestination(core)` (which hides `B06`). For the integrated model prefer `createDestination()`.
- `/destination` also exports campus balance and site-planning utilities: `balance`, `balanceCSV`, `domeRunoff`, `laneCheck`, `corridors` and `assumptionsP10`.

Import `coordinate`, `occupancy`, `clashCSV` or `occupancyCSV` from `/coordination/geometry` to omit the weather series entirely. For full reports including the annual replay, import `coordinate`, `occupancy`, `annual`, `clashCSV`, `occupancyCSV` and `yearCSV` from `/coordination`. Use a core with `safetyStudy: true`. `coordinate(core, false)` retains the baseline routes. The default comparison uses revised members and envelopes without mutating the original scene.

The annual replay parses its weather series on first use. `yearCSV` exports mean temperature and relative humidity for each period. The in-memory `temperature` and `humidity` totals are sums of hourly readings. The annual replay includes hourly INMET A101 data from [Iporã Possantti and Rafael Barbedo](https://doi.org/10.5281/zenodo.14925215) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The extract selects Manaus 2024, converts UTC hour ends to local time, rounds to tenths and flags gaps. The replay estimates missing hours from the nearest available day at the same hour. This data retains its own license.

## Optional MP-X01 site

The package exposes `@aesircodeworks/eco-campus/expansion` for use alongside the normal campus in its exterior view.

```ts
import { Scene } from 'three'
import { createExpansion, journeys } from '@aesircodeworks/eco-campus/expansion'

const scene = new Scene()
const extension = createExpansion()
scene.add(extension.root)
extension.canopies.visible = false
const [east, north] = journeys.visitor.at(100) // metres from the terminal
const house = extension.footprints.get('H04')
// On teardown
extension.dispose()
```

The extension is a sibling of `campus.root`, with the same EC-LOCAL transform. It has its own buildings, paths, forest and covered walks. `expansionPlan` exposes the 30 ha concept register. `journeys` includes visitor, resident, freight and field routes, with distances in metres. The plan and built-in journeys are read-only. Custom `journey()` paths require at least two distinct points with finite coordinates. Pass a finite distance to `at(metres)`. The extension leaves the P01 world, navigation, collision, saved state and climate APIs unchanged. The new massing has no interiors or flight simulation.

## MP-X02 terrain study

The package exposes `@aesircodeworks/eco-campus/terrain` to attach a single site extension beside the exterior campus. The MP-X02 extension already includes the expansion buildings.

```ts
import { Scene } from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { createTerrainSite, terrainJourneys, deckLevel } from '@aesircodeworks/eco-campus/terrain'

const scene = new Scene()
const campus = createCampus({}, { openDomeSills: true, omit: ['people'] })
const site = createTerrainSite()
scene.add(campus.root, site.root)
site.terrain.contours.visible = true
site.terrain.season(false) // Low water. The default is high.
const [x, y] = terrainJourneys.visitor.at(50)
const z = deckLevel('visitor', y, x)
const ground = site.terrain.heightAt(x, y)
// When the host removes the study
site.dispose()
campus.dispose()
```

The optional `openDomeSills` setting interrupts the two base rings at the existing `D01` portal jambs. The default campus keeps the continuous rings. The terrain viewer also omits static scale figures that would stand in the proposed cart lane.

Coordinates use EC-LOCAL metres, east, north and up. The root maps these to Three.js as `(x, z, -y)`. The 2 m grid has a cutout around P01. Within the cutout, use P01 geometry for ground queries. Elsewhere on the site, `heightAt` interpolates the rendered triangles. Both seasonal water elevations (−1.38 and −0.36 m) are illustrative and independent of the building water model.

For `deckLevel('freight', y, x)`, supply both coordinates. The freight lane and the raised receiving ramp share northings at different heights. Other named journeys accept `deckLevel(key, y)`. Missing freight `x` or non-finite coordinates in `deckLevel`, `nearest` or `heightAt` throw `RangeError`.

The read-only `walkNetwork` describes deck spans with plan length, signed grade, width, access, four corners and neighbor indices. Connect corners 0–1–2 and 0–2–3 to draw the surface. `stepOnDeck(index, x, y, dx, dy, radius)` moves a walker on connected spans with a rail margin. Supply the current span and position. The result includes the next index and EC-LOCAL coordinates. Individual steps are limited to 20 m. The four guided journeys use horizontal distances. The 60 m north approach reserves a 1.8 m resident lane and a 2.8 m cart lane within the existing 5 m corridor. These dimensions are proposals pending vehicle and clearance checks.

This study has no surveyed elevations, flood prediction, access enforcement or vehicle dynamics. The original campus navigation, collision and saved state remain independent.

## P03.12 safety study in the workspace

```ts
import { createCampus } from '@aesircodeworks/eco-campus'
import { reviewSafety } from '@aesircodeworks/eco-campus/safety'

const campus = createCampus({}, { safetyStudy: true })
const review = reviewSafety(campus)
const { zone } = review.levels[2].zones[0]
const exit = review.evacuation(zone, 'E01')
const arrival = review.access(zone, 'E08')
const west = review.westExit(zone)
const assisted = review.levels[zone.floor].toBay(zone, 'west')
console.log(exit.distance, arrival.connected, west?.distance, assisted?.distance)
campus.dispose()
```

Enable `safetyStudy` for the revised layout and proposed west tower. The default campus retains its original six constraints for comparison. The option adds physical geometry and review traces. West bridges, stair and waiting areas are design studies outside the original free-walk and navigation meshes. A west trace combines a checked floor approach with explicit bridge and inclined stair centrelines to `P05`. The assisted trace stops at the turning pad beside the selected bay. The separate east and west approaches are checked with the waiting positions reserved.

Build a review once per furnished layout. It reads EC-LOCAL metres without moving doors or the lift. On each floor the solver floods a 12 cells/m grid, reserves the atrium and stair, includes open leaf pockets and checks shortcuts against rotated footprints. The frozen horizontal audit uses the same solver with its original inputs at 40 cells/m. An interrupted evacuation returns a `null` distance. Routine lift access yields no course for `RF`. [Viewer notes and limitations](https://github.com/aesircodeworks/eco-campus/tree/main/apps/architectural-viewer#safety--p0312) describe the geometric probes. The simulation engine remains external.

## P03.13 electrical study in the workspace

```ts
import { electricalDay, electricalCSV, schedule } from '@aesircodeworks/eco-campus/systems/electrical'

const day = electricalDay()
const powerLoss = electricalDay(undefined, {
  mode: 'outage',
  elapsedHours: 2,
  isolated: 'RF-WEST',
})
const atNoon = powerLoss.frames[72]
const csv = electricalCSV(powerLoss, 72)
console.log(schedule.length, day.peak.kW, atNoon.essentialGapKW, csv.length)
```

The first argument accepts P03.11 climate settings. Each of the 144 frames supplies ten-minute mean loads in kW. The schedule derives lighting from individual fixtures and strips, uses per-floor cooling requests, adjusts fans for occupancy and vent position, and derives pump duty from water volumes. Plug loads and lift duty are allowances. The normal run dispatches PV and site storage against the new demand. It replaces the climate load estimate inside this study only.

`boards`, `schedule` and `supply` describe schematic EC-LOCAL connections. `outage` samples a fixed elapsed time after loss of the normal bus at each clock setting. `depleted` disables both supplies. Outage and depleted cases return `null` for daily consumption and the site capacity review. One optional isolated branch is excluded from the start of the scenario. Check `essentialGapKW` even with remaining reserve. All ratings and diagram positions need engineering review.

## P03.14 stormwater study in the workspace

```ts
import { stormRun, stormCSV, siteSun } from '@aesircodeworks/eco-campus/systems/stormwater'

const local = stormRun({ event: 'april' })
const stress = stormRun()
const trial = stormRun({ transfer: true, receiverFill: 50 })
console.log(local.totals.rain, stress.last.uncontained, trial.last.uncontained)
const noon = siteSun('2024-04-11', 12)
const csv = stormCSV(trial)
```

`stormRun` produces 288 ten-minute intervals. Choose `april`, `august`, `may`, `twin` or `stress`. The default reproduces P03.11 with two 100 mm storms, vented `D01`, a 40% full cistern, empty gallery and vault, ordinary power and `W2` disconnected. `closed` switches to one 12° collector. `fill`, `reserve` (gallery and vault together) and `receiverFill` are percentages from 0 to 100. `transfer` enables the finite `W2` trial. `fault` accepts `normal`, `outage`, `reuse`, `recovery` or `transfer` for the entire run.

Each frame starts at elapsed hour `t`. Water volumes in m³ and cumulative balances are reported at the end of that interval. `water.excess` and `dirtyExcess` are incremental. `uncontained` is cumulative and `error` is the residual after losses, reuse, first flush, all stores and excess. `firstSpill` is absent when the system contains the run. The [viewer guide](https://github.com/aesircodeworks/eco-campus/tree/main/apps/architectural-viewer#stormwater--p0314) explains the assumptions. The `W2` transfer is a sensitivity test. There is no authorized discharge or assumed infiltration.

### Site and hourly weather

MP-X01 uses 2.60° S, 60.55° W and 85 m nominal elevation for sky and clock. EC-LOCAL stays in metres, +X east, +Y true north and +Z up. `siteSun` uses the [NOAA fractional-year equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) with Manaus civil time (UTC−04), geometric altitude and clockwise azimuth from true north. `bearing` is relative to project north, currently aligned to true north. The fictional site has no survey tie.

The three 48-hour excerpts come from INMET automatic station A101, Manaus (3.10333° S, 60.01639° W, 61.25 m). Credit goes to Iporã Possantti and Rafael Barbedo, [A mirror dataset designed for hydrometeorological time series analysis in Brazil](https://doi.org/10.5281/zenodo.14925215), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These observations represent regional conditions. Canopy wind, local sub-hourly peaks and long-term storm frequency remain unknown.

To reproduce the selection from `inmet_autoh_db.parquet`, filter `station_id` to A101 and convert UTC `datetime` to UTC−04. Keep local timestamps in 2024. Round hourly precipitation `p` (mm), dry-bulb temperature `temp_db` (°C), relative humidity `rm` (%), wind speed `ws` (m/s) and direction from true north `wd` (°) to one decimal. Require all five fields to be finite and within 0–400, 0–55, 0–100, 0–90 and 0–360 respectively. These are selection filters only. No missing data were filled. This left 8,702 distinct hourly timestamps. Require all 48 hour ends from 01:00 on day one to 00:00 following day two. The screen yielded 262 complete pairs. Select the wettest complete pair within April, the first rain-free pair within August and the wettest available pair across the screened year.

`stormRun` spreads each hourly rainfall total over six equal ten-minute increments and holds the other end samples constant. The CSV includes the source sample timestamp, station, credit and link. Solar geometry uses each interval end. Temperature, wind and humidity provide context. Rain is the measured input to the hydraulic balance. The two synthetic comparisons keep the original P03.11 solar clock, without assigning observations to undated events.

## Entry points

| Import suffix | Contents |
| --- | --- |
| Main entry | `createCampus`, `modelRevision`, `entries`, `levelEntries`, `Campus`, `Entry`, `CampusState`, `RenderOptions`, `FocusOptions` |
| `/core` | EC-LOCAL site data, floor plates, geometry helpers and layer types without a renderer |
| `/three` | Campus factory, coordinate transforms, white materials, geometry helpers and `sceneCost` |
| `/architecture`, `/landscape` | Frame, façade, tree, outdoor spaces and drainage |
| `/interactions`, `/spatial` | Door and lift components, command/event types, collision map, destinations, floors and stairs |
| `/physics` | Static and dynamic collision shapes, portals, landings, standing clearance (`clear`) and `Body`/`Box`/`Portal` types |
| `/view` | Frozen View types, staged validator, exact defaults and camera conventions |
| `/view/schemas` | Five frozen v1 schemas with offline spatial and Navigation v1 dependencies |
| `/navigation/schemas` | The 17 frozen navigation schemas and their spatial identity dependency |
| `/navigation` | Walkable mesh, polygon and transition types for destinations, door links and host occupancy queries |
| `/systems` | Service shafts, plumbing and ventilation routes |
| `/systems/lighting`, `/systems/water`, `/systems/energy`, `/systems/climate` | P03.11 lighting, rainwater, power and coupled weather studies |
| `/safety` | P03.12 evacuation, lift access, assisted refuge bays, stair headroom and floor field probes |
| `/systems/electrical` | P03.13 boards, circuit and equipment schedule, daily supply, emergency snapshots and CSV |
| `/systems/stormwater` | P03.14 site sun, A101 weather, 48-hour drainage, W2 transfer trial and CSV |
| `/expansion` | MP-X01 30 ha concept site massing, plan register and journeys |
| `/terrain` | MP-X02 terrain relief, seasonal water, rainforest, boardwalk deck network and journeys |
| `/coordination/geometry` | Frame, circulation and related CSV reports (`clashCSV`, `occupancyCSV`) without the annual weather series |
| `/coordination` | P03.15–18 frame, circulation, annual climate replay and CSV studies (`yearCSV`) |
| `/destination` | P04–P11 destination assembly, named stops, routes, access, controls, transfers and campus balance |

The P03.11 studies retain their illustrative weather. P03.14 adds dated 48-hour regional samples, and P03.17–18 adds the annual 2024 replay. They support design comparisons. The package version and model revision are independent.

## Examples

- [Minimal Three.js scene](https://github.com/aesircodeworks/eco-campus/tree/main/examples/basic-scene) — supplies a camera, lighting and orbit controls.
- [Interaction example](https://github.com/aesircodeworks/eco-campus/tree/main/examples/interactions) — operates a door and the elevator.
- [Environmental example](https://github.com/aesircodeworks/eco-campus/tree/main/examples/environmental-systems) — runs two weather scenarios without a renderer.
- [Navigation example](https://github.com/aesircodeworks/eco-campus/tree/main/examples/navigation) — traces the entrance, lift and roof stair sequence.

## License

The library and bundled campus geometry are distributed under the MIT License. See the `LICENSE` file in this package. Both the [adapted 48-hour A101 weather excerpts](#site-and-hourly-weather) and the [annual 2024 INMET A101 weather series](#destination-candidate-in-this-workspace) come from Iporã Possantti and Rafael Barbedo ([doi:10.5281/zenodo.14925215](https://doi.org/10.5281/zenodo.14925215)) and retain their separate [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) attribution.
