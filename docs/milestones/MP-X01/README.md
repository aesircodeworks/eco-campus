# Eco Campus · MP-X01

**Frozen 15 December 2026 · Git tag `MP-X01` · Expanded master plan**

[Drawing set and EC-LOCAL register](../../master-plan/expansion/README.md) · [Viewer instructions](../../../apps/architectural-viewer/README.md)

This snapshot adds a 600 × 500 m white model around the P01 campus. It contains eight zones, 33 new footprint studies and 40 path segments. Journeys trace visitor, resident, delivery and field-station routes. The north approach is shared for the final 60 m. Terrain, tree locations and building heights are illustrative. The simulation engine remains external.

## Reproduce

1. Use the `MP-X01` tag in a clean checkout. Run `npm ci`, `npm test` and `npm run build:viewer`.
2. Open `apps/architectural-viewer/dist/MP-X01.html` in a WebGL 2 browser. The standard entry opens P03.11.
3. Run `npm run test:expansion -w apps/architectural-viewer` with Chrome installed. Run `npm run test:package` to check the packed library in isolation.
4. Run `shasum -a 256 -c docs/milestones/MP-X01/SHA256SUMS` at the repository root to verify the frozen plan inputs and drawing set.

The local offline copy, `release/MP-X01/EC-MP-X01.html`, has SHA-256 `4efa5682be6c160ebacd3ad85375d0aa32816ea781e71e4ac7190a3dfab87be1`. Bundles are generated locally. The tag preserves the source and lockfile. No npm release accompanies this snapshot.
