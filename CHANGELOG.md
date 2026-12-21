# Eco Campus model history

The Git revisions below identify the implementation. P numbers describe architectural phases, MP numbers identify planning references and npm numbers describe package versions. A model freeze does not imply publication.

## Since P11

| Revision | Change and reason |
| --- | --- |
| `f80d8bb` | [P12.1–P12.4](docs/architecture/immersive-dome.md) add occupied access, an alternate exit, chair transport, presentation equipment and planted-bed clearance and water studies. P12 remains in progress. |
| `e3d764e` | [Representation and View v1](packages/eco-campus/assets/view/v1.md) fixes the distinction between a valid subject, geometry evidence and rendering support. D15 verifies all 388 associations and the 10⁻⁶ m plane tolerance. |
| `22824f6` | [Navigation v1](packages/eco-campus/assets/navigation/v1.md) migrates both graphs, retains exact legacy keys and makes defaults explicit by context. A partial door opening no longer suffices for a session route. |
| `8ed90d2` through `01fba13` | Replaced the provisional B07 program with the Auditorium and permanent garden. Matched architectural boundaries, furniture and walking targets to registered identities. |
| `90ac23a` through `bbef5f4` | [Spatial register](docs/spatial.md) replaces ambiguous drawing keys as persistent identity. UUIDv7 keys survive renaming and placement changes. Reservations move to version 2 with a legacy reader. |

## Architectural baselines

| Phase | Evidence |
| --- | --- |
| P01 and P02 | [Master plan](docs/master-plan/README.md) fixes coordinates and allocations. The original white model established the stepped plates, central tree, enclosing dome and paths. |
| P03–P03.11 | Tree Building interiors, service shafts, frame, vertical travel, envelope, tree, landscape, lighting, water, energy and coupled climate. The initial repository import `aeb145a` preserves the [P03.11 registers](docs/milestones/P03.11/README.md). |
| MP-X01 and MP-X02 | [Expansion](docs/milestones/MP-X01/README.md) and [terrain](docs/milestones/MP-X02/README.md) extend the Site around the fixed core. |
| P03.12–14 | [Safety](docs/milestones/P03.12/README.md), [electrical](docs/milestones/P03.13/README.md) and [stormwater](docs/milestones/P03.14/README.md) comparisons add explicit failure cases. |
| P03.15–P11.7 | [P11 tag](docs/milestones/P11/README.md) groups the later design studies, Site assembly and stateful package boundary. |

## Package development

| Version | Source | Package change |
| --- | --- | --- |
| 0.1.0 | `291a533` | First public package preparation with MIT terms and typed ESM imports |
| 0.2.0 | `ab75efb` | World metadata, spawns and spatial queries |
| 0.3.0 | `ab87e1f` | Collision shapes and body clearance |
| 0.4.0 | `8e37dff` | Commands, interaction discovery and events |
| 0.5.0 | `cd7ecec` | Versioned snapshots and reproducible environment state |
| 0.6.0 | `6195447` | Selective loading, culling, instancing and cost measurements |
| 0.7.0 | `5ce111f` | Navigation mesh, transition links and occupancy queries |

The current [manifest](packages/eco-campus/package.json) still uses 0.7.0. Follow the [candidate checks](docs/npm-release.md) to identify the build under review.
