# Working with the `@aesircodeworks/eco-campus` API

Start with the [package README](../../packages/eco-campus/README.md) for installation, entry-point selection, coordinate conventions, and the quickstart scene. Use the topic guides below when integrating specific subsystems.

## Topic guides

| Guide                                                     | Covers                                                                                                                                                          |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Core campus](core-campus.md)                             | `createCampus`, doors, elevator, commands/events, `spatial` queries, `physics` collision shapes, snapshots, environment time, and rendering budgets             |
| [Spatial identities](spatial-identities.md)               | All six spatial ranks (Site through Subspace), `resolve*` / `require*` lookups, `spans`, Three.js `userData`, and floor inlays                                  |
| [Navigation and walkable mesh](navigation.md)             | Navigation v1 register and schemas, `campus.navigation.build()` walkable mesh, cell sizing, occupancy, and door-state rules                                     |
| [Representation and View v1](views.md)                    | Ajv 2020-12 schema setup, `createViewValidator`, four validation stages, presets, cutting planes, and camera conventions                                        |
| [Destination assembly and Immersive Dome](destination.md) | `createDestination`, exterior/interior routes, reservations, rain closures, device controls, `EC-P11/2` snapshots, aircraft handoff, and Immersive Dome exports |
| [Site and engineering studies](studies.md)                | Site expansion, terrain decks, safety, electrical, stormwater, building climate, coordination/annual replay, and weather dataset methodology                    |

## Runnable examples

- [Minimal Three.js scene](../../examples/basic-scene/main.js) ([preview](../architecture/campus-example.png))
- [Door and elevator example](../../examples/interactions/index.mjs)
- [Climate example](../../examples/environmental-systems/index.mjs)
- [Navigation example](../../examples/navigation/index.mjs)

## Quick recipes

### Walk through the south entrance

```ts
import { createCampus } from '@aesircodeworks/eco-campus'
import { normalLayers } from '@aesircodeworks/eco-campus/spatial'
import { world } from '@aesircodeworks/eco-campus/three'

const campus = createCampus()
const feet = { x: 0.0576, y: -22, z: 0 }
campus.doors.get('E01')?.open()
campus.update(1)
campus.layout.advance(feet, 0, 3, normalLayers)
const cameraPosition = world(feet.x, feet.y, feet.z + 1.66)
```

`layout.advance` changes `feet` in place and returns nothing. To get a new point instead, use [`spatial.move`](core-campus.md#spatial-queries).

The example advances one second as a single step; interactive hosts pass elapsed seconds each frame. Coordinates supplied to the walking map are EC-LOCAL metres, including the previous elevation (`z: 0` starts at grade).

### Inspect a level in plan view

```ts
campus.sync('plan', normalLayers, 0, 4, 0, { seeBelow: true })
campus.sync('campus', normalLayers, 0)
```

The first call selects `RF` (index `4`) with the opening mask enabled. A custom renderer must provide a stencil buffer for `seeBelow`. The second call restores the full campus.

## Generated API reference

Run `npm run docs:api` from the repository root and open `build/api/index.html`. The command requires [Deno 2](https://docs.deno.com/runtime/) and covers every public entry point. Its output stays out of Git.

`npm run docs:lint` lists public exports without a JSDoc comment or an explicit type. It currently reports existing gaps and exits non-zero.

- Write symbol documentation as `/** */` comments in `packages/eco-campus/src/`.
- Describe returned objects in a named interface (as `Campus`, `Destination`, and `DestinationSession` do); anonymous return types hide methods from the generated reference.
- Comments on interfaces and types leave compiled JavaScript unchanged. Comments on functions, classes, and constants are copied into compiled output, which makes the viewer's [rendering record](../architectural-viewer/pages.md#geometry-and-verification) stale — batch those edits and refresh the record once.
