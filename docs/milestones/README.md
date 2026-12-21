# Model baselines

Use each tag to reproduce its own evidence. A manifest may include documentation and source that subsequently moved. Run its checksum check in a clean checkout of the named tag, never against an unrelated revision. Historical data is retained separately from new reports.

| Baseline | Record |
| --- | --- |
| P01 Correction 1 | [Plan, control points and regeneration](../master-plan/README.md) |
| P03.11 | [Original register archive](P03.11/README.md). This is a data baseline, without a matching local Git tag. |
| MP-X01 | [Expanded plan](MP-X01/README.md) |
| MP-X02 | [Terrain and routes](MP-X02/README.md) |
| P03.12 | [Safety comparison](P03.12/README.md) |
| P03.13 | [Electrical distribution](P03.13/README.md) |
| P03.14 | [Amazon stormwater](P03.14/README.md) |
| P11 | [Coordination and Site assembly](P11/README.md) |

For example, at tag `P11`, run `shasum -a 256 -c docs/milestones/P11/SHA256SUMS` from the repository root. Never replace the historical digests with current outputs. The [change log](../../CHANGELOG.md) identifies the later contract freezes and P12 development.
