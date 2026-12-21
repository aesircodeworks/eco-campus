# Model assembly and state

The model has several entry points because the original building, early site studies and coordinated Site use different assumptions. Choose one assembly for a scene. Adding all of them at once duplicates terrain, roofs and pavilions.

| Constructor | Result | Design boundary |
| --- | --- | --- |
| [`createCampus`](../../packages/eco-campus/src/campus.ts) | Central campus group, Tree Building Levels, doors, lift, layout, metadata, navigation, collision, controls and state | Original core. Pass `{ safetyStudy: true }` as the second argument for the revised access layout. |
| [`createExpansion`](../../packages/eco-campus/src/expansion/) | MP-X01 massing, walks and journeys surrounding the core | Independent sibling assembly. The 33 added footprints do not expand the original interior collision map. |
| [Terrain study](../../packages/eco-campus/src/terrain/) | Relief, forest, seasonal water and connected decks | Deck movement and grades have their own checks. |
| [`createDestination`](../../packages/eco-campus/src/destination/site.ts) | One root containing `core` and `layer`, plus `session` | Integrated Site. Omits the core groves, figures, pavilions and dome, hides the original Forum and substitutes detailed Facility models. Uses the revised access layout. |
| [`createPresentationDome`](../../packages/eco-campus/src/architecture/buildings/B07/index.ts) | Standalone B07 group, seating and enclosure | EC-LOCAL transform already positions B07. Attach the optional studies in the correct local frame. |

## Trace a hosted arrival

1. [Identity](../spatial.md) resolves the Arrival Pavilion and Tree Building. The [register](../../packages/eco-campus/src/navigation/register.ts) resolves navigation inputs in the selected graph. An architectural Identifier has no inherent approach direction.
2. Command `core.interact('E01', 'open')` and drive `core.update(seconds)` until the door state is `Open`. For animation use elapsed seconds from a single clock. The physical gap can clear a probe before the route is available.
3. [Exterior travel](../../packages/eco-campus/src/destination/network.ts) checks the path graph. [Session](../../packages/eco-campus/src/destination/session.ts) applies current weather and doors. `travel('A1', 'E01', { role: 'hosted', stepFree: true })` covers the exterior leg. Use `interior('E01', 'L03', true)` for the interior transitions. A null result means no matching route. The two methods return different data.
4. Use [the navigation mesh](../../packages/eco-campus/src/navigation/mesh.ts) for walkable Regions and [collision geometry](../../packages/eco-campus/src/spatial/collision/) for body checks. A path result does not open a door, board the car, reserve a seat or move an occupant. The roof has no elevator stop.
5. Remove subscriptions and call `dispose()` on the assembly. The model retains its own [rendering resources](../../packages/eco-campus/src/three/resources.ts). The caller owns its additional objects and clock.

## Three distinct state boundaries

- **Core.** [Persistence](../../packages/eco-campus/src/state/index.ts) captures requested doors, lift travel and study inputs. `getState()` and `restoreState()` operate on the same model revision and compatible options. `update` advances doors and lift, not the environmental study clock.
- **Site.** `session.snapshot()` writes `EC-P11/2` including the core snapshot, device flags, weather, reservations and transfers. Restore accepts `EC-P11/1` by translating legacy Facility keys. Wet restoration rejects active B05 and B06 reservations. Rain releases these bookings, prevents travel there and closes crown vents. The P02 bypass stays available. A departure must match its arrival, including destination. Listeners may read routes and snapshots. Queue mutations until after notification.
- **Study.** Equipment commands record intent. The [resource balance](../../packages/eco-campus/src/destination/balance.ts) takes explicit scenario inputs. Toggling a control cannot recalculate a stored annual report. Likewise an [occupied Dome study](../architecture/immersive-dome.md) does not turn its evacuation walk into a general-purpose graph connection.

For a runnable sequence see [Destination assembly](../../packages/eco-campus/README.md#destination-assembly). For the 60 m detail threshold and costs see [rendering budgets](../../packages/eco-campus/README.md#rendering-budgets).
