# Eco Campus · P03.11

**Tree Building · Rainwater harvesting, overflow and irrigation · 14 December 2026**

[Open the interactive water study](../../../apps/architectural-viewer/dist/index.html#water) · [Landscape](../../../apps/architectural-viewer/dist/index.html#landscape) · [Lighting](../../../apps/architectural-viewer/dist/index.html#lighting)

In the 60 mm reference storm, **all 31.40 m³ of cistern overflow stays on site**. The planted gallery holds 8.40 m³. A new lined vault holds the remaining 23.00 m³ and a return pump feeds the cistern as the 38 planting beds draw it down. This example starts with the cistern at 40% and both overflow stores empty.

![White model with collection routes and the north plant cutaway](views/P03.11-water-overview.png)

## Try three events

Open **Water** in the toolbar or press **H**. On a phone, expand **Water cycle**. Choose a view from the numbered menu or select a label in the model. Drag to orbit and scroll to zoom. Press **R** to refit the view or **Esc** to return to the building.

1. Select **Dry** and **Irrigation**. Choose RF, L01 or L02 at the top to inspect a circuit. Toggle the zone buttons under **Irrigation** to change demand. With all three enabled, one dry cycle requests about 906 L. Set the starting level to zero to see the shortfall.
2. Restore the example with the reset arrow. In **Cistern**, the 12 mm shower adds 10.87 m³. Rain hold skips the watering cycle. Select **Dome sector** to compare sheltered beds. This changes both the collection area and the watering decision.
3. Return to **Exposed decks**, select **Storm** and open **Detention**. Expand **Event balance** to compare tank overflow, water held below the planting and excess. Set **Later dry cycles** to 35 to see both overflow stores empty. The upper tank still holds 47.71 m³.
4. Set dry cycles back to zero and **Vault before rain** to 100%. The display reports 23.00 m³ uncontained. This tests occupied storage when storms arrive close together. The gallery starts empty for each event. A full gallery would further reduce capacity.

**Play flow** animates the active paths. Blue carries runoff, green feeds the drip system and amber carries diverted water. The arrows show direction. Playback repeats the selected event or recovery phase. Only the controls change the stored volumes. Event totals stay fixed during recovery. The pump note, cutaway and tank gauge show the later state.

[Roof drains](views/P03.11-water-roof.png) · [Dome sector](views/P03.11-water-dome.png) · [RF irrigation](views/P03.11-water-drip.png) · [L01](views/P03.11-water-east.png) · [L02](views/P03.11-water-flow.png) · [Phone](views/P03.11-water-phone.png)

## What the model assumes

The P01 shell is an overlay with an unresolved enclosure strategy. The viewer offers two mutually exclusive collection options. It starts on exposed decks so the ten existing outlet connections can be inspected together.

| Collection option | Horizontal catchment | Runoff fraction | Rain hold |
| --- | ---: | ---: | --- |
| Exposed decks | 1,468.37 m² | 70% | Skips a cycle at 5 mm or more when enabled |
| D01 north sector | 513.13 m² | 85% | Disabled because the dome shelters the beds |

The deck estimate integrates the outer collector bands, excludes the atrium and inner roofs, and subtracts higher plate shadows in plan. It approximates minor openings and ignores wind and tree interception. The dome option uses a 12° sector centered 8° west of north. Its horizontal projection is one thirtieth of the 140 m diameter shell. The rest of D01 is outside this study.

![Screen, first-flush diversion, cistern, pump and overflow](views/P03.11-water-tank.png)

Coordinates use EC-LOCAL metres with X east, Y north and Z up. The tank center is (−10, 27). Its 8 × 4 m internal footprint and 1.5 m usable depth give **48 m³** between Z −3.25 and −1.75 m. The separate first-flush diverter is shown as a flow-through device. Its disposal route needs confirmation. The pressure manifold distributes stored water only to the deck drip mains. The domestic supply, tree root zone and two ornamental basins have no connection to this network.

| Zone | Beds | Bed area | Storm outlets | Exposed catchment | Water per cycle |
| --- | ---: | ---: | ---: | ---: | ---: |
| RF | 16 | 98.09 m² | 4 | 538.08 m² | 294.3 L |
| L01 | 7 | 52.41 m² | 2 | 317.68 m² | 157.2 L |
| L02 | 15 | 151.36 m² | 4 | 612.61 m² | 454.1 L |

Each enabled zone requests **3 L/m²** per cycle. Insufficient water is shared in proportion to the active areas. The viewer reports unmet demand without adding mains water. Dry cycles left counts complete subsequent cycles with the same valves and no new inflow. Totals use unrounded areas.

## Event balance

Multiply the rain depth in millimetres by projected area in square metres to obtain litres. Apply the runoff fraction, then divert up to 1 L per square metre as first flush. The cistern accepts the remaining runoff up to its available capacity. Overflow enters an initially empty 6 × 4 × 1 m stone gallery with 35% assumed void space, giving **8.4 m³** of temporary storage. An amber high-level route continues from the gallery to the vault. No infiltration or pumping is credited during rain.

| Exposed decks, 40% start | Added to tank | Reused | Final tank | Held in gallery | Added to vault |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dry · 0 mm | 0.00 m³ | 906 L | 18.29 m³ | 0.00 m³ | 0.00 m³ |
| Shower · 12 mm | 10.87 m³ | 0 L | 30.07 m³ | 0.00 m³ | 0.00 m³ |
| Storm · 60 mm | 28.80 m³ | 0 L | 48.00 m³ | 8.40 m³ | 23.00 m³ |

![Section through planted cover, filter layers and gallery](views/P03.11-water-detention.png)

## Storage and recovery

The gallery center moves to (−22, 29.1) to keep its planted cover clear of the walking route. The vault center is (−16.8, 34.5). Its 10 × 6 m footprint and 1.6 m usable depth provide **96 m³** between Z −4.25 and −2.65 m. This covers the largest modeled single event with both overflow stores initially empty. At 100 mm on exposed decks and a full cistern, 92.92 m³ reaches the vault after the gallery fills.

After rain, the pump returns water only when the cistern has room. Once the first vault volume has been recovered, the gallery sump drains to the lower vault and the pump continues. At the assumed full-zone dose of 905.58 L per cycle, 34 cycles leave 0.61 m³ in the vault. The 35th clears it. These are irrigation cycles, with no assumed interval between them.

![Storage after 35 dry irrigation cycles](views/P03.11-water-recovery.png)

If occupied storage or heavier rain produces an uncontained volume, the model flags the need for emergency discharge. No off-site connection is assumed. Confirm a permitted exceedance route, return pump duty, sump isolation, backflow protection, freeboard and storage recovery time against local storm sequences. Verify access and paving loads over the existing buried cistern.

## Coordination limits

This is a concept comparison. Rain depths, runoff factors, treatment assumptions, storage and planting demand are illustrative. The diagram enlarges pipework and lifts the local deck traces above the paving. The study removes soil and selected walls to reveal equipment. It leaves the walkable building, slabs and lighting study intact.

Before sizing equipment, confirm the enclosure and collection area, rainfall record and event duration, allowable discharge, soil and groundwater conditions, water quality and treatment, actual irrigation scheduling, pump head, access and structural support. The gravity collector follows a 22.23 m radius between the perimeter pads and the basin rims. The pressure main passes below the pad allowance. All 22 route centerlines clear the modeled frame outside the slabs, the 8 m root reserve and both basin footprints. Confirm pipe clearances, slab sleeves, utilities and actual root spread before detailing. Pipe diameters, peak flow rates and drainage performance remain open.

[Recovery examples](EC-P03.11-Water-Recovery.csv) · [Water balance examples](EC-P03.11-Water-Balance.csv) · [Zone register](EC-P03.11-Water-Zones.csv) · [Route vertices](EC-P03.11-Water-Paths.csv) · [Deck connections](EC-P03.11-Deck-Water.csv)

The route register records all bends as XYZ points. Traces share collector segments. Adding their lengths would count shared runs more than once.

## Relation to the Climate layer

[Climate](../../../apps/architectural-viewer/dist/index.html#climate) advances a separate shared history. It uses the same building, geometry and solar clock, and recalculates the weather, heat, electricity and water budgets together every ten minutes. Changing this standalone study leaves the Climate history intact.
