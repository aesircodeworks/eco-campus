# P03.13 · Electrical distribution

Frozen at Git tag `P03.13` (`1c8009d`). Verify [SHA256SUMS](SHA256SUMS) at that tag using the [baseline procedure](../README.md).

The equipment schedule separates normal supply, maintained lighting and assisted call points. It allows isolation of a branch and comparison of normal, outage and depleted states. The passenger elevator stays on the ordinary supply. The [electrical assumptions](../../systems.md#electrical-distribution) apply only to this comparison. The separate Site balance uses its own demand and battery assumptions.

[Electrical regression tests](../../../packages/eco-campus/tests/electrical.test.ts) check the equipment mappings, demand, supply and outage cases. Protection, actual equipment and autonomy remain open.
