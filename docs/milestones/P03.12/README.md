# Eco Campus · P03.12

**Frozen 15 December 2026 · Git tag `P03.12` · Safety, accessibility and evacuation**

[Viewer controls](../../../apps/architectural-viewer/README.md#safety--p0312) · [Package](../../../packages/eco-campus/README.md) · [Review register](../../open-tasks.md) · [MP-X02 baseline](../MP-X02/README.md)

The Safety study uses the EC-LOCAL white model and an opt-in building variant. It keeps the P03.11 default building and the MP-X01 and MP-X02 releases available for comparison.

- All six clearance findings have a model resolution. The two lift approaches use adjacent turning space. Shorter shelves and shallower racks reduce storage capacity.
- The 70 origins have 140 original exit alternatives. The 58 upper-level origins each gain a west descent to P05. Inspect both descents and test the loss of either or both.
- The 116 assisted approaches lead to eight waiting positions. The call points illustrate a handover. The passenger lift serves L00 through L03 for ordinary travel only. The roof remains stairs-only, with a ground-level alternative.
- BLD-04 records the roof decision. BLD-01–03 remain open for specialist review of evacuation, accessibility and structural details. The west descent is study geometry outside the default walk network. This freeze records a design review and provides no safety certification.

## Reproduce the milestone

1. Check out the `P03.12` tag, then run `shasum -a 256 -c docs/milestones/P03.12/SHA256SUMS` from the repository root.
2. Run `npm ci`, `npm run build`, `npm test` and `npm run test:package`. Use `npm run check:routes`, `npm run schedule` and `npm run verify:data` to compare the default data with P03.11.
3. Open `apps/architectural-viewer/dist/P03.12.html` in a WebGL 2 browser or use `#safety` in development. Select **6 resolved**, inspect the west stair and assistance positions, then export **CSV**. The export includes both stair options regardless of the active filter.
4. With the matching Playwright browsers installed, run `node apps/architectural-viewer/tests/cross-browser.mjs chromium`. Repeat for `firefox` and `webkit`.

The Git tag preserves source and lockfile. The reviewed files in local `release/P03.12/` have these SHA-256 digests. No npm release is associated with this milestone.

| File | SHA-256 |
| --- | --- |
| EC-P03.12.html | `b395192065c90d2b11d321f14c9c149b3235846ef41cb39a089da229f7072b88` |
| EC-P03.12-Safety.csv | `d8475ce52850dc934332271250e9ca16cb0436f1aa0f298a43e7e1c3dc1d04c5` |
