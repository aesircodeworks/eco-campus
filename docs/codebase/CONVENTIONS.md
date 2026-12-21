# Model conventions

## Coordinates and units

Keep physical inputs in right-handed EC-LOCAL metres, east, north, up. Tree axis at nominal paving is (0, 0, 0). The Main Dome axis is (0, −10, 0). Apply [the conversion](../../packages/eco-campus/src/three/coordinates.ts) to Three.js (x, z, −y) once. Check whether a constructor returns a transformed assembly or EC-LOCAL parts before parenting. A point below grade has negative physical Z.

[P01](../master-plan/README.md) drawing angles run counterclockwise from east. [View bearings](../../packages/eco-campus/assets/view/v1.md) run clockwise from north. Observer Azimuth points toward the observer. A Cut Plan uses absolute EC-LOCAL Elevation. Tree Building Level 2 at 10 m cut 1.2 m above its datum requires 11.2 m. Display separation never changes identity, physical Elevation or collision coordinates. Keep time in seconds for animation and label study intervals, power, energy, rain depth and volume explicitly.

## Changes that preserve existing data

- Resolve exact register keys. Keep the six [Ranks](../spatial.md) intact. Store UUIDs and derive Spatial Addresses. A geometry fix belongs in boundaries or tagging, never in freshly allocated replacements for existing records.
- Validate a serialized shape, resolve its references and then evaluate the physical and runtime conditions. Distinguish missing evidence from a failed test. The D15 distance tolerance of 10⁻⁶ m applies to its plane tests. It does not define a construction clearance.
- Keep `resolve…` lookup failures distinct from throwing `require…` calls. Test rejected commands and invalid snapshots as well as success. Reject incompatible persisted data before applying it.
- Use ESM with explicit `.js` specifiers for local compiled imports. Follow [Prettier](../../.prettierrc.json) and the [strict compiler settings](../../packages/eco-campus/tsconfig.json). Expose supported additions through the package entry points and check the [isolated consumer](../../scripts/verification/consumer.mjs).
- Document decisions, rationale, evidence and remaining work here in the repository. Preserve historical manifests. Keep proposals separate from approved contracts.
