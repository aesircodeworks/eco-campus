# Eco Campus · P03.14

**Frozen 16 December 2026 · Git tag `P03.14` · Amazon weather, drainage and overflow**

[Viewer controls](../../../apps/architectural-viewer/README.md#stormwater--p0314) · [Package API](../../../packages/eco-campus/README.md#p0314-stormwater-study-in-the-workspace) · [Open water tasks](../../open-tasks.md#water) · [P03.13 baseline](../P03.13/README.md)

The Stormwater layer uses the MP-X01 fictional site at 2.60° S, 60.55° W, nominal 85 m elevation, with +Y aligned to true north and Manaus civil time (UTC−04). Three regional [INMET A101 excerpts](../../../packages/eco-campus/README.md#site-and-hourly-weather) provide dated weather. The two P03.11 synthetic comparisons retain their original clock and assumptions.

## Review results

- Each 48-hour run has 288 ten-minute intervals. The water results for both synthetic storm sizes and both dome settings matched all 1,152 corresponding intervals in the P03.13 tag with the W2 trial off.
- With the vented dome, the cistern at 40% and the other stores empty, the April, August and May samples produced no spill. With the local stores full at the start, the May sample left 105.11 m³ uncontained.
- The two 100 mm storms diverted 2.937 m³ to a separate first-flush chamber. Initial storage of 19.200 m³ plus 202.635 m³ harvested, less 1.811 m³ reused and 152.400 m³ stored locally, left **67.624 m³ uncontained**. The first affected interval began at 15:40 on day two.
- **WTR-01 remains open.** The optional dry-weather transfer assumes a 4 m³/h pump and 120 m³ working storage at W2. The study credits no infiltration or discharge. Verify the receiving system, route, levels, freeboard, pump supply, treatment and emergency path before relying on the trial. The remaining dome catchments need review with P04.

## Reproduce the milestone

1. At the `P03.14` tag, run `shasum -a 256 -c docs/milestones/P03.14/SHA256SUMS` from the repository root. Run `npm ci` and `npm run build`.
2. Run `npm test`, `npm run test:package`, `npm run check:routes`, `npm run schedule` and `npm run verify:data`. The Stormwater exports are separate from the P03.11 registers.
3. Open `apps/architectural-viewer/dist/P03.14.html` or choose **Studies → Stormwater**. Export the April CSV. Choose **P03.11 stress test**, export again and select **First spill**.
4. Choose **Overflow** and enable **Trial transfer to W2**. Export the trial CSV with W2 empty. Compare the 48-hour spill with W2 empty (0.00 m³), half full (7.62 m³) and with normal power lost (69.44 m³).
5. With matching Playwright browsers installed, run `node apps/architectural-viewer/tests/cross-browser.mjs chromium`. Repeat with `firefox` and `webkit`.

## Local archive

The Git tag preserves the source and lockfile. The reviewed files in `release/P03.14/` and the frozen copy in `release/P03.14/frozen/` each include a SHA-256 manifest for the offline viewer, three exports and six previews. Run `shasum -a 256 -c SHA256SUMS` inside either directory. These files stay outside Git. This milestone has no npm release.

| Artifact | SHA-256 |
| --- | --- |
| EC-P03.14.html | `0d01a66eb5754eecf705a67942e158ccf4640a6374db80fd804b4dd170e2f467` |
| EC-P03.14-Stormwater-april.csv | `7eac22c46c4d98074339538d7ccc618798d81997c597f3c92e18af265b76bf86` |
| EC-P03.14-Stormwater-stress.csv | `6abacb8026adef3e17b5eb0fd8af16382c3a1bdaca43e26fc5f15718dea341c1` |
| EC-P03.14-Stormwater-stress-W2.csv | `5d2c98c0059f9b075955fe22489efd3e94a62ba95fda3a9c84201b046b61cdd6` |
