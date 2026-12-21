# Reproduce the model checks

Run from the repository root after `npm ci`. Use a fresh output directory for study reports. The study script otherwise defaults to `release/P11`.

```sh
npm run build:package
node --import tsx --test --test-concurrency=1 packages/eco-campus/tests/*.test.ts
npm run test:package
npm run study:destination -- build/coordination-review
```

[The source tests](../../packages/eco-campus/tests/) exercise the package independently of the emitted imports. The [consumer test](../../scripts/verification/consumer.mjs) packs the library, checks the exact archive inventory, installs it into a temporary project and exercises public imports from strict TypeScript and Node. It requires access to the packages it installs. The [study script](../../scripts/verification/destination.mjs) uses compiled imports and writes CSV and JSON evidence, including scene counts and platform-dependent timings.

## Focused checks

| Concern | Command or fixture | What failure means |
| --- | --- | --- |
| Allocation and location | [Spatial geometry](../../packages/eco-campus/tests/spatial-geometry.test.ts), [architectural boundaries](../../packages/eco-campus/tests/architectural-boundaries.test.ts) and [footprints](../../packages/eco-campus/tests/subspace-footprints.test.ts) | Check both parent links and physical containment. A valid UUID cannot prove placement. |
| Navigation v1 | `npm run test:navigation-review` then `npm run --silent inspect:navigation-review` | Compare [defaults, exact legacy mappings and transitions](../../packages/eco-campus/assets/navigation/README.md). Check door state, movement profile, weather and role separately. |
| Representation and View v1 | `npm run test:view-review` then `npm run --silent inspect:view-review -- --all` | Reproduce [D15 sampling](../../packages/eco-campus/assets/view/README.md) before changing mesh ownership. Missing evidence is not proof of inapplicability. |
| B07 | `node --import tsx --test --test-concurrency=1 packages/eco-campus/tests/dome*.test.ts` | Separate entrance and route failures from the occupied sweep, changeover, visibility and growth scenarios. |
| Coordination | [Frame and occupancy assertions](../../packages/eco-campus/tests/coordination.test.ts), [destination scenarios](../../packages/eco-campus/tests/destination.test.ts) | Report the model options and units with the failing case. A passing baseline may intentionally retain a conflict. |
| Site plans | [P01 rebuild](../master-plan/README.md#rebuild-and-verify) and [MP-X01 overlay](../master-plan/expansion/README.md#rebuild-and-validate) | Check that the model, drawings, controls and route registers agree in physical metres. |

The root `npm test` includes workspace checks, type checking and additional [clash](../../scripts/verification/clashes.ts) and [coordination](../../scripts/verification/coordination.ts) checks. The focused commands above are useful when diagnosing one failure. Compare historical digests only at their [recorded revisions](../milestones/README.md).
