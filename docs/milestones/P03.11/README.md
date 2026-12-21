# P03.11 · Tree Building register archive

The 27 CSVs are the original December 2026 design baseline. [The checksum manifest](data-sha256.json) also lists a generated route dataset. [The verifier](../../../scripts/verification/baseline.mjs) preserves the original CSV checksums and uses separate current values for the route checks, Space and tree exports and the generated route dataset. Replacing the archive would remove the comparison.

| Evidence | Registers |
| --- | --- |
| Geometry, Levels and use | [Floors](EC-P03.11-Floors.csv), [Spaces](EC-P03.11-Spaces.csv), [support rooms](EC-P03.11-Support.csv), [tree](EC-P03.11-Tree.csv), [landscape](EC-P03.11-Landscape.csv) |
| Movement and envelope | [Routes](EC-P03.11-Route-Checks.csv), [vertical circulation](EC-P03.11-Vertical.csv), [doors](EC-P03.11-Doors.csv), [envelope](EC-P03.11-Envelope.csv), [transoms](EC-P03.11-Transoms.csv) |
| Coordination | [Structure](EC-P03.11-Structure.csv), [projections](EC-P03.11-Projections.csv), [services](EC-P03.11-Services.csv), [shaft cuts](EC-P03.11-Shafts.csv) |
| Water | [Deck drainage](EC-P03.11-Deck-Water.csv), [zones](EC-P03.11-Water-Zones.csv), [paths](EC-P03.11-Water-Paths.csv), [balance](EC-P03.11-Water-Balance.csv), [recovery](EC-P03.11-Water-Recovery.csv) |
| Energy and light | [PV](EC-P03.11-PV.csv), [lighting](EC-P03.11-Lighting.csv), [sun path](EC-P03.11-Sun-Path.csv), [Level estimates](EC-P03.11-Energy-Floors.csv), [hourly estimates](EC-P03.11-Energy-Hours.csv) |
| Coupled climate | [96 scenario summaries](EC-P03.11-Climate-Runs.csv), [weather and power](EC-P03.11-Climate-Timeline.csv), [water](EC-P03.11-Climate-Water.csv) |

The 70 original drawing targets describe a subset of the current 80 Tree Building Spaces. The [spatial register](../../spatial.md) governs current identities. For design assumptions see [architecture](../../architecture/README.md) and [systems](../../systems.md). The [P03.10 digest list](P03.10-frozen.sha256) is provenance only. Its inputs predate this repository.
