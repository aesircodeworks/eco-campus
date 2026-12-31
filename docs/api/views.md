# Representation and View v1 API

A **View** references one Spatial Entity UUID and embeds resolved Representation parameters. The package exports five frozen Draft 2020-12 JSON Schemas (bundled offline with their spatial identity and Navigation v1 dependencies) and a four-stage validator.

For the complete v1 dictionary, frozen decisions, and D15 sampling protocol, see [packages/eco-campus/assets/view/v1.md](../../packages/eco-campus/assets/view/v1.md) and [packages/eco-campus/assets/view/README.md](../../packages/eco-campus/assets/view/README.md).

## Setup with Ajv 8 (Draft 2020-12)

Register `viewSchemaSet` (all 23 offline schemas) once in a Draft 2020-12 validator supplied by the host, then pass the compiled validators to `createViewValidator`.

```ts
import { Ajv2020 } from 'ajv/dist/2020.js'
import { createViewValidator } from '@aesircodeworks/eco-campus/view'
import {
  viewSchemaSet,
  viewSchema,
  representationSchema,
  viewPresetSchema,
  defaultViewSchema,
} from '@aesircodeworks/eco-campus/view/schemas'

const ajv = new Ajv2020({ strict: true, ownProperties: true })
for (const schema of viewSchemaSet) ajv.addSchema(schema)

const views = createViewValidator({
  view: ajv.getSchema(viewSchema.$id)!,
  representation: ajv.getSchema(representationSchema.$id)!,
  preset: ajv.getSchema(viewPresetSchema.$id)!,
  defaultView: ajv.getSchema(defaultViewSchema.$id)!,
})

const result = views.validate({
  entityIdentifier: '01a2877b-dd17-7034-a750-b72e96f5a049',
  representation: { kind: 'plan', form: 'cut', cutElevationM: 11.2, upAzimuthDeg: 0 },
  framing: { mode: 'fit' },
  visualStyle: 'whiteModel',
})
console.log(result.stage, result.status) // 'geometry', 'unverified'
```

## Four validation stages

The call above passes schema and register checks, then returns `{ stage: 'geometry', status: 'unverified' }` because no host evidence callbacks were supplied. Pass an `Environment` object (`{ geometry, supports, movement }`) as the second argument of `views.validate(value, env)` to run all four stages:

| Stage         | What it checks                                                                                                                           | Possible non-valid statuses                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1. `schema`   | Draft 2020-12 shape match via host validator                                                                                             | `invalid`                                                 |
| 2. `register` | Known Entity UUID, valid Exploded target, valid Walkthrough Endpoint, valid visibility Scope and Treatments                              | `invalid`                                                 |
| 3. `geometry` | Physical evidence from `env.geometry(view)` (nonempty geometry, plane crossing, footprint, silhouette, separable levels, openings/shell) | `invalid` (proved false), `unverified` (evidence omitted) |
| 4. `runtime`  | Renderer capability via `env.supports(view)` and, for Walkthroughs, navigation availability via `env.movement(rep)`                      | `unsupported`, `unavailable`, `unverified`                |

Only `status: 'valid'` passes all four stages. Never issue access permissions from a View.

## Authoring, presets, and defaults

| Helper                                              | Purpose                                                                                                                                                                                                    |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defaultStart(entityIdentifier, navigationContext)` | Authoring-time lookup for a Walkthrough's default start Endpoint when none was supplied. Returns `undefined` when no exact rule exists — never substitute an ancestor or retry a failed explicit Endpoint. |
| `views.applyPreset(view, preset, env?)`             | Merges Preset parameters onto a View of the same `kind` and validates the result.                                                                                                                          |
| `views.validateDefaults(values, env?)`              | Validates an array of Default Views and enforces uniqueness by `(application, normalized entityIdentifier)`.                                                                                               |
| `views.validatePreset(preset)`                      | Validates a `ViewPreset` against schema and named preset constraints.                                                                                                                                      |
| `views.validateRepresentation(rep)`                 | Validates a standalone `Representation` (rejecting coincident perspective `viewpoint` and `focus`).                                                                                                        |

## Coordinate and camera conventions

- **Positions:** EC-LOCAL metres. Supply **absolute Z** for `cutElevationM` in a Cut Plan (for example, Level 2 at `10.0` m cut `1.2` m above floor requires `11.2`).
- **Bearings:** Measure azimuths clockwise from north **toward the observer** for inclined views and Elevation Drawings. Section normals also point toward the observer.
- **`cuttingPlane(representation)`** returns `{ normal, offset }` for Cut Plans and Sections. The retained side satisfies `normal · point <= offset`.
- **`explodedLevels(facilityIdentifier, separationM)`** orders Levels by physical `elevationM` and computes display-only `displayOffsetM` values (the underlying Level register stays in Reference Code order).
- **`isometricInclinationDeg`** exports the exact isometric elevation angle (`arcsin(1/√3)` in degrees); rounded labels are for display only.
- **`cameraProjection(kind)`** returns `'perspective'` for `perspective` and `walkthrough`, and `'orthographic'` for all other kinds.
- **D15 plane tolerance:** the validator passes `viewDistanceToleranceM` (`1e-6` m) to `env.geometry(view).crosses(plane, toleranceM)`. Check that a single edge-connected component extends strictly beyond this tolerance on both sides of the plane. Area checks use their own units without a distance epsilon.

## Workspace review commands

From a repository checkout:

```sh
npm run test:view-review
npm run --silent inspect:view-review -- --all
```
