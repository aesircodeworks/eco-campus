# Eco Campus · P11

**Frozen 16 December 2026 · Git tag `P11` · P03.15 through P11.7**

[Integration handoff](../../P11.md) · [Viewer studies](../../../apps/architectural-viewer/README.md) · [Package API](../../../packages/eco-campus/README.md#destination-candidate-in-this-workspace) · [P03.14 baseline](../P03.14/README.md)

The tag preserves the white model, the destination package, the architectural viewer and their verification tools. The simulation engine remains outside Eco Campus. The package version stays at 0.7.0. This freeze does not publish to npm.

## Scope and review

- P03.15–18 coordinate the frame and services, test circulation and replay the 2024 Manaus record. The refined study removes 14 frame contacts and 55 service conflicts. Sixteen slab penetrations and ten intentional branch junctions still need detailing.
- P04–P10 cover the domes, other buildings, landscape, arrival facilities, housing, infrastructure and seasonal balances. B07 remains provisional. The [handoff](../../P11.md) records open accessibility, overflow, power and aircraft interface questions.
- P11 provides 41 places, exterior and interior routes, equipment state, occupancy, reversible transfers and snapshots. Rain closes B05 and B06 to travel and reservations while keeping the P02 bypass available.
- Local verification passed 172 package tests and 10 viewer tests, the Chromium, Firefox and WebKit viewer suites, and an independent install covering all 22 package entry points. All 27 reference registers and `routes.json` matched P03.11.

## Reproduce and verify

From the repository root at tag `P11`, run `shasum -a 256 -c docs/milestones/P11/SHA256SUMS`. The manifest covers the 44 reviewed source, test and documentation files plus the lockfile, viewer manifest and two geometry inputs. Follow the [build and test commands](../../P11.md#open-and-reproduce) to regenerate the studies.

The local archive `release/EC-P11.zip` and the duplicate in `release/P11/frozen/` contain six standalone viewers, the package tarball, reports, previews and documentation. They stay outside Git. Run `shasum -a 256 -c SHA256SUMS` inside the frozen directory or the extracted `EC-P11` folder. The checksums identify these exact files, including machine-specific timing reports.

| Local artifact | SHA-256 |
| --- | --- |
| `EC-P11.html` | `e88c0ad50b3b5277e39a5c9f206751f4caae07a47f9d5633e3b105c515d08f07` |
| `EC-P10.html` | `961d26fe57cf8348e222bc0b4e667c0933e5250e67ee2f2c526e5b9bcc8b5648` |
| `EC-P03.15.html` | `8c8142a7354b2bf1ec582773df5c652486760cf42653bb38836013fa95be2f5a` |
| `aesircodeworks-eco-campus-0.7.0.tgz` | `121c6f05e583e482f6a9d73df0e26bad3fb0b15b193115157b444d7da1928a2f` |
| `SHA256SUMS` | `814b84281a21b75a3b54b5dbf5198a5bf4b701d6e7aab64a6fc5b196d7fdd50c` |
| `EC-P11.zip` | `dc7b94d32ccc09be04fd067d04d2fc7cc0faf8cc80dc63d614af4edfa2316fa3` |
