# Destination assembly and Immersive Dome API

Import the integrated 30 ha Site assembly, stateful session, campus resource balance, and Immersive Dome (`B07`) studies from `@aesircodeworks/eco-campus/destination`.

For architectural context and P11/P12 study boundaries, see [docs/P11.md](../P11.md) and [docs/architecture/immersive-dome.md](../architecture/immersive-dome.md).

## Quick walkthrough

`createDestination()` combines the core Tree Building (`core`), the 40 surrounding Facility models (`layer`), and the stateful exterior/interior coordinator (`session`) under a single unrotated `THREE.Group` (`root`) whose `core.root` and `layer.root` children are already rotated into Three.js Y-up space. Attach any custom overlays to `campus.root` in Three.js Y-up coordinates (convert EC-LOCAL once via `world()`).

```ts
import { Scene } from 'three'
import {
  createDestination,
  alignDoor,
  requireFacility,
} from '@aesircodeworks/eco-campus/destination'

const scene = new Scene()
const campus = createDestination()
scene.add(campus.root) // already transformed to Three.js Y-up

const { core, session } = campus
const off = session.on(({ action, id }) => console.log(action, id))

const pose = alignDoor('passenger', [0, 0, 0], 0)
console.log(pose.origin, pose.heading)

session.transfer('arrive', 'party', 'passenger', 'origin-site', 12)
core.interact('E01', 'open')
core.update(2)

const walk = session.travel('A1', 'E01', { role: 'hosted', stepFree: true })
const links = session.interior('E01', 'L03', true)
if (walk && links) {
  session.reserve('party', requireFacility('ECO-FAC-000002').identifier, 'hosted', 12)
}

const saved = session.snapshot()
session.weather(true)
session.restore(saved)

campus.focus([0, -94, 1], 50, false)
session.release('party')
session.transfer('depart', 'party', 'passenger', 'origin-site', 12)
off()
campus.dispose()
```

### Lower-level assembly helpers

- **`createDestination()`** is the preferred entry point for the integrated Site.
- **`destinationSession(core)`** attaches a standalone session to a caller-owned `core`; dispose the session and `core` separately.
- **`destinationSite()`** creates the Three.js sibling layer for a `core` built with `{ safetyStudy: true, omit: ['groves', 'people', 'pavilions', 'dome'] }` and paired with `syncDestination(core)` (which hides the original `B06`).
- **`placeModel(facilityKey, options?)`** builds a single EC-LOCAL Facility group (except `B01`, which uses `createCampus`).

## Routing and door state

- **Read-only registers:** `facilities` (occupancy briefs), `stops` (named locations), and `surfaces` (EC-LOCAL polygon strips) are frozen. Copy stop coordinates with `[...stop.at]` before transforming, or edit the fresh points returned by `route()`.
- **Static vs live routing:** `route()` queries static path connectivity for a `role` (default `'visitor'`), avoids anything listed in `blocked`, and ignores live gates and rain. `session.travel(from, to, options?)` also checks live exterior gates and rain closures. Missing or forbidden connections return `null`.
- **Corridor widths:** A zero-segment route has length `0` and `width: null`. Strips represent nominal clear corridors; allow `0.12` m on either side of the stated probe, and handle furniture sweeps and agent avoidance separately.
- **Interior transitions:** `session.interior(from, to, stepFree?)` returns `B01` transition IDs between an open entrance and a Level, or between Levels, using all eligible stair and lift landings. Pass `true` for step-free links (`L03` is the highest lift stop). Use `core.navigation.build()` for detailed polygons and `core.physics` for collision checks.
- **Strict open-door rule:** Both `session.travel()` and `session.interior()` require a door to be fully `Open` to use it as an endpoint or cross it, in both directions (including after `restore()`). This is stricter than `mesh.available()`, which checks physical gap clearance.
- **Host responsibilities:** The host operates the lift, validates user authorization, runs time, and moves actors.

## Roles, controls, reservations, and rain closures

