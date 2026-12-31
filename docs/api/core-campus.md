# Core campus API

This guide covers `createCampus()` from `@aesircodeworks/eco-campus` — the central 2.88 ha campus, Tree Building (`B01`), interactive doors and elevator, spatial queries, collision proxies, state snapshots, and rendering budgets.

> [!NOTE]
> For the full 30 ha integrated Site (41 Facilities, exterior path network, weather closures, and reservations), use [`createDestination()`](destination.md) instead of mounting multiple scene assemblies together.

## Scene creation and layers

```ts
import { Scene, HemisphereLight } from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'

const scene = new Scene()
const campus = createCampus({ dome: true, people: false })
scene.add(campus.root, new HemisphereLight(0xffffff, 0xe2dfd6, 2))

function tick(deltaSeconds: number) {
  campus.update(deltaSeconds)
}

function unload() {
  campus.dispose()
}
```

- **Visibility options (`LayerState`)** are `dome`, `people`, `trees`, `furniture`, `facade`, and `labels`. The initial campus shows the white model with the exterior dome hidden by default.
- Layer flags toggle visibility rather than geometry creation. Physical room signs remain part of the browser model regardless of `labels`. Running in Node omits canvas-based physical signs.
- `dispose()` detaches `campus.root` and releases the model's own render resources. Host additions, lights, and the renderer remain the host's responsibility.

## Doors, elevator, and walking

| Mechanism                                    | Usage                                                                                                                                                                                                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `campus.doors`                               | Map of door controllers keyed by ID: entrances (`E01`, `E08`), six terrace doors (`D11`–`D13`, `D21`–`D23`), and sixteen support-room doors (`zone-54`–`zone-69`). Call `open()` or `close()`, advance time, and read `state` or `fraction`.   |
| `campus.elevator`                            | Call `elevator.call('L00')` to request a stop. Once open, call `elevator.go('L03')` to board and travel, then `elevator.leave()` on arrival. Requests return a boolean. `RF` is stairs-only. `elevator.floor` reports the last completed stop. |
| `campus.layout.advance(feet, dx, dy, flags)` | Moves an EC-LOCAL point in place against walkable surfaces and moving doors, and returns nothing. Start with `normalLayers` from `@aesircodeworks/eco-campus/spatial`, and match the `furniture` and `trees` flags passed to `createCampus`.   |
| `campus.update(seconds)`                     | Advances requested door and lift motion. Use a single clock per mechanism. `seconds` must be finite and non-negative; invalid steps throw `RangeError` before advancing anything.                                                              |

## Commands, events, and controls

Use the command API for discovery-driven interactions (for example, player prompts or scripted agents) and `events` to observe state transitions.

### Commands

- `campus.nearby(feet, metres)` lists entities and their available actions within `metres` (anchor distance, default `2.5`).
- `campus.actions(id)` lists actions for any entity remotely.
- `campus.interact(id, action)` requests an action (for example `interact('E01', 'open')`) and returns `false` if rejected. Advance the clock with `update(seconds)` to complete movement.
- Reach and line-of-sight checks belong to the host. An entrance opened by command stays open across movement and animation ticks until closed, while nearby visitors can still trigger automatic opening.
- **Elevator command sequence:** `interact('lift:L00', 'call')` → `board` at the same stop (or `dismiss` an empty car) → `go` on the destination (such as `lift:L03`) → `leave` there. Use elevator phase and passenger view state for timing.

### Events and study controls

- `campus.events.on(type, handler)` subscribes to an event and returns an unsubscribe function. Every event includes `type` and `entityId`.
- `door:opened` and `door:closed` fire at the end of `updateDoors()` (including calls triggered by `update()`).
- `lift:changed` emits synchronously during commands and ticks (including direct `elevator` calls). Its `entityId` identifies the last completed stop, and the payload also includes `phase` and `target`.
- Listener exceptions are logged independently without stopping other listeners. `dispose()` disables all subscriptions.
- `campus.configure({ storm: 60, lighting: 'auto' })` updates building study inputs (`storm` is 0–100 mm daily depth) and emits `controls:changed` only when a value changes. Read a copy with `campus.controls()`. The host renders lights and decides how to apply the study.

## Spatial queries

All positions are EC-LOCAL metres (`x` east, `y` north, `z` up) at the walker's feet. Headings are radians counterclockwise from east. Convert to Three.js only at the rendering boundary. Legacy world entity IDs are stable within `modelRevision` (`P03.11`).

The catalog (`campus.entities`) includes destinations, buildings, floors, doors, stair approaches, and elevator lobbies. A support room such as `zone-54` has a distinct door entity `door:zone-54` whose legacy controller key in `campus.doors` is `zone-54`.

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

| Method                                    | Behavior and caveats                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `spatial.queryRadius(pos, radius, kind?)` | Measures 3D distance to entity anchors. Pass `Infinity` to return every match sorted by distance. Floor anchors sit at plate centers and can lie inside the atrium.                                                                                                                                                                                                                                                                                                            |
| `spatial.locate(feet)`                    | Returns the enclosing Site, Zone, Building, Floor, Room, Zone key, and Space/Subspace identifiers. Between floors, preserves `B01` membership without assigning a floor or room. `room` matches oriented partitions (including shifted walls); `zone` identifies the room or open bay; use `spaceIdentifier` for all registered Spaces (including circulation galleries). `siteIdentifier` and `zoneIdentifier` are reported separately from the historical indoor `zone` key. |
| `spatial.surface(at)`                     | Accepts a `Position` object (`{ x, y, z }`) and returns a walkable point near `at.z` or `null`, accounting for moving obstructions. Returns `null` for non-finite coordinates.                                                                                                                                                                                                                                                                                                 |
| `spatial.ground(x, y)`                    | Returns walking grade (with steps in the `B06` Circular Forum and `0` elsewhere). The `W01` and `W02` entity elevations give the water surface. The model does not expose basin bed elevations.                                                                                                                                                                                                                                                                                |
| `spatial.move(feet, dx, dy)`              | Returns a new point, honoring `furniture` and `trees` settings. Rejects displacements longer than the site diagonal and throws `RangeError` for non-finite coordinates. Set a validated position directly for teleports.                                                                                                                                                                                                                                                       |
| `spatial.resolveEntity(key)`              | Resolves central model entities directly (including outdoor drawing labels).                                                                                                                                                                                                                                                                                                                                                                                                   |

