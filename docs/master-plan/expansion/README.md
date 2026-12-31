# Eco Campus · Expanded master plan

**MP-X01 · 15 December 2026 · Fictional Amazon site · Concept for coordination**

The proposal fits a private village, a visitor arrival and working infrastructure around the existing tree campus. The selected 600 × 500 m window keeps the terminal south of the dome and the homes northwest of it. Freight takes the longer route around the east side so a visitor can reach the tree without crossing the delivery lane.

[Three A3 sheets](EC-MP-X01.pdf) · [Coordinate model](EC-MP-X01.json) · [Dimension and route register](EC-MP-X01-Register.csv) · [CAD overlay](EC-MP-X01.dxf) · [P01 reference](../README.md)

![Site allocation and movement](EC-MP-X01.png)

## Design decisions

- **Boundaries.** X −300 to +300, Y −250 to +250. The tree remains at O = (0, 0, 0) on J10. P01 still spans X −90 to +90 and Y −90 to +70. Its main dome stays at (0, −10) with a 70 m radius. The 10 m original grid and its labels stay inside P01. The extension uses numeric eastings and northings.
- **Orientation.** Use +X east, +Y north, +Z up in metres. For this concept, set clockwise rotation from true north to +Y to 0°. Use 2.60° S, 60.55° W, nominal 85 m and America/Manaus as fictional sky and clock inputs only. These choices confer no site rights, geographic survey or verified elevation. Local Z = 0 remains nominal paving. Before mapping the design to terrain, register scale, translation, rotation and vertical datum from field control and check an independent point.
- **Exchange.** Insert the overlay alongside EC-P01-Site.dxf at (0, 0, 0), scale 1, rotation 0. Check O, G01 and G04. X-LINK carries centreline widths. Zone and building rectangles are planning reservations. Route lengths are horizontal. The JSON includes the source geometry checksum. Three.js can map (X, Y, Z) to (X, Z, −Y) without recentering.

## Land ledger

| Code | Role                                            | Width × depth in m |  Area in ha |
| ---- | ----------------------------------------------- | -----------------: | ----------: |
| C    | Original core, all P01 allocations included     |          180 × 160 |      2.8800 |
| A    | VTOL interface and dry waiting space            |           140 × 72 |      1.0080 |
| B    | Rain demonstration deck and instruments         |            92 × 56 |      0.5152 |
| V    | Village, common room and care                   |          168 × 118 |      1.9824 |
| F    | Two growing houses and harvest station          |            98 × 78 |      0.7644 |
| S    | Receiving, stores and workshop                  |            78 × 62 |      0.4836 |
| E    | Solar, electrical storage and controls study    |            76 × 78 |      0.5928 |
| W    | Water, storm hold and material recovery studies |            76 × 88 |      0.6688 |
|      | Route strips outside all zones                  |                    |      0.4113 |
|      | Forest held from development                    |                    |     20.6935 |
|      | **Total**                                       |      **600 × 500** | **30.0000** |

The eight rectangles total 88,952 m². Buffer the paths by half width with flat ends and mitred corners, merge their intersections, then subtract the rectangles. This adds 4,113.239 m². The remaining 206,934.761 m² includes an uninterrupted 48 m strip on the west and 30 m strip on the north. The forest figure measures unallocated land. Confirm actual canopy, root protection, habitat, seasonal drainage and earthworks before siting buildings. Relocate expansion zones first where those constraints conflict.

## Three journeys

| Journey  | Route and checks                                                                          | Distance |
| -------- | ----------------------------------------------------------------------------------------- | -------: |
| Visitor  | A1 north door (0, −166), T1, G01, G02, south tangent, east half of P02, P03, E01 (0, −22) |  189.3 m |
| Resident | V1 east door (−90, 153), R1, J1, G04, G03, P13 to E08 (0, 22)                             |  208.1 m |
| Freight  | A1 east handoff (28, −178), S3 via receiving, S4, J1, G04, G03, P13 to E08                |  778.0 m |

