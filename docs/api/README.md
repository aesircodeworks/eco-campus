# Working with the campus

[Installation, entry points and units](../../packages/eco-campus/README.md) · [Minimal Three.js scene](../../examples/basic-scene/main.js) · [Door and elevator example](../../examples/interactions/index.mjs) · [Climate example](../../examples/environmental-systems/index.mjs)

## Expanded destination

See [the package example](../../packages/eco-campus/README.md#destination-candidate-in-this-workspace) for `createDestination`, exterior routes, transfers and snapshots. The [handoff register](../P11.md) documents the relationship between the core and destination layers.

## Walk through the south entrance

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

The example advances one second as a single step. Interactive hosts normally pass elapsed seconds every frame. Coordinates supplied to the walking map are local metres, including the previous elevation. A zero elevation starts at grade.

## Inspect the building

```ts
campus.sync('plan', normalLayers, 0, 4, 0, { seeBelow: true })
campus.sync('campus', normalLayers, 0)
```

The first call selects RF, index 4, with the opening mask enabled. A custom renderer must provide a stencil buffer for this effect. The viewer already does. The second call restores the full campus. For app-specific controls and camera composition see [the viewer entry point](../../apps/architectural-viewer/src/main.ts).
