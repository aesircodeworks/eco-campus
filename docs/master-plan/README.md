# Eco Campus | P01 master site plan

**Correction 1 · 12 December 2026 · Concept coordination · Metres**

Open [the drawing set](EC-P01-Master-Plan.pdf) or [the plan preview](EC-P01-Plan.png). Use A2 landscape at 100% for a scale print. Each bar measures 100 mm on paper.

| Sheet | Purpose | Scale |
| --- | --- | --- |
| MP-01 | Ground allocations, circulation, area budget | 1:500 |
| MP-02 | Grid, dimensions, entry coordinates and registration | 1:500 |
| MP-03 | Section A–A at X = 0 looking east, plates and 13 walk widths | 1:400 |

This issue preserves the P01 layout, nominal levels, routes and coordinate frame. It corrects the section, adds the missing service threshold to the register, and updates CAD conventions and verification. Keep the exchange files together. The JSON identifies this issue with `revision = P01` and `correction = 1`.

The [expanded Amazon master plan](expansion/README.md) adds a separate 30 ha concept overlay around this fixed P01 reference.

## Shared coordinates

**EC-LOCAL** is right-handed. One unit is one metre. O is the tree axis at nominal garden paving on grid J10. +X is project east, +Y project north, +Z up. The 10 m grid uses columns A–S including I and O, with rows 01–17 from south to north. On MP-03, north is left.

| Reference | Location or dimension |
| --- | --- |
| Study boundary | X −90 to +90, Y −90 to +70. The 180 × 160 m rectangle covers 28,800 m² or 2.88 ha. |
| D01 main dome | Center (0, −10, 0) at J09. Diameter 140 m. Apex (0, −10, 48). Upper half-ellipsoid. |
| B01 tree building | Ground diameter 44 m. The 16 m opening stays centered on O while the outer plate circles shift. |
| B06 forum | Rim centered on (0, −44, 0), diameter 24 m. Floor diameter 12 m at Z −1.50 m. |
| Control triangle | CP1 (−80, −80, 0), CP2 (+80, −80, 0), CP3 (−80, +60, 0). Check 160 m east and 140 m north from CP1. |

1. Link [the site plan](EC-P01-Site.dxf) and [the height wireframe](EC-P01-Heights-3D.dxf) at 1:1 in metres with zero translation and rotation. Disable automatic centering. Plan entities stay at Z = 0, including upper outlines. CAD layers `S-GRID`, `A-UPPER`, `A-DIM` and `A-TEXT` control drafting overlays.
2. Check the control triangle, J10 opening and J09 apex axis before adding geometry. Multiply **all three components** by 1,000 once for millimetres. Z-up CAD and Blender may retain XYZ. For a right-handed Y-up scene, use `(X, Y, Z) → (X, Z, −Y)`. The forum floor center becomes (0, −1.50, 44) and the apex becomes (0, 48, 10).
3. Preserve the local origin when survey control becomes available. Document the translation, rotation and vertical offset separately and check an independent third point. There is no geographic CRS, surveyed boundary, true-north tie, terrain or sea-level reference.

## Exchange files and corrections

- [Geometry](../../packages/eco-campus/assets/geometry/EC-P01-Geometry.json) is the numeric reference. Use analytic radii for circles. The first paving ring is the exterior and subsequent rings are holes. Path angles run counterclockwise from +X. Each allocation retains its primary `entry` and has a keyed `entries` collection. The top-level `thresholds` register links each entry to a route and width.
- [Control register](EC-P01-Control.csv) contains **37 records and 35 distinct XYZ locations**. O, B01 and B01-L00 coincide at (0, 0, 0). The 3D DXF has one marker per unique XYZ. The 2D DXF has 13 reference points plus separate entry circles and labels. E01–E07 serve B01–B07. **E08** is the 5 m P13 service threshold at (0, +22, 0) on B01. E01 remains at (0, −22, 0). E06 reaches the forum rim. G01–G04 mark site and shell crossings.
- [Schedule](EC-P01-Schedule.csv) gives all nine ground allocations and D01 as an overlay. The two basin base levels represent water surfaces. Basin depths are open. The five B01 plate axes in the control register locate the outer circles, including where those axes pass through the opening.
- [Routes](EC-P01-Routes.csv) gives centerline endpoints, lengths and nominal paved widths. P02 is a full circle. P06 and P07 start with a 3 m straight followed by a cubic Bézier. Paving counts junctions once. **MP-03** now cuts the combined paving polygon at X = 0. The Y intervals are [−90, −56], [−28, −22] and [+22, +70] m. The south run includes the previously omitted 4 m of P04 to E06.
- Both DXFs share `S-BOUNDARY`, `S-CONTROL`, `A-DOME`, `L-BASIN` and `L-PAVE`. The 3D layers formerly called B01–B07 now use `A-B01` through `A-B07`. `L-TREE` contains the **16 m radius crown from Z +22 to +36 m**, with a separate `L-TRUNK` axis. MP-03 shows the 32 × 14 m crown envelope as an 80 × 35 mm box. The site and paving rings use closed polylines without a duplicate endpoint. In plan, `A-SECTION` has two east-facing arrows.