> [!NOTE]
> The Tree Building boundary starts outside its door line. With `E01` closed, a person stopped at the door already gets `B01`, `L00` and Circulation Gallery from `spatial.locate()`. To confirm that someone went in, compare their position with the door entity. For the straight walk above, `feet.y > door.position.y` is enough. The door sits at a slight angle, so away from its center use the `yaw` of its entry in `campus.physics.portals`. The door center is at `y ≈ -20.52`. The `E01` point at `y = -22` in the [P01 drawings](../master-plan/README.md) is on the building boundary, outside the door.

## Collision data

Import types and defaults (`Body`, `Box`, `Portal`, `CollisionData`, `pedestrian`) from `@aesircodeworks/eco-campus/physics`. The host owns physics bodies and collision response.

- `campus.physics.staticShapes()` exports simplified EC-LOCAL movement proxies:
  - `ceilings` — support-room ceiling and luminaire boxes
  - `boxes` — plan obstacle boxes (full sizes, yaw in radians, nominal heights)
  - `footprints` — discs for `B02`, `B03`, `B04`, `B07` and the `W01` and `W02` basins (`B01`, `B05` and `B06` are not included)
  - `trunks` — tree trunks (when `trees` layer is visible)
  - `slabs` — floor plates with openings (centers are top surfaces; undersides give ceiling bounds; stair and atrium cuts use the tree axis)
  - `treads` — radial stair sectors
  - Rebuild after changing layer visibility.
- `campus.physics.dynamicShapes()` samples current sliding door barriers (two per door, one on each side of the opening) and the elevator platform. Call after `campus.update()`.
- `campus.physics.clear(feet, { radius: 0.3, height: 1.8 }, ignoreDoors?)` checks standing clearance near a walking surface. Pass `true` as the third argument to assume fully open doors.
- `campus.physics.portals` and `campus.physics.landings` expose opening widths and thresholds. The lift shaft remains excluded from walking.

## Snapshots and environment time

- `campus.getState()` returns a detached JSON snapshot tagged with schema and model revision.
- `campus.restoreState(snapshot)` silently resumes manual doors, queued elevator trips, control inputs, and the climate study without emitting past transitions. Refresh host panels and lighting from `controls()` afterwards.
- Snapshots exclude the host, camera, transient proximity sensors, rendering layers, and visitors.
- Saving inside a synchronous event listener is supported. Calling `restoreState()` inside an event listener throws to prevent an interrupted update from advancing restored state — defer restoration until the listener returns (for example with `queueMicrotask`).
- `campus.advanceEnvironment(seconds)` steps the P03.11 climate study separately from door and lift motion, in chunks up to 7 days. The first interval starts at midnight; each completed 600-second tick applies the current `controls()` and updates water stores, battery, and floor temperatures. Partial intervals carry across snapshots.

## Rendering budgets

Pass `RenderOptions` as the second argument to `createCampus(layers, options)` to trim scene construction cost while preserving metadata and collision rules. Import `RenderOptions` and `FocusOptions` from `@aesircodeworks/eco-campus` or `@aesircodeworks/eco-campus/three`.

| Option                                            | Effect                                                                                                                                                                                      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `omit: ['groves', 'pavilions', 'people', 'dome']` | Skips constructing the listed above-ground groups (`dome` includes its portals and rings). The sunken forum and water basins remain as terrain even at long distances.                      |
| `distantMassing: true`                            | Enables shared, instanced white proxy geometry for distant above-ground pavilions.                                                                                                          |
| `openDomeSills: true`                             | Interrupts the two base rings at the `D01` portal jambs (used with the [terrain study](studies.md#terrain-and-boardwalk-network)).                                                          |
| `safetyStudy: true`                               | Enables the revised interior layout and proposed west egress tower (used with the [safety](studies.md#safety-study) and [coordination](studies.md#coordination-and-annual-replay) studies). |

### View sync and distance culling

- `campus.sync(mode, layers, amount, index?, heading?, options?)` applies a view mode, explosion amount (`0`–`1`), integer level index (`0`–`4`, default `0`), and finite heading (default `0`). Invalid arguments throw `RangeError` before modifying the scene or camera focus.
- Every successful `sync()` resets culling visibility, including on camera updates. To keep culling active, call `campus.rendering.focus(feet, { detailDistance: 35, farDistance: 100, floorRadius: 1 })` **after every `sync()`** and whenever the observer moves.
- Coordinates are EC-LOCAL; pavilion distances are measured from their edges in metres. In `campus` and `walk` modes, `floorRadius` counts neighboring plates when the observer is inside the nearest `B01` plate footprint. Exterior viewpoints keep all floors; isolated and study views keep their selected levels.
- `rendering.focus()`, `rendering.reset()`, and `sync()` each return `true` when visibility changes. If shadows update manually, refresh them whenever any of these returns `true`.
- `campus.rendering.stats(visibleOnly?)` counts visible meshes, instances, triangles, materials, and unique geometry/instance buffer bytes. Pass `false` to measure the full scene. (In a workspace checkout, `npm run benchmark` reports 120 CPU update samples per profile after warmup, excluding GPU work.)