**Visiting.** Keep T1 covered for its 100.775 m run. At (−23, −131) a visitor can read the rain gauge independently or accompany a host to B1. The 73 m spur adds 146 m round trip. At Y −62, take either half of the 18 m radius forum loop to Y −26. P04 to E06 is an optional 6 m spur each way. The through route stays clear of the sunken bowl. Provide the research demonstration at L00 for anyone unable to reach the stairs-only roof. The lift ends at L03. Validate grades, thresholds, clear widths and emergency movement before treating any path as accessible.

**Living.** Reserve 17 homes with two individual bedrooms each. Use the 34 beds for 12 scientists, eight engineers, four managers, six maintenance staff and four hospitality or health staff. The 12 simultaneous visitors have no assigned beds. H01–H17 connect via private front paths, L1–L3 and R2 to the covered R1. Keep V1 and V2 resident-only. Validate elevated construction, weather protection, privacy, staffing and care access with future floor plans.

**Deliveries.** S3 runs 538 m to the receiving junction, S4 continues 180 m. The 8 m S9 dock spur adds 16 m if used out and back. Residents and freight meet at (0, 82) and share J1 plus P13 for the last 60 m. Schedule arrivals away from shift changes until a separated approach or managed crossing is demonstrated. Verify vehicle turning, pedestrian separation, maintenance and emergency access independently. A2 only reserves a study area. Reconcile aircraft dimensions, operational requirements, canopy, sound and landing clearances before fixing the terminal.

## Climate and supporting systems

The [Manaus III study, table 50](https://www.ipaam.am.gov.br/wp-content/uploads/2024/03/EIA-MANAUS-III-site.pdf#page=157) reports 1991–2020 regional normals. April averages 331.0 mm of rain, 26.7 °C and 85.6% relative humidity. August averages 56.1 mm, 28.2 °C and 74.6%. The table's monthly mean wind speeds span 0.8–1.0 m/s. The JSON preserves the monthly values. Wind direction and conditions beneath a forest canopy need local checks. Monthly totals cannot size drains or determine storm spacing.

1. **Weather.** The [subsequent weather studies](../../systems.md) use regional INMET observations. Record station, height, time standard, gaps and quality flags. Compare wet April and drier August sequences, high humidity, calm periods and consecutive storms. Retain the 23.5° S illustrative baseline for comparison. Use the site solar paths for glazing, shading and PV studies.
2. **Water.** Study treatment at W1 and temporary detention at W2. Keep roof harvest, first flush, waste streams and clean water separate. The [P03.11 stress case](../../systems.md#what-the-scenarios-show) left 67.62 m³ uncontained after two 100 mm storms over 48 hours. It supplies neither peak flow nor required capacity. Survey levels, test storage recovery, establish a permitted receiver and coordinate pipes around roots, foundations and buried stores. No forest discharge is assumed.
3. **Power and food.** Test E1/E2 against hourly demand for the core, village, terminal, pumps, workshop and growing houses. Retain the baseline grid imports in the comparison. Establish a critical load, autonomy duration and backup plan before claiming independence. At F1/F2 quantify crop yield, water demand and cold storage against 46 people. Track food imports, replacement parts and outbound material separately.
4. **Logistics.** Study clean and return trips from S1/S2 and W3 via the east spine. Plan separation of waste, goods and potable water with the service design. Field and utility footprints are provisional. No underground alignment is approved by this plan.

## Rebuild and validate

Use Python 3.12 with the [existing pinned dependencies](../../../scripts/master-plan/requirements.txt). From the repository root, choose a fresh output directory.

```sh
python3 scripts/verification/verify_plan.py
python3 scripts/master-plan/expansion.py --out-dir build/mp-x01
```

The [generator](../../../scripts/master-plan/expansion.py) checks the base, extents, zone and building overlaps, access to individual homes, route widths against footprints, two gate ties, shared junction and area reconciliation. It reopens the DXF and the three A3 PDF sheets. Print at 100%. The overview is 1:2,500, the village and terminal are 1:1,250, and the core is 1:1,000. Verify the scale bars. Track the [remaining design checks](../../open-tasks.md).
