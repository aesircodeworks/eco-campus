# Study scenes

[Home and direct paths](README.md) · [Dome study](dome.md) · [Page browser](pages.md)

## Tree Building

Use `/interior` for the occupied Levels and `/plan` for the drawing. On a phone, **Floors** selects a Level and **Rooms** selects a named Space. The selector covers 70 activity targets, a subset of the spatial inventory. **Exit Walk** restores the previous camera and Level. Compare `/stairs` and `/elevator` for vertical travel. Opening visibility reveals lower geometry only through modeled openings. The elevator stops at L03.

The Menu groups the structure, services, tree, landscape, envelope and environmental studies. Compare [systems assumptions](../systems.md) before using their exports. The P03.11 CSVs are historical results.

## Spatial exports

**Master plan** and **Terrain** identify the Site and Zones. **Campus review → Facilities** lists the 41 Facilities, their immediate Levels and nested Spaces and Subspaces. A multilevel Space appears under its base Level. The CSV includes identifiers, codes and Spatial Addresses. Handoff keeps the exterior graph keys and includes the associated Entities where available. A missing Facility association can be valid for a Site or Zone reference.

## P03.15–P11 study views

Use **Menu → Coordination** to compare the frame, inspect crossing pairs, test furniture layouts or replay the 2024 weather series. Select **Campus review** for other Facilities, change the roof and weather, or follow a journey. The arrow controls move through Facilities or ten equal intervals along the chosen route. A blocked route hides the line. Select **Systems** to compare resource assumptions. **Handoff** lets you test endpoints, gates, roles, equipment, transfers and a snapshot held in memory until you leave the view.

The CSV button exports the current study. See [the study guide](../P11.md) for the reproducible reports, assumptions and limitations.

## Stormwater · P03.14

Choose **Menu → Stormwater** or visit `/stormwater`. The white model starts at peak rain on 12 April. Use the timeline to move between ten-minute intervals. The clock shows the interval end. **First spill** selects the first affected interval and the Overflow panel gives its start. The CSV always covers all 48 hours.