## Area basis and coordination

The ground budget uses analytic circles for program (3,546.858 m²) and water (76.969 m²). B01 subtracts the central opening. The paving union measures 1,583.035 m². The balance is 23,593.138 m² of landscape reserve including the opening, margins and unassigned land. Planted area remains undetermined. D01 projects over other uses and is excluded from this sum.

An independent site subtraction using 96 straight segments per quadrant yields **23,593.2992 m²** of reserve. The difference from the rounded published reserve is +0.1612 m². The 0.20 m² allowance covers the circle approximation for P01. The serialized paving area has a separate 0.001 m² tolerance. These tolerances apply to digital checks only.

| Retained projection | Plate elevation | Plan overlap with water | Plan overlap with paving |
| --- | --- | --- | --- |
| B01 L01 | +5.00 m | W02 east basin, 4.82 m² | 0.11 m² |
| B01 L02 | +10.00 m | W01 west basin, 12.93 m² | 10.76 m² over the P03 approach |

The nearest B01 façade-to-basin gap at grade measures **0.578 m** on the polygon model and **0.5768 m** between analytic circles. The plate elevations give nominal separations above Z = 0. Usable headroom depends on slab depth, supports, services and drainage. The crown has 8.57 m of geometric space to the shell at its north edge before framing and services.

**P02 coordination** should resolve the two overhangs, root protection, basin edges, runoff, structural loads, shell openings, enclosure and climate strategy, access and gradients. The forum still needs a step-free internal route, exits and drainage. The wireframe illustrates design envelopes only. P01 carries no survey, engineering, regulatory or construction approval.

## Design provenance

These local records summarize the visual references behind P01. The original images are outside the package. No image supplied calibrated lengths or elevations. All dimensions above are proposed working assumptions.

- **CB-01 · Campus panorama.** Arrange work pavilions around a shared planted interior, with a south arrival, sunken circular forum, central tree building, north service route and a transparent enclosing dome. Leave the secondary dome program open.
- **CB-02 · Tree building.** Offset the stepped terraces around a continuous central opening. Keep the tree on the origin, with two water features on the approach side. The separate Neon Haven rooftop study has no campus allocation.

## Rebuild and verify

The [drawing generator](../../scripts/master-plan/build_plan.py) uses Python 3.12 and the [pinned dependencies](../../scripts/master-plan/requirements.txt). Its [four font files](../../scripts/master-plan/fonts/) and [license](../../scripts/master-plan/fonts/OFL.txt) travel with the generator.

From the repository root, create a virtual environment and run the following commands. On Windows, activate the environment with the script in `.venv/Scripts/`.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r scripts/master-plan/requirements.txt
python scripts/verification/verify_plan.py
python scripts/master-plan/build_plan.py --out-dir build/EC-P01 --render-png
python scripts/verification/verify_plan.py build/EC-P01 --require-png
python -m unittest discover -s scripts/verification -p 'test_*.py' -v
```

With no folder argument, the [verifier](../../scripts/verification/verify_plan.py) reads the drawings and schedules in this folder together with the [geometry used by the npm package](../../packages/eco-campus/assets/geometry/EC-P01-Geometry.json). It checks the PNG against a fresh rendering of the first PDF sheet. With an explicit folder it reads all files, including geometry, from that build.

Use a new or empty output directory for each build. Generated files stay under the ignored `build/` directory. Regeneration leaves the reference drawings, the package geometry and historical releases untouched.

The [P01 workflow](../../.github/workflows/p01.yml) runs on Linux for every push, including tags, and every pull request. It checks the workspace, compares two independent builds, compares the PDF and JSON with the reference files and runs the regression suite.

[Platform compatibility](../../.github/workflows/p01-platforms.yml) repeats these checks on macOS and Windows for branch pushes and pull requests that change the P01 generation tools, fonts, Python dependencies, verifier or regression tests. The independent MP-X01 overlay generator is excluded. You can also run the compatibility workflow manually from Actions.

The [viewer workflow](../../.github/workflows/check.yml) runs Chromium on Linux for pull requests and pushes to `main`. Manual runs can also include Firefox, WebKit or both. Each browser opens the Home, Master plan and Terrain routes and exercises the climate clock, plan view, wetland controls and mobile walk. Failed views are available as screenshots for seven days.