| Concept                                           | Rules                                                                                                                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Roles**                                         | `'visitor'`, `'hosted'`, `'resident'`, `'service'` (host assertions).                                                                                                                                                     |
| **Devices**                                       | `'D01.vents'`, `'F1.irrigation'`, `'F2.irrigation'`, `'E2.backup'`, `'W1.treatment'`.                                                                                                                                     |
| **`session.control(device, on, role)`**           | Requires `'service'` role. Flags record equipment intent; they do not recompute stored resource reports.                                                                                                                  |
| **`session.reserve(actor, place, role, count?)`** | Holds one Facility per actor or party. Call `session.release(actor)` before moving or departing.                                                                                                                          |
| **Rain closures (`session.weather(true)`)**       | Closes `D01.vents` and blocks travel and reservations for `B05` and `B06` (including their entrances, `B05` interior, and the forum bowl). `P02` remains open for through travel.                                         |
| **Rain event order**                              | All state changes apply first, then events fire in order: `control` (if vents closed) → one `release` per cancelled booking → `weather`.                                                                                  |
| **Dry weather (`session.weather(false)`)**        | Restores route access, but does **not** reopen vents or reinstate cancelled bookings. The host handles relocation.                                                                                                        |
| **Events**                                        | `session.on(handler)` receives `{ action, id }`. Listeners may read routes and snapshots, but defer further mutations until after the callback returns. Listen to `core.events` separately for door and lift transitions. |

## Snapshots (`EC-P11/2`)

- `session.snapshot()` emits format `EC-P11/2`, storing Facility UUIDs in `reservations[].place`.
- `session.restore(snapshot)` also accepts legacy `EC-P11/1` snapshots, translating legacy Facility keys on a private copy before validation. The next `snapshot()` writes `EC-P11/2`.
- Wet snapshots containing reservations in closed spaces (`B05`/`B06`) or with `D01.vents` open are rejected before mutating state.
- Transfer destinations, device keys, and the embedded `core` snapshot keep their original formats. Keep compatible `createCampus` options when restoring.
- Weather, control flags, admissions, and transfers round-trip as data; host time, vehicles, people, files, and camera state remain external.

## Aircraft handoff and transfers

- `alignDoor(kind, offset, heading)` accepts `'passenger'` or `'cargo'`, the aircraft-local XYZ door offset in metres, and its outward bearing clockwise from north in degrees. It returns `{ origin, heading }` for stationary registration (anchors are provisional).
- `session.transfer('arrive' | 'depart', actor, kind, siteId, count?)` logs round trips. A departure must match the arrival's `actor`, `kind`, `count`, and `siteId`. A new arrival can start a different trip. It does not move aircraft or call external services.

## Level of detail (`focus`)

`campus.focus(point, radius, roof)` adjusts Facility detail around an EC-LOCAL point:

- Uses a simplified canopy at `radius <= 60` m.
- `B01` stays detailed when `radius > 60` m or `point` is within `Math.max(radius, 22)` m of `B01`'s center.
- Use `radius >= 70` m (the default) for close visual review.

## Site planning and campus balance utilities

`@aesircodeworks/eco-campus/destination` also exports site-level planning and resource balance helpers: `balance`, `balanceCSV`, `domeRunoff`, `laneCheck`, `corridors`, and `assumptionsP10`.

## Immersive Dome (`B07`) studies

Also exported from `@aesircodeworks/eco-campus/destination`:

- `createPresentationDome` — standalone architectural shell and interior (already positioned in EC-LOCAL).
- Occupied layouts and fit-out: `domeLayout`, `domeProbe`, `changeover`, `parking`, `createDomeFitOut`.
- Chair transport and storage: `seatTransfers`, `transferDistance`, `storageArea`, `transferFrame`, `createDomeTransport`.
- Presentation rig, sightlines, and permanent perimeter garden: rig, presentation, planting, and planting-clearance exports (`matureFactors`, `maintainedFactors`, etc.).

These study exports are separate from the core collision map; the alternate garden exit is specific to the occupied-access study. See [docs/architecture/immersive-dome.md](../architecture/immersive-dome.md) for dimensions and assumptions.
