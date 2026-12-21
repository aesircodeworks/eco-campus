# P03.14 · Regional weather and overflow

Frozen at Git tag `P03.14` (`31833b8`). Verify [SHA256SUMS](SHA256SUMS) at that tag using the [baseline procedure](../README.md).

Three 48-hour regional events supplement the two synthetic comparisons. [Stormwater and recovery](../../systems.md#stormwater-and-recovery) explains the local storage, independent first flush, optional W2 transfer and failure cases. [Stormwater tests](../../../packages/eco-campus/tests/stormwater.test.ts) match the earlier ten-minute water results with the trial disabled.

The 120 m³ W2 reservation is conditional. Prior fill and loss of power can still produce overflow. [WTR-01](../../open-tasks.md#water) remains open. The [annual replay](../../P11.md#b01-coordination) is a later study.
