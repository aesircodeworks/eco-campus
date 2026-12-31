# Navigation and walkable mesh API

Eco Campus separates navigation into two layers:

1. **Navigation v1 register** — immutable graph of named points, transitions, defaults, and compatibility bindings shared by the exterior campus and Tree Building interior.
2. **Walkable mesh (`campus.navigation`)** — runtime 2D floor polygons, transition anchors, and occupancy counts derived from live geometry and body clearance.

For the frozen v1 dictionary, decision record, and audit tests, see [packages/eco-campus/assets/navigation/README.md](../../packages/eco-campus/assets/navigation/README.md).

## Navigation v1 register

Import `getNavigationRegister` and resolution helpers from `@aesircodeworks/eco-campus/destination` (or `@aesircodeworks/eco-campus/navigation` for the context/resolver helpers).

```ts
import {
  createDestination,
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

// Open the south entrance, then plan through it:
const { core, session } = createDestination()
core.interact('E01', 'open')
core.update(2)
const outside = session.travel('A1', savedGate)
const inside = session.interior(threshold, ground)
const lobby = session.interior({ kind: 'side', transitionKey: 'E01', side: 'inner' }, 'L01', true)

// Each route is `null` while the door is closed.
console.log([outside, inside, lobby].includes(null)) // false
```

### Resolution rules

- `resolveNavigationEndpoint(context, input)` accepts an exact legacy input, Entity UUID or Reference Code with an explicit default, a `NavigationReference`, a v1 `NavigationReferenceDocument`, or a typed `NavigationEndpoint`.
- The resolved endpoint identifies a **Point**, a **Transition Side**, or a **Level** rule. Unknown inputs or references from the opposite context return `undefined`. Route methods return `null` for unavailable journeys.
- **Context matters:** the same key can resolve differently in the two graphs. For example, `'L00'` resolves to `B01` in `exteriorContext`, while in `interiorContext` it selects every reachable arrival Region on Ground Level.
- **Roles and sides:** `A2` has role `'transfer'`; `spur`, `receiving`, `home-lane`, `cart-lane`, and `west-exit` are `'waypoint'`. Door sides are `'outer'` and `'inner'`; vertical sides are `'lower'` and `'upper'`.
- **Persistence:** persist a `NavigationReference` (or its v1 document) rather than raw coordinates or temporary mesh polygon/Region indices, which expire whenever the mesh is rebuilt.
- **Authorization:** published interior access groups describe planned policy; the host remains responsible for authorizing interior travel and individual grants.

### Offline schema validation

Import `navigationSchemas` (17 schemas) and `spatialIdentitySchema` from `@aesircodeworks/eco-campus/navigation/schemas`. Register all 18 schemas by their `$id` in a JSON Schema Draft 2020-12 validator (such as Ajv 8), then resolve validated references against the live register.

## Walkable mesh and occupancy

Import `NavigationMesh`, `Polygon`, `Transition`, and `BuildOptions` from `@aesircodeworks/eco-campus/navigation`.

Build the mesh once after configuring the model, and rebuild after changing geometry or `furniture`/`trees` visibility.

```ts
import { createCampus } from '@aesircodeworks/eco-campus'

const campus = createCampus()
const mesh = campus.navigation.build({ body: { radius: 0.217, height: 1.8 } })
const feet = campus.spawns.get('south-entrance')!.position
const origin = mesh.at(feet)
const transitions = mesh.available({ stepFree: true, allowClosedDoors: true })
const counts = campus.navigation.occupancy([feet])
```

### Build options and grid resolution

| Option        | Default                                         | Behavior                                                                                                                 |
| ------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `body`        | `pedestrian` (`radius: 0.217`, `height: 1.8`)   | Clearance profile in metres.                                                                                             |
| `includeSite` | `false`                                         | Default covers `B01`, terraces, and both entrance spawns. Set `true` to extend `L00` across the site and Circular Forum. |
| `cellSize`    | `0.25` m (or `0.10` m if `body.radius >= 0.36`) | Explicit values in `0.10`–`0.50` m apply across the whole grid.                                                          |

