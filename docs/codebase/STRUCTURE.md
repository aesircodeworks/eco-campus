# Source map

Start at the [export map](../../packages/eco-campus/package.json). The package has 25 public entry points including its root. A file under `src` is public only through its exported symbols. The [package guide](../../packages/eco-campus/README.md#entry-points) lists the import paths.

| To change or investigate | Source of truth |
| --- | --- |
| Plan dimensions and placement | [Geometry inputs](../../packages/eco-campus/assets/geometry/) and [site helpers](../../packages/eco-campus/src/core/site.ts) |
| Identity allocation and lookup | [Registers](../../packages/eco-campus/assets/identity/), [core](../../packages/eco-campus/src/core/) and [boundary lookup](../../packages/eco-campus/src/spatial/space-location.ts) |
| Original model assembly | [Factory](../../packages/eco-campus/src/campus.ts), [architecture](../../packages/eco-campus/src/architecture/), [landscape](../../packages/eco-campus/src/landscape/) and [Three.js helpers](../../packages/eco-campus/src/three/) |
| Movement and commands | [Spatial data](../../packages/eco-campus/src/spatial/), [navigation](../../packages/eco-campus/src/navigation/), [interactions](../../packages/eco-campus/src/interactions/) and [snapshot code](../../packages/eco-campus/src/state/) |
| Extension, relief and integrated Site | [Expansion](../../packages/eco-campus/src/expansion/), [terrain](../../packages/eco-campus/src/terrain/) and [destination](../../packages/eco-campus/src/destination/) |
| Design checks | [Systems](../../packages/eco-campus/src/systems/), [safety](../../packages/eco-campus/src/safety/), [coordination](../../packages/eco-campus/src/coordination/) |
| View documents | [Five schemas](../../packages/eco-campus/assets/view/) and [validator](../../packages/eco-campus/src/view/) |
| Expected results | [Tests](../../packages/eco-campus/tests/), [independent checks](../../scripts/verification/), [schedule generators](../../scripts/schedules/) and [examples](../../examples/) |

Keep new geometry in the relevant constructor. Look up existing allocations before introducing new identities. For a change spanning multiple areas, trace the [assembly chain](ARCHITECTURE.md) and check the [review suites](TESTING.md).
