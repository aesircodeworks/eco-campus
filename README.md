<img src="docs/eco-campus-logo.png" alt="" width="72">

# Eco Campus

`@aesircodeworks/eco-campus` builds a Three.js architectural white model of a fictional research campus in Amazonas. The central tree fixes the origin of the 2.88 ha core. The expanded 30 ha Site includes arrival, housing, research, food production and utilities. The package supplies geometry, spatial identities, movement queries, building controls and design studies.

[Model documentation](docs/README.md) · [Package API and examples](packages/eco-campus/README.md) · [Master plan](docs/master-plan/README.md) · [Current limitations](docs/codebase/CONCERNS.md) · [Roadmap](docs/roadmap.md)

## Run the model

Use Node.js 24 and npm at the repository root.

```sh
npm ci
npm run build:package
node examples/navigation/index.mjs
```

Run `npm run example` to inspect the [minimal Three.js scene](examples/basic-scene/main.js). For a local install in another workspace, follow the [archive and release checks](docs/npm-release.md). The manifest version alone cannot identify the current model.

## Choose an entry point

| Need | Import |
| --- | --- |
| Tree Building, original core, doors and elevator | `createCampus` from `@aesircodeworks/eco-campus` |
| All 41 Facilities, exterior routes, reservations and snapshots | `createDestination` from `@aesircodeworks/eco-campus/destination` |
| Resolve a UUID or Reference Code without creating a scene | `resolveSpatialIdentity` from `@aesircodeworks/eco-campus` |

The 388 spatial Entities have permanent identities. Coverage varies by Facility. The most recent work covers occupied layouts, seating, presentation and planting in the [Immersive Dome](docs/architecture/immersive-dome.md). Building services and campus-wide demand remain open.

[Architectural viewer documentation](docs/architectural-viewer/README.md)