- Cells overlapping static obstacles, doorways, or stair sectors are excluded even if their corners and centers are clear.
- Use the default resolution (`0.25` m for standard pedestrians) to reach all 70 Tree Building destinations by stairs and lift with doors open. At `0.50` m, narrow approaches and some rooms disconnect from their gallery.
- For wider bodies (`radius >= 0.36` m — tested at `0.38`, `0.39`, and `0.45` m), the builder automatically uses `0.10` m cells around `B01` to preserve Materials and Archive approaches; with `includeSite: true`, it uses `0.50` m cells (`outerCellSize`) outside ±26 m.
- Always check exact movement against live geometry. Step-free filtering excludes stairs and forum steps and does not certify accessibility.

### Polygons, transitions, destinations, and occupancy

- **Polygons:** Each polygon is an axis-aligned EC-LOCAL rectangle (`min`, `max`). Neighbors share an edge and a connected `region`. IDs are local to one build.
- **`at` vs `nearest`:** `mesh.at(pos)` returns the containing polygon. `mesh.nearest(pos, range?)` snaps to nearby surfaces and may cross a barrier — verify connectivity in the host.
- **Transitions (`links` / `available`):** Links are bidirectional with `entry`/`exit` anchors and polygon indices. Registered `door`, `stairs`, and `elevator` links include a `transition` record; with `includeSite: true`, Circular Forum grade steps emit `kind: 'step'` links with `transition` omitted (`undefined`). `mesh.available({ stepFree, allowClosedDoors })` filters by current door gap clearance (`allowClosedDoors: true` assumes the host can open them). Lift links represent potential travel, not immediate boarding; operate the lift using lobby floor IDs. Roof access (`RF`) requires stairs.
- **Destinations:** Each of the 70 `mesh.destinations` entries has a `target` inside its registered Space, a `reference`, and an optional `access` anchor that is clear for the chosen `body` within the same Space. `access` holds `{ polygon, position }`. Before routing, check that it exists and that its Region is reachable, as shown below.
- **Occupancy:** `campus.navigation.occupancy(positions)` recomputes per-zone counts from the caller's live positions on each call.

### Check which destinations a person can reach

Links store polygon indices in `from` and `to`. Read each Region from `mesh.polygons`, then spread out from the starting Region until nothing new is reached.

```ts
import { createCampus } from '@aesircodeworks/eco-campus'

const campus = createCampus()
const mesh = campus.navigation.build({ body: { radius: 0.45, height: 1.8 } })
const region = (polygon: number) => mesh.polygons[polygon].region
const start = mesh.at(campus.spawns.get('south-entrance')!.position)!.region
const links = mesh.available({ stepFree: true, allowClosedDoors: true })

const reached = new Set([start])
for (let grew = true; grew;) {
  grew = false
  for (const { from, to } of links) {
    if (reached.has(region(from)) === reached.has(region(to))) continue
    reached.add(region(from)).add(region(to))
    grew = true
  }
}

const reachable = mesh.destinations.filter(
  ({ access }) => access && reached.has(region(access.polygon)),
)
console.log(reachable.length) // 58
```

The other 12 of the 70 destinations are on `RF`, which has no lift stop. With the default pedestrian and `stepFree: false`, all 70 are reachable. These counts cover modeled geometry with doors that can open. They do not cover access permissions or certify accessibility.

> [!IMPORTANT]
> **Door-state distinction:** `mesh.available()` tests _physical clearance_ and can return a partly open door as traversable. By contrast, [`session.travel()` and `session.interior()`](destination.md#routing-and-door-state) require a door to be fully `Open` in both directions.

See the runnable [navigation example](../../examples/navigation/index.mjs) for the full south-entrance → lift → `L03` → roof-stair sequence.
