# Current implementation limits

Reviewed against `f80d8bb`. These distinctions affect what an integration can rely on today. See [design work](../open-tasks.md) for unresolved physical questions.

| Observation | Consequence and next check |
| --- | --- |
| The [manifest](../../packages/eco-campus/package.json) still describes P03.11 and reports `0.7.0`. Later work added contracts, model assemblies and studies. | Record the commit and tested archive digest. Compare exported files with the local [consumer check](../../scripts/verification/consumer.mjs) before release. |
| The [six-rank register](../spatial.md) covers 388 Entities. The [navigation register](../../packages/eco-campus/assets/navigation/README.md) supplies 205 Default Resolutions for 204 Entities in two contexts. | A valid address is insufficient to promise movement. The 70 interior activities cover the Tree Building. Other Facilities have uneven inspection and route coverage. |
| [Interior routing](../../packages/eco-campus/src/destination/session.ts) takes a step-free flag and no Actor Role. The registry defines role and grant policies. | Check authorization separately. An interior transition list alone cannot authorize access to Private or Service activities. A Public point can still have restricted links, as at E08. |
| A [physical door gap](../../packages/eco-campus/src/navigation/mesh.ts) may clear the body before the session permits a route. | Read the completed door state. Do not assume a request, snapshot target or positive mesh clearance means the door is open. |
| Safety, structural refinement and occupied layouts are selected comparisons. | State the constructor and options. The default core retains six original constraints. Neither the proposed west descent nor the alternate Dome exit establishes a general-purpose walking link. |
| [The equipment flags](../../packages/eco-campus/src/destination/session.ts) and [resource scenarios](../../packages/eco-campus/src/destination/balance.ts) operate independently. | A snapshot cannot reproduce an annual report without its input assumptions. The reference still lacks dedicated B07 demand and shows 80.3 MWh annual shortfall. |
| [Asset and assembly detail](../../packages/eco-campus/src/destination/site.ts) changes with focus. | The [P11.6 study](../../scripts/verification/destination.mjs) counts 3,280,499 triangles in detail and 884,756 after `focus([0, -94, 1], 50, false)`. These scene counts exclude device-specific performance. Profile transitions, disposal and memory separately. |
| The [frozen drawings](../master-plan/README.md) and CSVs preserve early names and assumptions. | Use the current register for Names. The P01 check log describes issues at drawing issuance. Use the roadmap for current status. |

## How mesh resolution changes reachability

Build the [Tree Building mesh](../../packages/eco-campus/src/navigation/mesh.ts) with the default pedestrian profile. For each entrance spawn (`south-entrance`, `north-entrance`), start at the Region returned by `mesh.at(spawn.position)`. Traverse both directions of every link in `mesh.available({ allowClosedDoors: true })`, including stairs. Count destinations without an `access` anchor separately from those whose anchor lies in an unreachable Region. Both entrances gave the same results.

| Cell size | `safetyStudy` | No anchor | Disconnected | Reachable |
| --- | --- | ---: | ---: | ---: |
| 0.25 m | Either | 0 | 0 | 70 |
| 0.50 m | Off | 2 | 11 | 57 |
| 0.50 m | On | 0 | 11 | 59 |

At 0.50 m the base layout loses anchors in `ECO-SPC-000050` and `ECO-SPC-000065`. Both layouts disconnect Spaces with Reference Code suffixes 000004, 000038 and 000054–000062. The coarse mesh discards cells that overlap obstacles. Recheck a missing route at 0.25 m before diagnosing a physical obstruction. This comparison assumes doors can be opened and does not test access permissions.

## Evidence still needed

The [D15 survey](../../packages/eco-campus/assets/view/README.md) demonstrates associations and sampled geometry for all six Ranks. It cannot verify every cut, absence of overlap or complete walkability. The hosted B07 tests cover a particular body and layouts. P12.5, combined P12 acceptance and the later Facility coverage audit remain open.
