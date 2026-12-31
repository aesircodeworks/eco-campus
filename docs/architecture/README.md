# Architectural model

[The Site plan](../master-plan/README.md) fixes dimensions. [The identity register](../spatial.md) fixes which Entity each model represents. Their labels can differ. Use the current Name for each Facility and retain the drawing key when comparing historical evidence.

## Central Campus

The Main Dome (D01) is a 140 m diameter upper half-ellipsoid centred 10 m south of the tree with a 48 m rise. Its envelope covers seven sibling Facilities. The [original core](../../packages/eco-campus/src/campus.ts) and [individual Facility models](../../packages/eco-campus/src/destination/model.ts) have different detail. The [assembly guide](../codebase/ARCHITECTURE.md) explains how to avoid double geometry.

### Tree Building · B01

[Plate register](../milestones/P03.11/EC-P03.11-Floors.csv) · [Envelope](../milestones/P03.11/EC-P03.11-Envelope.csv) · [Vertical circulation](../milestones/P03.11/EC-P03.11-Vertical.csv)

| Level | Outer centre X, Y | Elevation | Diameter | Primary use          |
| ----- | ----------------- | --------: | -------: | -------------------- |
| L00   | 0, 0              |       0 m |     44 m | Lobby and café       |
| L01   | 4, 0              |       5 m |     44 m | Coworking            |
| L02   | −3, −2            |      10 m |     44 m | Design studios       |
| L03   | 0, 0              |      15 m |     32 m | Offices and meetings |
| RF    | 0, 0              |      20 m |     34 m | Roof garden          |

Every plate retains the 16 m central opening on the tree axis. The offsets create terraces and the 7.28 m maximum L02 projection past L01. Review [structure](structure.md) before changing a centre or radius. Four glazed storeys follow the overlaps between adjacent plates. The 24 door Transitions include the south E01 and north E08 thresholds.

The [east stair](../../packages/eco-campus/src/architecture/buildings/B01/stairs.ts) reaches RF over four 5 m rises. Each rise has two flights of 14 risers at 178.57 mm. The stair sector is 2.10 m wide and the intermediate landing measures 1.31 m along the centreline. The [west lift](../../packages/eco-campus/src/interactions/elevators/car.ts) is centred at (−12, 0) and ends at L03. Its modeled door opening is 1.24 m. Verify usable clearance separately. The proposed west descent is a [separate safety study](../milestones/P03.12/README.md).

The [tree register](../milestones/P03.11/EC-P03.11-Tree.csv) and original model use a root reserve of radius 8 m and a crown envelope of radius 16 m at +22 to +36 m. These are working clearances. Growth, species, soil and wind are unresolved.

| Feature                                                      | Maximum radius | Reference radius | Radial margin |
| ------------------------------------------------------------ | -------------: | ---------------: | ------------: |
| Roots                                                        |         7.21 m |           8.00 m |        0.79 m |
| Understory                                                   |         7.73 m |           8.00 m |        0.27 m |
| Garden bed                                                   |         7.90 m |           8.00 m |        0.10 m |
| Trunk and limbs from the roof at +20 m to the crown at +22 m |         6.17 m |           8.00 m |        1.83 m |
| Foliage up to +36 m                                          |        15.72 m |          16.00 m |        0.28 m |

The [landscape register](../milestones/P03.11/EC-P03.11-Landscape.csv) covers 38 beds on L01, L02 and RF, totaling 301.86 m². Ten storm outlets and three supply points feed the [water studies](../systems.md). The [service shafts](services.md) take separate plate openings. The [coordination report](../P11.md) tests full routes and working space.

### Other Facilities and expansion

The Focus Pavilion, Innovation Hub, Connect Lounge, Design Pavilion and Circular Forum have [individual studies](../P11.md#from-the-dome-to-the-village). B06 has a recessed bowl and a through path at grade. B07 is the [Immersive Dome](immersive-dome.md), with permanent planting and an independent presentation floor.

[MP-X01](../master-plan/expansion/README.md) reserves 33 more Facility footprints across seven additional Zones. [MP-X02](../milestones/MP-X02/README.md) adds relief and deck routes. A footprint, an architectural model and a tested interior route are three different deliverables.
