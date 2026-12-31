# Architectural viewer

The [private React application](../../apps/architectural-viewer/package.json) consumes the compiled model through its public imports. Run `npm ci` and `npm run dev` from the repository root. Open the Vite URL in a WebGL 2 browser. Run `npm run watch:package` when editing package source.

## Where to go from Home

| Task                                                  | Entry                                           | What opens                                                                                  |
| ----------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Inspect a spatial Entity                              | **Explore all Pages** → browse or search        | Site Page at `/e/ECO-SIT-000001` and 387 descendants                                        |
| See the Immersive Dome architecture                   | **Explore all Pages** → search `ECO-FAC-000007` | [Facility Page](pages.md) with Axonometric, two Surface Plans and three Perspective Presets |
| Inspect seating, routes, planting or presentation     | **Menu → Immersive Dome** or `/dome`            | [Dedicated Dome study](dome.md) with **Access**, **Garden** and **Presentation** controls   |
| Review the Tree Building                              | **Tree building** or `/interior`                | Floor controls, room selection and connected building scenes                                |
| Compare the frame, annual conditions or campus supply | **Menu → Coordination** or **Campus review**    | [Study controls and exports](studies.md)                                                    |

**Integration gap.** [Home](../../apps/architectural-viewer/src/home.tsx) has no dedicated Dome card. The [menu](../../apps/architectural-viewer/src/components/ViewerHeader.tsx) links to the study. The Facility Page has no link to its study controls. Going through the spatial hierarchy therefore leaves those controls undiscoverable. Return to Home using the brand mark via the Site Page, then use the menu. The shell switch on Home changes the Main Dome preview.

## Routes

The menu has 20 entries. Each path works from the address bar and in shared links.

| Group                     | Paths                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Places                    | `/` (Home), `/campus`, `/interior`, `/dome`, `/expansion`, `/terrain`                                       |
| Building and site studies | `/climate`, `/energy`, `/water`, `/lighting`, `/landscape`, `/envelope`, `/tree`, `/structure`, `/services` |
| Engineering studies       | `/safety`, `/stormwater`, `/electrical`                                                                     |
| Reviews                   | `/coordination`, `/campus-review`                                                                           |

The Tree Building also supports `/walk`, `/plan`, `/exploded`, `/stairs` and `/elevator`. Review tabs have direct paths at `/occupancy`, `/annual`, `/building-review` and `/handoff`. Together these are the 29 original paths.

## Application boundaries

The [router](../../apps/architectural-viewer/src/router.ts) loads `/e/*` separately from `/:view?`. Each Page is data rendered by one application. A Page Address describes the requested View. It carries no playback position, selected study, changeover step or Garden selection.

[The main entry](../../apps/architectural-viewer/src/main.tsx) creates one React root. React Router selects a scene by path and loads the corresponding module on demand. Browser Back and Forward restore the corresponding view and floor. Study camera gestures and timeline changes stay local. Page orbit angles follow the address rules.

- React owns the header, sheets, controls, study panels, and SVG overlays. `src/components/ui` contains the shared shadcn/ui primitives. Tailwind scans all TSX files. The stylesheets in `src/styles` and the study folders handle the canvas, projected labels and study-specific layouts.
- `src/components/Controls.tsx` connects React to the active scene. Each scene gets a fresh store. A control subscribes only to its own state, so updating a timeline leaves the rest of the sidebar alone. `src/components/Study.tsx` shares the study header, board, camera tools and marker actions.
- Three.js renders the model and handles cameras, picking, geometry and lighting. Building views share one scene to preserve the camera and floor. Leaving the building or switching to a different study scene releases the previous scene, listeners and animation loop.

## Application guides

- [Page controls, evidence and reproduction](pages.md) · [Frozen contract](v1.md) · [Original path mapping](path-mapping.md)
- [Inspection and direct-link controls](studies.md) · [Immersive Dome studies](dome.md) · [Build, regression and deployment](operations.md)

![Climate study](viewer-preview.png)
