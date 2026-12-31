# Original paths and mode mapping

Historical appendix to [Representation and View v1](../../packages/eco-campus/assets/view/v1.md). This inventory describes the implementation at the time of the freeze. For the current Page choices see [Choosing a Representation](pages.md#choosing-a-representation).

**Source conversion.** The viewer maps (x, y, z) to Three.js (x, z, −y). For its spherical camera offset, Observer Azimuth = (180° − theta) modulo 360° and Observer Inclination = 90° − phi after converting radians to degrees.

Sources · [Coordinate conversion](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/packages/eco-campus/src/three/coordinates.ts#L1-L5) · [Camera positioning](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/navigation/navigation.ts#L300-L312) · [Exploded defaults](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/navigation/navigation.ts#L355-L370) · [Isometric shortcut](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/navigation/navigation.ts#L435-L442)

RV-23 · Interpret legacy viewer labels only in viewer migration mappings.

## 11.1 · Existing support by Rank

This inventory records source behavior at [22824f6](https://github.com/aesircodeworks/eco-campus/commit/22824f689d295c9b184acef3b7a9a6a5e225ae42). Yes means at least one direct implementation at that Rank. P means specialized or partial support. A dash means no dedicated implementation was identified. Coverage of an entire Rank cannot be inferred from one implementation.

| Existing mode or capability | Site | Zone | Facility | Level | Space | Subspace |
| --------------------------- | ---- | ---- | -------- | ----- | ----- | -------- |
| Orbit or 3D                 | Yes  | Yes  | Yes      | Yes   | P     | —        |
| Isometric Preset            | —    | —    | —        | Yes   | —     | —        |
| Plan                        | Yes  | Yes  | Yes      | Yes   | P     | —        |
| Fixed Perspective           | —    | —    | Yes      | —     | —     | —        |
| Walkthrough                 | Yes  | P    | P        | Yes   | Yes   | —        |
| Exploded                    | —    | —    | Yes      | —     | —     | —        |
| Elevation Drawing           | —    | —    | —        | —     | —     | —        |
| Section                     | —    | —    | —        | —     | —     | —        |

The Tree Building has Level selection and Space inspection. Subspaces occur in the register and review listings. A general camera command to independently frame a Subspace by Identifier was absent from the reviewed source. Specialized stair, structure and drainage cuts do not establish general Section support. Existing overhead modes do not independently demonstrate a measured Cut Plan.

## 11.2 · Shared modes and viewer-specific behavior

| Shared Mode | Existing behavior                    | Classification                                  |
| ----------- | ------------------------------------ | ----------------------------------------------- |
| `orbit`     | Rotate around an isolated Level      | Axonometric with `isolateLevel`                 |
| `plan`      | Top-down architectural visualization | Plan                                            |
| `walk`      | Move in first person                 | Walkthrough                                     |
| `exploded`  | Separate Levels vertically           | Exploded                                        |
| `campus`    | Central Campus overview              | Zone View Subject in Axonometric                |
| `assembly`  | Complete structural frame            | Assembled Axonometric with structural filtering |
| `envelope`  | Inspect enclosure                    | Axonometric with Visibility settings            |
| `tree`      | Inspect tree and atrium              | Axonometric with Focus and Visibility settings  |
| `landscape` | Inspect terraces or gardens          | Axonometric or Plan with Visibility settings    |
| `water`     | Water inspection                     | Existing Study with camera Presets              |
| `energy`    | Energy inspection                    | Existing Study with camera Presets              |
| `climate`   | Climate simulation                   | Existing Study with camera Presets              |

**Dome.** The 3D command uses Axonometric. Plan aligns E07 at the bottom. Inside uses Perspective with Entry, Seat and Path station Presets. Cut applies `openShell` and Roof restores the shell. Presentation changes Projected Content.

**Expanded Site.** Orbit uses Axonometric. North-up Plan is a Surface Plan. Walk route is guided and Free walk is free. Follow route is camera tracking. Master Plan describes architectural content. Terrain is physical geometry. The current terrain circulation surfaces and journeys need a separate Navigation v1 integration audit.

**Other labels.** Home is an application entry. Campus selects a View Subject. Interior and Exterior are legacy viewer labels for Level inspection and enclosure display. Canonical graph values `interior` and `exterior` retain their meaning in Navigation Context. Floor remains a physical surface even when a legacy control selects a Level. Orbit, pan, zoom and Fit are interactions or Framing operations. Cutaway names the category defined in section 6. Labels are Annotations. White model is a Visual Style. Screenshots are exports.

Sources · [Shared modes and groups](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/packages/eco-campus/src/core/site.ts#L101-L113) · [Mode selector](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/components/ViewSelector.tsx) · [Dome viewer](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/dome/viewer.tsx) · [Site cameras](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/expansion/views.ts) · [Terrain walking](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/expansion/fieldWalk.tsx) · [Stairs and elevator](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/controls/vertical.tsx)

## 11.3 · Complete mapping of the 29 application paths

These are existing application paths. The original route names remain lookup references. The architectural contract introduces no additional Representation Kind for a study, building name, asset, route or control.

| Path               | View Subject or existing purpose          | Representation or behavior               |
| ------------------ | ----------------------------------------- | ---------------------------------------- |
| `/`                | Central Campus preview                    | Axonometric overview                     |
| `/campus`          | Central Campus                            | Axonometric                              |
| `/expansion`       | Site, Zone or Facility                    | Axonometric or Plan                      |
| `/terrain`         | Site, Zone or Facility                    | Axonometric, Plan or Walkthrough         |
| `/interior`        | Selected Tree Building Level              | Axonometric with Level isolation         |
| `/plan`            | Selected Tree Building Level              | Plan                                     |
| `/walk`            | Tree Building and accessible surroundings | Walkthrough                              |
| `/exploded`        | Tree Building                             | Exploded                                 |
| `/stairs`          | East stair inspection and circulation     | Axonometric detail or guided Walkthrough |
| `/elevator`        | West elevator circulation                 | Guided Walkthrough                       |
| `/dome`            | Immersive Dome                            | Axonometric, Plan or Perspective         |
| `/structure`       | Structural inspection                     | Axonometric, Plan or Exploded            |
| `/services`        | Building services                         | Axonometric, Plan or Exploded            |
| `/envelope`        | Enclosure inspection                      | Axonometric or Walkthrough               |
| `/tree`            | Tree and atrium                           | Axonometric or Walkthrough               |
| `/landscape`       | Terraces and gardens                      | Axonometric, Plan or Walkthrough         |
| `/lighting`        | Lighting and daylight                     | Multiple camera Presets                  |
| `/water`           | Water cycle                               | Specialized inspection Presets           |
| `/energy`          | Energy                                    | Specialized inspection Presets           |
| `/climate`         | Climate simulation                        | Specialized inspection Presets           |
| `/safety`          | Safety and evacuation                     | Axonometric, Plan and specialized cuts   |
| `/electrical`      | Electrical infrastructure                 | Axonometric or Plan                      |
| `/stormwater`      | Drainage and overflow                     | Axonometric, Plan and specialized cuts   |
| `/coordination`    | Structural coordination                   | Axonometric or Plan                      |
| `/occupancy`       | Occupancy review                          | Existing review cameras                  |
| `/annual`          | Annual performance                        | Existing review cameras                  |
| `/building-review` | Building review                           | Existing review cameras                  |
| `/campus-review`   | Campus review                             | Existing review cameras                  |
| `/handoff`         | Handoff review                            | Existing review cameras                  |

Sources · [Route register](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/routes.ts) · [Scene loader](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/main.tsx#L33-L77) · [Building scene activation](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/building.tsx#L1406-L1441) · [Review cameras](https://github.com/aesircodeworks/eco-campus/blob/22824f689d295c9b184acef3b7a9a6a5e225ae42/apps/architectural-viewer/src/coordination/viewer.tsx)
