# Eco Campus · P03.13

**Frozen 15 December 2026 · Git tag `P03.13` · Electrical distribution and emergency lighting**

[Viewer controls](../../../apps/architectural-viewer/README.md#electrical--p0313) · [Package API](../../../packages/eco-campus/README.md#p0313-electrical-study-in-the-workspace) · [Engineering register](../../open-tasks.md) · [P03.12 baseline](../P03.12/README.md)

The Electrical layer uses the P03.12 white model, both exit stairs, the L00 thresholds and eight assistance positions. The passenger lift remains on the ordinary supply through L03. The study uses EC-LOCAL coordinates and P03.11 climate controls. The original campus, archived data and earlier tags remain available for comparison.

- The equipment register maps 534 entries to 50 circuits on five levels. Circuit isolation, loss of normal supply and reserve depletion show which loads are unavailable.
- The illustrative day peaks at 55.08 kW at 16:00. Carry the provisional 15 kW site allowance into P10.7 for a 70.08 kW comparison.
- The scenario assigns 336 W to maintained lighting and assistance calls. The separate 2 kWh reserve represents 5.95 hours at constant load. Check the missing load when comparing reserve duration after isolation.
- CLM-09 and CLM-11 remain open. The [assumptions](../../../apps/architectural-viewer/README.md#assumptions-for-the-p107-review) need equipment, supply, protection, routing and lighting review. The design freeze provides no installation or life-safety approval.

## Reproduce the milestone

1. Check out the `P03.13` tag. From the repository root run `shasum -a 256 -c docs/milestones/P03.13/SHA256SUMS`, then `npm ci` and `npm run build`.
2. Run `npm test`, `npm run test:package`, `npm run check:routes`, `npm run schedule` and `npm run verify:data`. The electrical export is separate from the P03.11 register comparison.
3. Open `apps/architectural-viewer/dist/P03.13.html` or use `#electrical` in development. Export **CSV** at the default 16:00 setting before changing the supply or isolating a circuit. Select **Emergency → Power loss → RF** and isolate the west branch. Check for a 32 W shortfall while the east branch remains available.
4. With matching Playwright browsers installed, run `node apps/architectural-viewer/tests/cross-browser.mjs chromium`. Repeat for `firefox` and `webkit`.

## Local archive

The tag preserves source and the dependency lockfile. The reviewed viewer remains in `release/P03.13/`. The frozen build in `release/P03.13/frozen/` includes the Lucide update merged into main after review. The two builds export identical CSV files. Offline files and previews stay outside Git. This milestone has no npm release.

| Artifact | SHA-256 |
| --- | --- |
| Frozen EC-P03.13.html | `f397446dfdbea83c973a23b3735895f097522e5a840cf77522a0ffd74b1f16c5` |
| Reviewed EC-P03.13.html | `039da990190ce174e6d5a5bae63b4bd92ebbe779d81d74c2890a9f2d9f667886` |
| EC-P03.13-Electrical.csv | `de1a90de6759b5802d51c4a58bf3d7b4c9ed3d777f7c54e7e0cb6d3f55eea6ff` |
