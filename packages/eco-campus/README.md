# @aesircodeworks/eco-campus

Three.js architectural white model of the Eco Campus — with walkable floors, interactive doors and elevator, permanent spatial identities, navigation, view validation, and building/site engineering studies.

The host application supplies the renderer, lights, camera, controls, and render loop. This package never opens a window, attaches DOM input handlers, or starts its own animation loop.

[Choose an entry point](#choose-an-entry-point) · [Installation](#installation) · [Quick start](#quick-start) · [Core capabilities](#core-capabilities) · [Entry points](#entry-points) · [Examples](#examples)

## Choose an entry point

Pick the assembly that matches your scene or workflow:

| Need                                                                               | Factory / Import                                                         | Package subpath                          |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| Central campus & Tree Building (`B01`), doors, elevator, walkable mesh             | `createCampus`                                                           | `@aesircodeworks/eco-campus`             |
| Full 30 ha integrated Site (41 Facilities, routes, reservations, weather closures) | `createDestination`                                                      | `@aesircodeworks/eco-campus/destination` |
| Headless identity lookup, navigation register, or View validation (no renderer)    | `resolveSpatialIdentity`, `getNavigationRegister`, `createViewValidator` | root, `/destination`, `/view`            |
| Standalone Immersive Dome (`B07`) architecture and interior studies                | `createPresentationDome`                                                 | `@aesircodeworks/eco-campus/destination` |
| Optional 30 ha concept massing or terrain & boardwalk deck study                   | `createExpansion`, `createTerrainSite`                                   | `/expansion`, `/terrain`                 |

> [!WARNING]
> Do not mount overlapping site assemblies together. `createDestination()` is standalone — do not combine it with `createCampus()`, `/expansion`, or `/terrain`. When using `createCampus()`, you may mount **at most one** sibling extension (`createExpansion()` or `createTerrainSite()`, which are mutually exclusive because `/terrain` already includes the expansion footprints).

## Installation

Requires an ES module project on **Node.js 24+** or a modern browser bundler (such as Vite), sharing the host's Three.js `0.187` instance.

From a repository checkout, build and verify a local archive with `npm run release:npm`, then install it alongside Three.js (adjust the path to your checkout):

```sh
npm install ./release/npm/aesircodeworks-eco-campus-0.7.0.tgz three@^0.187.0
```

For TypeScript projects, install the optional Three.js declarations:

```sh
npm install --save-dev @types/three@^0.187.0
```

> [!NOTE]
> Verify local tarballs against `release/npm/SHA256SUMS` — package manifest versions and model revisions evolve independently. See the [npm release checklist](https://github.com/aesircodeworks/eco-campus/blob/main/docs/npm-release.md) for verification details.

## Quick start

```ts
import { Scene, HemisphereLight } from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'

const scene = new Scene()
const campus = createCampus({ dome: true, people: false })
scene.add(campus.root, new HemisphereLight(0xffffff, 0xe2dfd6, 2))

campus.doors.get('E01')?.open()
campus.elevator.call('L00')

// Call from the host's render loop with elapsed seconds.
function tick(deltaSeconds: number) {
  campus.update(deltaSeconds)
}

// Call on teardown to detach root and release GPU resources.
function unload() {
  campus.dispose()
}
```

`createCampus()` renders the white model with the exterior dome hidden by default. Visibility flags (`LayerState`: `dome`, `people`, `trees`, `furniture`, `facade`, `labels`) toggle visibility without recreating geometry; running in Node omits canvas-based physical room signs.

## Coordinates and units

- **1 unit = 1 metre.** The central tree axis at nominal paving is the origin `(0, 0, 0)`.
- **Model space (`EC-LOCAL`)** is right-handed with `+X` east, `+Y` north, and `+Z` up. All spatial queries, collision shapes, navigation meshes, and positions use EC-LOCAL metres at the walker's feet.
- **Three.js space** is Y-up `(x, z, -y)`. `campus.root` carries that rotation directly; `createDestination().root` is an unrotated `THREE.Group` wrapping its already-rotated `core.root` and `layer.root` children (so overlays attached directly to `destination.root` must already be in Three.js Y-up coordinates). Import `world(x, y, z)` and `local(vector)` from `@aesircodeworks/eco-campus/three` to convert once at the rendering boundary.

## Core capabilities

Detailed API references, edge cases, and worked examples live in the repository's [API guides](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/README.md).

### Core building, interactions, and physics

Operate doors (`E01`, `E08`, terraces, support rooms) and the `L00`–`L03` elevator (`RF` is stairs-only) directly or via `nearby()` / `interact()` / `events.on()`. Query rooms and walkable surfaces with `campus.spatial`, export collision proxies with `campus.physics`, persist state with `getState()` / `restoreState()`, and control LOD/culling with `campus.rendering.focus()`.
→ [Core campus API guide](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/core-campus.md)

### Spatial identities (388 permanent Entities)

Every location belongs to a strict six-rank hierarchy with permanent lowercase UUIDv7 identifiers and Reference Codes:

| Rank     | Count | Code prefix | Example                                   |
| -------- | ----: | ----------- | ----------------------------------------- |
| Site     |     1 | `ECO-SIT-`  | `ECO-SIT-000001` (Eco Campus)             |
| Zone     |     8 | `ECO-ZON-`  | `ECO-ZON-000001` (Central Campus)         |
| Facility |    41 | `ECO-FAC-`  | `ECO-FAC-000001` (Tree Building)          |
| Level    |    46 | `ECO-LVL-`  | `ECO-LVL-000005` (Roof Level)             |
| Space    |   202 | `ECO-SPC-`  | `ECO-SPC-000090` (Auditorium)             |
| Subspace |    90 | `ECO-SUB-`  | `ECO-SUB-000049` (Immersive Presentation) |

```ts
import { resolveSpatialIdentity, spatialIdentities } from '@aesircodeworks/eco-campus'

const disc = resolveSpatialIdentity('ECO-SUB-000049')!
console.log(disc.spatialAddress.map((id) => spatialIdentities[id].name))
// ['Eco Campus', 'Central Campus', 'Immersive Dome', 'Ground Level', 'Auditorium', 'Immersive Presentation']
```

→ [Spatial identities API guide](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/spatial-identities.md)

### Integrated Site (`createDestination`)

Combine the core Tree Building with all 40 surrounding Facilities, exterior/interior routing, role-checked equipment controls, rain closures, Facility reservations, aircraft transfer handoffs, `EC-P11/2` snapshots, and Immersive Dome studies:

```ts
import { Scene } from 'three'
import { createDestination, requireFacility } from '@aesircodeworks/eco-campus/destination'

const scene = new Scene()
const site = createDestination()
scene.add(site.root)

site.core.interact('E01', 'open')
site.core.update(2)

const exterior = site.session.travel('A1', 'E01', { role: 'hosted', stepFree: true })
const interior = site.session.interior('E01', 'L03', true)
if (exterior && interior) {
  site.session.reserve('party', requireFacility('ECO-FAC-000002').identifier, 'hosted', 12)
}

site.dispose()
```

→ [Destination assembly & Immersive Dome guide](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/destination.md)

### Navigation and walkable mesh

- **Navigation v1 register** (`getNavigationRegister`, `resolveNavigationEndpoint`, 17 Draft 2020-12 JSON Schemas) gives exterior and interior routes persistent references independent of coordinates.
- **Walkable mesh** (`campus.navigation.build()`) generates axis-aligned floor polygons, bidirectional door/stair/lift transitions, 70 destination anchors, and live zone occupancy counts.

→ [Navigation & walkable mesh guide](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/navigation.md)

### Representation and View v1

Validate serialized architectural Views (Plans, Sections, Elevations, Axonometrics, Perspectives, Exploded, Walkthroughs) through four observable stages (`schema` → `register` → `geometry` → `runtime`) using the bundled offline schema set (`viewSchemaSet`) and `createViewValidator`.
→ [Representation & View v1 guide](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/views.md)

### Site and engineering studies

| Study                        | Import subpath                            | What it provides                                                                      |
| ---------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| Site expansion               | `/expansion`                              | 30 ha concept massing, register, and visitor/resident/freight/field journeys          |
| Terrain & decks              | `/terrain`                                | Relief mesh, rainforest canopy, seasonal water, boardwalk `walkNetwork`, `stepOnDeck` |
| Evacuation & access safety   | `/safety`                                 | Revised access layout (`safetyStudy: true`), evacuation traces, refuge bays, headroom |
| Electrical distribution      | `/systems/electrical`                     | 534-item circuit schedule, 144-step daily dispatch, outage/depleted reserve snapshots |
| Stormwater & solar           | `/systems/stormwater`                     | 48-hour rainfall/storage/recovery runs, `W2` transfer trial, `siteSun` solar geometry |
| Building climate & utilities | `/systems/*`                              | Standalone lighting, rainwater, PV/battery energy, and coupled 48-hour climate models |
| Frame & annual coordination  | `/coordination`, `/coordination/geometry` | Structural/service clash checks, occupied circulation sweeps, and 2024 annual replay  |

→ [Site & engineering studies guide](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/studies.md)

## Entry points

| Import suffix                                                                | Contents                                                                                                                                                                     |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Main entry                                                                   | `resolveSpatialIdentity`, `spatialIdentities`, `createCampus`, `modelRevision`, `entries`, `levelEntries`, `Campus`, `Entry`, `CampusState`, `RenderOptions`, `FocusOptions` |
| `/core`                                                                      | EC-LOCAL site data, floor plates, geometry helpers and layer types without a renderer                                                                                        |
| `/three`                                                                     | Campus factory, coordinate transforms, white materials, geometry helpers and `sceneCost`                                                                                     |
| `/architecture`, `/landscape`                                                | Frame, façade, tree, outdoor spaces and drainage                                                                                                                             |
| `/interactions`, `/spatial`                                                  | Door and lift components, command/event types, collision map, destinations, floors and stairs                                                                                |
| `/physics`                                                                   | Static and dynamic collision shapes, portals, landings, standing clearance (`clear`) and `Body`/`Box`/`Portal` types                                                         |
| `/view`                                                                      | Frozen View types, staged validator, exact defaults and camera conventions                                                                                                   |
| `/view/schemas`                                                              | Five frozen v1 schemas with offline spatial and Navigation v1 dependencies                                                                                                   |
| `/navigation/schemas`                                                        | The 17 frozen navigation schemas and their spatial identity dependency                                                                                                       |
| `/navigation`                                                                | Walkable mesh, polygon and transition types for destinations, door links and host occupancy queries                                                                          |
| `/systems`                                                                   | Service shafts, plumbing and ventilation routes                                                                                                                              |
| `/systems/lighting`, `/systems/water`, `/systems/energy`, `/systems/climate` | Lighting, rainwater, power and coupled building climate studies                                                                                                              |
| `/safety`                                                                    | Evacuation, lift access, assisted refuge bays, stair headroom and floor field probes                                                                                         |
| `/systems/electrical`                                                        | Boards, circuit and equipment schedule, daily supply, emergency snapshots and CSV                                                                                            |
| `/systems/stormwater`                                                        | Site sun, A101 weather excerpts, 48-hour drainage, `W2` transfer trial and CSV                                                                                               |
| `/expansion`                                                                 | 30 ha concept site massing, plan register and journeys                                                                                                                       |
| `/terrain`                                                                   | Terrain relief, seasonal water, rainforest, boardwalk deck network and journeys                                                                                              |
| `/coordination/geometry`                                                     | Frame, circulation and related CSV reports (`clashCSV`, `occupancyCSV`) without the annual weather series                                                                    |
| `/coordination`                                                              | Frame, circulation, annual 2024 climate replay and CSV studies (`yearCSV`)                                                                                                   |
| `/destination`                                                               | Integrated Site assembly, navigation register, routes, access, controls, transfers, campus balance and Immersive Dome studies                                                |

## Examples

- [Minimal Three.js scene](https://github.com/aesircodeworks/eco-campus/tree/main/examples/basic-scene) — camera, lighting, and orbit controls
- [Interactions](https://github.com/aesircodeworks/eco-campus/tree/main/examples/interactions) — operating doors and the elevator
- [Environmental systems](https://github.com/aesircodeworks/eco-campus/tree/main/examples/environmental-systems) — comparing two weather scenarios without a renderer
- [Navigation](https://github.com/aesircodeworks/eco-campus/tree/main/examples/navigation) — walking the entrance, lift, and roof stair sequence

## License and data attribution

The library and bundled campus geometry are distributed under the MIT License (see `LICENSE` in this package).

Both the adapted 48-hour stormwater excerpts (`/systems/stormwater`) and the annual 2024 replay (`/coordination`) derive from INMET automatic station A101 (Manaus) observations compiled by **Iporã Possantti and Rafael Barbedo**, [_A mirror dataset designed for hydrometeorological time series analysis in Brazil_](https://doi.org/10.5281/zenodo.14925215), and retain their separate [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license. See [Site and hourly weather](https://github.com/aesircodeworks/eco-campus/blob/main/docs/api/studies.md#site-and-hourly-weather) for extraction details.
