# Package boundary

The dependency direction is **architectural viewer → @aesircodeworks/eco-campus → Three.js**. The workspace lockfile links the two projects. Three.js is a peer so the host and package use the same classes.

## Model ownership

The library builds a new group, floor collection, collision map, door controllers and lift for each call to `createCampus`. It has no animation loop, camera, app stylesheet or UI entry point. The physical nameplates and lift display use a 2D canvas when available. The scene can also be built without a DOM.

| Package source | Role |
| --- | --- |
| `core` and `assets/geometry` | Shared EC-LOCAL model, allocations, plate levels and site helpers |
| `architecture/buildings/B01–B07` | Central tree building, shared pavilion geometry, work deck, forum and secondary dome |
| `architecture/dome`, `structure`, `envelope`, `interiors` | Ellipsoid, frame study, façade, furniture and support rooms |
| `landscape`, `materials/white`, `three` | Tree, terrain, gardens, palette, mesh batches and rendering resources |
| `spatial`, `interactions` | Walkable surfaces, collisions, room zones, doors and lift |
| `systems` | Original service routes, irrigation, daylight, energy and climate studies |

The site data uses metres and keeps the central tree at (0, 0, 0). Only the root changes orientation to Three.js Y-up. The dome axis is 10 m south of the tree. The lift ends at L03 and the roof garden is reached via the east stair. The isolated floor view can show the lower model through the atrium and stair openings without showing other rooms.

## Viewer ownership

The app constructs the renderer and canvas, installs controls, selects cameras, advances playback, and renders study overlays. Its layer folders correspond to Structure, Envelope, Landscape, Lighting, Water, Energy and Climate. The services panel uses the package's plumbing and ventilation filters. Navigation and stair or elevator tours are viewer concerns. React Router connects all destinations to one React root. The viewer owns the shared shadcn/ui controls, Tailwind styles, Lucide icons and fonts.

## Development rule

Keep the dependency one-way. Add reusable geometry or behavior under the package, expose the intended API through a documented export and use that name from the viewer. Add presentation and controls under the app. The independent consumer check installs the real tarball to catch missing assets, declaration errors and accidental dependencies on the workspace.

[Structural study](structure.md) · [Services study](services.md) · [Package usage](../../packages/eco-campus/README.md)
