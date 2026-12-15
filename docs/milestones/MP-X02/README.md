# Eco Campus · MP-X02

**Frozen 15 December 2026 · Git tag `MP-X02` · Terrain, rainforest and circulation**

[MP-X01 baseline](../MP-X01/README.md) · [Viewer controls](../../../apps/architectural-viewer/README.md) · [Terrain API](../../../packages/eco-campus/README.md)

The 30 ha white model keeps the P01 datum and the 33 MP-X01 footprints. This study adds terrain, two seasonal water levels, forest layers, elevated walks and four journeys. The proposed final 60 m of the north approach separates a 1.8 m resident lane from a 2.8 m delivery cart lane. The terrain viewer opens the D01 base rings at both portals. The default campus retains its original rings.

Elevations and water levels are illustrative. Vehicle clearances and operations still need review. The simulation engine remains external.

## Reproduce the milestone

1. In a clean checkout of the `MP-X02` tag, run `npm ci` and `npm run build` at the repository root.
2. Open `apps/architectural-viewer/dist/MP-X02.html` in a WebGL 2 browser. Use **Site layers** to inspect the wetland or **Journeys** and **Walk** to explore a route. In development, use `#terrain`.
3. Run `npm test` and `npm run test:package`. With Chrome installed, run `npm run test:terrain -w apps/architectural-viewer` and `npm run test:expansion -w apps/architectural-viewer`.
4. Run `shasum -a 256 -c docs/milestones/MP-X02/SHA256SUMS` and `shasum -a 256 -c docs/milestones/MP-X01/SHA256SUMS` from the repository root to verify the study files and inherited plan.

The archived local viewer is `release/MP-X02/EC-MP-X02.html`. Its SHA-256 is `88c6b68290541603cc94685cc0f9414e1eb2a6464dcdcf6ace3b7ae34fbb783a`. The Git tag preserves the source and lockfile. Offline bundles and previews are generated locally. This milestone has no npm release.
