# Eco Campus · P03.11

**B01 · Integrated climate simulation and automated building responses · 14 December 2026**

[Climate](../../../apps/architectural-viewer/dist/index.html#climate) · [Energy](../../../apps/architectural-viewer/dist/index.html#energy) · [Water](../../../apps/architectural-viewer/dist/index.html#water) · [Lighting](../../../apps/architectural-viewer/dist/index.html#lighting) · [Landscape](../../../apps/architectural-viewer/dist/index.html#landscape) · [Tree and atrium](../../../apps/architectural-viewer/dist/index.html#tree) · [Envelope](../../../apps/architectural-viewer/dist/index.html#envelope) · [East stair](../../../apps/architectural-viewer/dist/index.html#stairs) · [West elevator](../../../apps/architectural-viewer/dist/index.html#elevator) · [Interior overview](../../../apps/architectural-viewer/dist/index.html#interior) · [Structure](../../../apps/architectural-viewer/dist/index.html#structure) · [Plan routes](../../../apps/architectural-viewer/dist/EC-P03.11-Circulation.html)

Open the Tree Building HTML in a WebGL 2 browser. Both HTML files are self-contained. P03.11 uses the P01 coordinate system, in metres, with the tree at (0, 0), X east, Y north and Z up. The original five plate elevations, offsets and atrium are preserved. The west elevator ends at L03. Only the east stair reaches the roof garden.

## Climate simulation

Open **Climate** or press **C**. Choose **Storm** to see the façade respond, then open **Storage** to inspect the cistern, gallery and vault. Select **48 h** and drag to the end of day two. The [climate guide](README.md) explains the linked simulation, assumptions and interpretation. The Energy, Water and Lighting layers retain their own controls for independent studies.

[Run comparisons](EC-P03.11-Climate-Runs.csv) · [Weather and electricity](EC-P03.11-Climate-Timeline.csv) · [Water through time](EC-P03.11-Climate-Water.csv)

## Energy study

Press **N** to open the Energy layer. Use **Airflow** to see how the wind and atrium connect the four floors. Compare **Heat** and **Façade** at each level, then choose a solar hour and follow the dome array to **Battery**. The [energy guide](Energy.md) describes the assumptions and example results.

[Hourly electricity](EC-P03.11-Energy-Hours.csv) · [Floor performance](EC-P03.11-Energy-Floors.csv) · [Transoms](EC-P03.11-Transoms.csv) · [Dome modules](EC-P03.11-PV.csv)

## Water cycle

Select **Water** or press **H** to inspect the north cistern, pressure feeds and planted detention gallery. Select **Storm** and **Overflow** to inspect the 96 m³ vault. Set **Later dry cycles** to 35 to see the reference storm water return to the cistern. Compare the exposed decks and the D01 dome sector. The [water guide](Water.md) explains the design assumptions.

[Drawdown examples](EC-P03.11-Water-Recovery.csv) · [Water balance](EC-P03.11-Water-Balance.csv) · [Zone register](EC-P03.11-Water-Zones.csv) · [Flow path vertices](EC-P03.11-Water-Paths.csv)

## Lighting study

[Daylight and lighting controls](Lighting.md) · [Fixture locations](EC-P03.11-Lighting.csv) · [Solar directions](EC-P03.11-Sun-Path.csv)

Select the sun icon or press **L** to explore the light at a fixed viewpoint. Compare the **Day**, **Dusk** and **Night** presets. **Studio** restores the original white model. The Lighting link starts at 08:30 on the equinox for an illustrative site at 23.5° south.

## Explore the landscape

Press **G** to open Landscape. Select RF to see the roof garden. The tree is cut just above the deck so you can see the entire garden. Press **T** for the full canopy and **G** to return to Landscape. On a phone, tap the **Landscape** panel at the upper left to reveal the controls.

![Roof garden surrounding the tree opening, with the east stair and four lookouts](views/P03.11-roof-garden.png)

1. Choose **RF**, **L01** or **L02**. Try **Orbit** to see the furniture and planting, then **Plan** to check distances and connections.
2. Select a bed on the model or use **All areas** to find any bed, lookout, table area, terrace door or storm outlet on this level. Each bed shows its footprint, any integrated bench length and its storm outlet. **R** fits the full deck.
3. Toggle **Vegetation**, **Planting beds** and **Furniture** to inspect the paving and see how people move between beds. Hiding the beds also hides their plants. Turning vegetation on brings the beds back.
4. Select **Walk here** to see the area at eye level with the physical layers restored. For a terrace door, you start inside the building facing the threshold. To walk up to RF, ride to L03 and take the east stair.

[Roof island](views/P03.11-island.png) · [Garden table](views/P03.11-garden-bay.png) · [Lookout at eye level](views/P03.11-lookout-walk.png) · [Phone controls](views/P03.11-deck-menu.png)

## Outdoor spaces

| Deck | Elevation | Beds | Bed footprint | Benches | Curved seating | Storm outlets |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| RF · Roof garden | +20 m | 16 | 98.09 m² | 10 | 35.53 m | 4 |
| L01 · Coworking terrace | +5 m | 7 | 52.41 m² | 6 | 24.64 m | 2 |
| L02 · Review terraces | +10 m | 15 | 151.36 m² | 9 | 41.82 m | 4 |
| **Total** | | **38** | **301.86 m²** | **25** | **101.99 m** | **10** |

**RF** has four planted islands and twelve perimeter beds. Four openings in the planting frame views to the cardinal directions. The garden alternates gathering tables and quieter seats facing the tree. Two tables moved 0.35 m toward the outer edge to keep the 1.20 m plan routes open at bays 1 and 11.

**L01** has five work tables along the east crescent. **L02** has five outdoor review areas, including two tables with study models. Each level has three sliding doors to the terraces. The original 70 destinations and their camera positions are retained across the building.

![Coworking terrace with edge planting and outdoor tables](views/P03.11-east-deck.png)

[Work tables](views/P03.11-east-tables.png) · [L02 terraces](views/P03.11-review-deck.png) · [Outdoor critique table](views/P03.11-review-table.png) · [Review walk](views/P03.11-review-walk.png) · [Planting and bench register](EC-P03.11-Landscape.csv)

## Follow the water

In **Landscape → Plan**, enable **Drainage**. The blue arrows run from the 38 bed drains, 20 paving inlets and six terrace thresholds to perimeter collectors. The proposed collector fall is 0.5% (5 mm per metre). Branch falls vary. Select a labeled outlet to see how many beds feed it.

![Roof stormwater collectors and outlets in plan](views/P03.11-roof-water.png)

Enable **Drip irrigation** to trace the separate green supply on each deck. One lateral per bed runs below the walk and rises inside the planter. The overlays bring the buried routes into view. The [drainage and irrigation register](EC-P03.11-Deck-Water.csv) gives model coordinates, plan lengths and proposed falls.

[Combined roof diagram](views/P03.11-roof-drip.png) · [Outlet detail](views/P03.11-outlet.png) · [Terrace drainage](views/P03.11-terrace-water.png)

The Water layer continues from the ten storm outlets and three supply points. Structural slabs and service shafts remain unchanged. Downpipe support, outfall, hydraulic sizing, deck build-up and waterproofing need further design. Check saturated loads, soil depths, species and mature growth before detailing the planting.

## Explore the tree

Press **T** to open **Tree & atrium**. Drag to orbit, Shift-drag to pan and scroll to zoom. On a phone, tap the upper-left panel to choose a view. You can also open the study from **Envelope → Tree & atrium** or by selecting T01 in Campus.

![The central tree and planted base in the white model](views/P03.11-tree.png)

- **Whole tree** fits the 36 m tree and restores its layers. Press R to return to this view.
- **Crown** frames the upper canopy. Turn off **Foliage** to follow the forks from the main limbs to the twigs.
- **Atrium garden** cuts the trunk at the L01 datum, 5 m above the ground. Orbit the planted bed to see the gravel band, outcrops, ferns, broad leaves and grasses.
- **Exposed roots** removes the understory. Switch **Buttress roots** on and off to see where the flares meet the trunk. The two base views use the same cut.
- **Walk by the garden** puts you beside the L00 south railing, facing the trunk. Drag upward to follow the tree through the floors. **View in building** restores the exterior with the tree visible.

[Branches exposed](views/P03.11-branches.png) · [Crown with foliage](views/P03.11-crown.png) · [Root detail](views/P03.11-roots.png) · [Phone controls](views/P03.11-garden-menu.png)

![Ground-floor planting, shown with the trunk cut at L01](views/P03.11-atrium.png)

## Tree geometry

One set of geometry runs through all five plate openings. The sections in Interior and Plan share their vertices with the full tree. The look-through view continues those surfaces through the atrium. The tree study switches only affect that study. Use **Vegetation** in the building or **Central tree** in Envelope to change their respective views.

The trunk divides into eight main limbs around a central leader. Twelve exposed buttresses have smaller branching roots. The canopy has 34,560 individually folded leaves. The geometry uses fixed random seeds and a small set of merged meshes. All dimensions below are model measurements. See the [T01 geometry register](EC-P03.11-Tree.csv) for bounds by component and floor.

| Feature | Maximum radius | Reference radius | Radial margin |
| --- | ---: | ---: | ---: |
| Roots | 7.21 m | 8.00 m | 0.79 m |
| Understory | 7.73 m | 8.00 m | 0.27 m |
| Trunk and limbs from the roof at +20 m to the crown at +22 m | 6.17 m | 8.00 m | 1.83 m |
| Foliage up to +36 m | 15.72 m | 16.00 m | 0.28 m |

The margin is the reference radius minus the largest modeled distance from the tree axis. The structure study retains the 8 m root reserve. The tree and planting are a sculptural concept. Species selection, growth, below-ground root extent, soil volume, water management and long-term clearances require separate review.

![The planted base from the south railing at ground level](views/P03.11-garden-walk.png)

![The full glazed Tree Building with its original floor offsets and roof garden](views/P03.11-exterior.png)

## Explore the envelope

Choose **Envelope**. Drag to orbit the building and scroll to zoom. On a phone, expand the Envelope panel at the upper left. Choose **Cutaway** to remove the near side as you orbit. Switch the glazing, frames and mullions, sunshades, or central tree on and off to study their relationship. Choose **Interior** to review one floor. Press **F** outside Walk to return to the Envelope view.

Four glazed storeys follow the overlap between each floor and the slab above. Each ring has 96 straight bays that approximate the curve. Of the 384 bays, 364 have fixed glazing and 20 form the eight exterior door sets. The paired projecting shades vary in depth around the perimeter. Both ground entrances have suspended glass canopies. See the [envelope schedule](EC-P03.11-Envelope.csv) for lengths and bay counts.

[Cutaway without the tree](views/P03.11-cutaway.png) · [North canopy](views/P03.11-north.png) · [Phone controls](views/P03.11-menu-phone.png)

## Operate the doors

1. Pick a door on the model, select **South entrance** or **North entrance**, or choose one of the six **Terrace doors**. The camera moves to that opening. Selecting a door restores its glazing and frames.
2. Click the doors again in the detail view, or use **Open doors** and **Close doors**. The panels can reverse mid-travel. The detail card shows the full opening width and height.
3. Choose **Walk here**. Ground entrances start outside on the approach. Terrace doors start inside, facing out. Move forward with W or the touch pad. Exterior doors respond from either side, stay open while you pass, then close. A closed door blocks movement.
4. For the 16 existing restroom, storage and service doors, choose **Interior → Support rooms** and select a room. Use its room door button, or press **E** or tap the prompt near the doorway in Walk. These doors start open and wait for manual operation. The model prevents closing on the viewer.

| Floor | Location | Operation | Nominal width × height |
| --- | --- | --- | --- |
| L00 | E01 south and E08 north | Paired sliding leaves | 2.60 × 2.80 m |
| L01 | D11 east, D12 north and D13 south | Four telescoping leaves | 1.52, 1.60 and 1.78 × 2.45 m |
| L02 | D21 northwest, D22 southwest and D23 southeast | Four telescoping leaves | 1.26 × 2.45 m |
| L00–L03 | Four support rooms per floor | Manual telescoping leaves | 1.32 × 2.34 m |

![Open south entrance at the tree gallery](views/P03.11-south-open.png)

[Door schedule and coordinates](EC-P03.11-Doors.csv) · [South approach in Walk](views/P03.11-approach.png) · [L01 recess](views/P03.11-D13.png) · [L02 review terrace](views/P03.11-D22.png)

**Coordination changes.** The P01 path thresholds remain at (0, −22) and (0, 22) m. The doors sit on the recessed façade, near Y = ±20.52 m. At L01, D13 moves 1.25 m inward between glazed returns to give the landing more depth. At L02, the review-room presentation wall ends 1.30 m earlier and the conference setting moves 0.35 m away from the D22 approach. The floor outlines, supports, shafts and all 70 destination positions stay fixed. The door sizes and shading projections are proposed dimensions for the white model. Hardware, drainage, weather seals and solar performance remain design work.

## Take the stairs

Choose **Walk up** or **Walk down** to travel one storey. Pause on the half landing or select **Free walk** to take over on any tread. Use WASD or the touch pad to move, then drag to look. The south end of the stair leads up, the north end leads down. To continue up another storey, the next guided walk starts at that storey's south approach. It skips the walk around the gallery between the two ends.

**Stairs** returns to the orbit detail on the selected floor. A short section of the next plate shows the upper landing in this view. Close the detail or press R to see the whole floor around the tree. Floor changes preserve the current orbit and scale. Structure and Services remain separate studies.

![At the half landing between L00 and L01](views/P03.11-landing.png)

The four 5 m climbs have two runs of 14 risers each. The wide tread now falls on riser 14. It runs 1.31 m along the 9.41 m centerline. The stair follows the original 2.10 m wide sector between radii 8.36 and 10.46 m. The handrails project into that width. The model includes closed risers, contrasting nosings, a curved underside, paired handrails, pickets, glazed guards, a return across the south end at RF and dotted bands at floor approaches.

## Look through openings

In Interior or Plan on L01 through RF, turn on **Look through openings** in the Tree building sidebar. Look through the tree atrium to the planted base or down the stairwell toward the landing below. The slab stays opaque and the rooms below stay hidden. In Walk, the openings are always visible.

The setting follows changes of floor and pauses on L00, inside the elevator and in other studies. Switch it off to restore the original floor view. For a close look at the last flight, select RF, choose **Stairs** and enable the switch.

![Tree and descending stair seen from the roof garden](views/P03.11-roof-below.png)

[Top view of both openings](views/P03.11-roof-openings.png) · [Descending stair detail](views/P03.11-stair-below.png)

## Ride the elevator

1. Select L00, L01, L02 or L03 and choose **Elevator**. The camera moves to the west lobby and calls the car. In Walk, the nearby **Call elevator** button or E also works.
2. When the doors open, choose **Enter car**, then press a floor button on the car wall or the bottom panel. Selecting a destination directly from the lobby combines boarding and travel.
3. Look through the door windows as the car travels. Only the doors at the car's stop open with it. At arrival, choose **Walk out** or select another stop.
4. Esc or changing views ends the guided sequence. An interrupted ride returns to the last completed stop. To continue to the roof garden, leave the car on L03, then select **Stairs → Walk up**. In Walk, selecting RF from L03 also starts the stair climb. The reverse trip descends by stair.
5. In Interior or Plan, you can still select RF directly to inspect the garden.

![Elevator lobby and open car](views/P03.11-lobby.png)

![The floor indicator and car controls in use](views/P03.11-ride.png)

The single-visitor simulation uses the existing 2.36 × 2.68 m shaft at (−12, 0) with east-facing doors. Boarding, departure, travel, stopping and exit share the car and door animation clock. The speeds and timing are for viewing. In Exploded, the car is hidden so it cannot span the artificial display gaps.

![Roof garden with the former elevator opening closed](views/P03.11-roof.png)

![The route between the elevator and stair on L03](views/P03.11-roof-transfer.png)

## Review items

- **Roof and tree.** The shaft walls finish at the underside of the roof slab, +19.57 m. The continuous slab closes the former 2.36 × 2.68 m opening at +20.00 m, restoring 6.32 m² of walkable area. There is no elevator enclosure in the reserved crown volume. RF has no step-free route in this concept.
- **Clearances.** The [route results](EC-P03.11-Route-Checks.csv) cover horizontal paths to the stair and elevator approaches. All 768 cases link on the 25 mm grid with sliding panels fully open. For garden destinations, the elevator option includes a walk across L03 and the final stair climb. The circle tests cover the horizontal portions only. Four telescoping leaves at the landing and four on the car provide a 1.24 m nominal opening. A separate test samples the middle 1.20 m of each open doorway at three heights. Boarding maneuvers, turning space and stair use remain outside the plan circle test.
- **Design scope.** The model is for spatial review. Elevator equipment, pit, overrun, drive and controls need specialist design. No construction, accessibility, egress, headroom or structural approval is implied. Review stair geometry, support, guard details and landings with the design team.

## Registers and verification

[Vertical dimensions](EC-P03.11-Vertical.csv) · [Floors](EC-P03.11-Floors.csv) · [Spaces](EC-P03.11-Spaces.csv) · [Support rooms](EC-P03.11-Support.csv) · [Frame](EC-P03.11-Structure.csv) · [Projections](EC-P03.11-Projections.csv) · [Services](EC-P03.11-Services.csv) · [Service shafts](EC-P03.11-Shafts.csv)

The 96 automated tests cover climate histories, automation, replay, heat transfer, water and power balances, transom placement, heat gains, air exchange, panel placement, hourly electricity balances, vault allocation and recovery, event water conservation, catchment geometry, supply continuity, zone controls, the solar clock, seasonal directions, fixture layout, electric light, section shadows, bed clearances, outdoor viewpoints, layer visibility, drainage continuity, drip connections, tree dimensions, continuity at the floor and crown junctions, planting visibility, the L00 garden viewpoint, exterior door travel in both directions, all 16 room doors, layer visibility, all 112 treads, all 12 ordered elevator trips, rejection of RF calls and destinations, door pairing, camera positions, the roof surface, opening geometry and floor isolation. Browser tests exercise the Landscape controls on desktop and phone, inspect beds and outlets, switch decks and enter Walk. They compare roof plan pixels with the switch on and off. They also cover desktop and phone layouts, physical car buttons, returning to Walk, repeated rides and cancellation. The separate [P03.10 checksum manifest](P03.10-frozen.sha256) covers 456 files from the frozen milestone, including source, tests, build, review outputs and ZIP. Verify it from the original Eco Campus workspace with `shasum -a 256 -c P03.11/P03.10-frozen.sha256`.

Use the [workspace instructions](../../../README.md) to build and verify this version.