- **Weather** shows the fictional MP-X01 site at 2.60° S, 60.55° W, 85 m nominal, Manaus time (UTC−04). +Y is true north. The compass follows the orbit. Gold marks the daytime sun, blue the wind origin. Dated runs drive the sun direction, with ambient light retained for inspection at night. The cutaways use studio lighting. See [station, date selection and solar calculations](../../packages/eco-campus/README.md#site-and-hourly-weather).
- **Drainage** cuts through the cistern, planted gallery, lined vault and separate first-flush chamber. Set the initial cistern and downstream occupancy, or isolate pumps. Select the vault label to follow the overflow route.
- **Overflow** shows the proposed pressure line on MP-X02. The dashed W2 footprint shows the occupied fraction in blue. Enable the trial, vary W2 occupancy and test a power loss. The route and storage are proposals. The depicted basin and terrain provide no verified receiving capacity.

## Electrical · P03.13

Choose **Menu → Electrical** or visit `/electrical`. Select **Menu → Safety** to compare the routes. The white model uses the P03.12 building option. Switching floors keeps the orbit and moves the target vertically. Use the eye to hide the diagram.

- **Circuits** opens on the L02 interior lighting at 16:00. Select a circuit and a piece of equipment or click a marker. Read from the source bus through the floor board and protection reference to the selected load. The square is the board. Solid lines show active circuits. Dashes indicate idle or unavailable loads. Select **Isolate selected circuit** to remove one branch from the study, then **Restore** to reconnect it. Isolation persists across floors and tabs.
- **Supply** plots the 144 ten-minute samples of the default P03.11 storm day. Drag solar time to compare load, photovoltaic generation, grid import, site storage and surplus. The dashed blue line connects the site plant to the selected board. **Power loss** disconnects all three ordinary sources. **Depleted** also removes emergency power.
- **Emergency** starts with the west descent. Compare the east stair, both exits at L00, the west route to P05 and the eight assistance points above L00. In **Power loss**, drag **Since transfer** to test the dedicated reserve. Try isolating RF-WEST and compare the east and west indicators. The same isolation is assumed from the instant of transfer. The passenger lift is an ordinary circuit only.
- **CSV** downloads the selected instant for all five levels, including disconnected equipment, EC-LOCAL metres, controls, ratings, protection IDs, sources and available reserve. The 534 entries include grouped allowances and strips. The export is independent of the 27 archived registers.

## Safety · P03.12

Choose **Menu → Safety** or visit `/safety`. Use **3D** or **Plan**, drag to orbit, right-drag to pan and scroll to zoom. With the model focused, use the arrow keys in 3D, +/− to zoom and Home to fit. The eye hides the projected overlay. Floor changes keep the orbit and respect reduced motion.

- **Evacuation** starts at one of the 70 recorded viewpoints. Select a floor to change the origin. From L01 through RF, **East stair** follows the original descent to E01 south or E08 north. **West stair** crosses the new bridge and descends to P05. Select a row to isolate a flight. Under **Stair availability**, remove either descent or both. The viewer offers only the remaining choice and shows no descent if both are unavailable.
- **Assisted** displays the 0.90 m approach to the turning pad beside a reserved bay. Compare the east gallery with the west lobby. Select the call point to inspect the transfer. No alarm or external call is sent.
- **Access** uses the ordinary lift through L03. Pick a circle, door rectangle or list entry to inspect it. **Lift boarding** shows an aligned car. **6 resolved** opens the changed locations. RF remains stairs-only.
- **Stairs** selects an east flight by its lower floor. Inspect the extended landing, rail offsets and 252 headroom samples per flight. The 2.10 m headroom height and 0.50 m walking and 0.90 m rolling diameters are study assumptions.
- **CSV** exports both east alternatives for each viewpoint plus 24 door and four boarding checks. The two origin rows repeat the same west and assisted distances where applicable. The export always covers both stairs regardless of the on-screen availability filter. All coordinates and distances use EC-LOCAL metres. The dashed arrival segments show the last four metres of the MP-X02 approach and the lateral transfer at the north apron.

## Terrain, rainforest and circulation · MP-X02

Visit `/terrain`. The central campus and 33 expansion footprints use the original EC-LOCAL plan. The outer terrain, planting and water levels are design studies.

- **Site layers** controls 2 m contours, upper canopy, palms and understory, seasonal water and circulation. Choose **Forest wetland** to compare low and high water against the same banks. **North approach** highlights the two proposed lanes.
- In **Journeys**, select a route. The chart shows deck height along the route and the steepest grade. Distances follow the plan. **Walk route** defaults to visitor arrival, with a 1.64 m eye height. Play or scrub to move, then drag to look around.
- **Free walk** uses WASD or the directional buttons on the connected decks. An access label describes the intended use of a path. The viewer does not enforce staff permissions or simulate traffic. **Back to route** returns to the last guided position. Press Escape or choose Orbit to leave Walk.
- After building, run `npm run test:terrain -w apps/architectural-viewer` from the repository root. The browser check opens `/terrain`, exercises desktop and mobile controls and checks links to other views.

## Expanded site · MP-X01

Visit `/expansion`. Choose **Menu → Tree building** to open the P03.11 interior. On mobile, **Places & journeys** opens the site index. Select **Eco Campus** to return home and choose **Master plan** to reopen the site.

- In **Places**, choose a zone, select a building or tap its label to inspect the footprint. Drag to orbit, right-drag to pan and scroll or pinch to zoom. **Plan** looks down with north up. Press **R** to fit the selection and **Esc** to go back.
- In **Journeys**, pick visitor arrival, the resident commute, freight or the hosted field visit. Play or scrub the path. The focus button follows its marker. The progress line is a plan projection. It can show through roofs. Lengths follow the issued centrelines and the P02 forum arc.
- Hide forest, dome, covered walks or labels independently. The camera button saves the 3D canvas without controls or path annotations.

Use `npm run test:expansion -w apps/architectural-viewer` from the root after building. The [site register](../master-plan/expansion/README.md) fixes footprint extents and movement. New building heights, cladding, planting, canopy coverage and equipment are illustrative. The new paths support visual review. The Terrain walk uses the deck network. It does not test occupied interiors.
