# Eco Campus architectural viewer

This private Vite application consumes the compiled `@aesircodeworks/eco-campus` workspace through its public imports. The application owns the canvas, lighting setup, camera, input, floor transitions, panels, study overlays, exports and playback controls.

From the repository root, run `npm ci` and `npm run dev`. Use a second terminal with `npm run watch:package` when changing library source. Run `npm run build` followed by `npm run preview` to test the production app. See [hosting instructions](../../README.md#serve-the-viewer) for direct links and refreshes.

## Viewer Capability, Page and Page Address v1

The [frozen contract](contracts/v1.md) covers VP-01–VP-07 and four JSON Schemas. All 388 Pages have direct URLs alongside the 29 original paths. The menu still opens the original scenes. Serve `/e/*` through the same HTML entry point, preserving the query string.

- Short Form opens the current Default View. For example, `/e/ECO-LVL-000003` requests Tree Building Level 2 in Isometric SE.
- Exact Form supplies a complete View. For example, `/e/ECO-LVL-000003?v=1&cutElevationM=11.2&form=cut&framing=%7B%22mode%22%3A%22fit%22%7D&kind=plan&upAzimuthDeg=0&visualStyle=whiteModel` requests a Cut Plan at 11.2 m.
- [The register](src/pages/register.ts) derives immediate relationships from the Spatial Address. [The resolver](src/pages/resolver.ts) accepts URLs or structured Page Addresses and evaluates the frozen View stages. Equivalent inputs replace the current history entry. Invalid inputs remain visible for diagnosis.
- Short Form opens Isometric SE. Exact Form identifies the requested View, including its Representation and any saved angles. If validation or rendering fails, the viewer shows the result without substituting a different View. Opening a Walkthrough sets a starting position and waits for input.

### Browsing Pages

On Home, choose **Explore all Pages** to open the Site. Each Page lists its immediate children. Follow the names and Reference Codes from Site through Zone, Facility, Level and Space to Subspace. The list disappears when a Page has no children.

- **Mobile** — Tap or swipe the sheet handle to expand or collapse it. Tap the parent name to go up one Rank.
- **Desktop** — Use the arrows to page through the Level strip or the down chevron to show all children. The strip follows the current Rank. With an entry focused, use arrow keys, Home or End. Select an ancestor to return to its Page.
- **Both** — The tag button toggles clickable labels anchored to the model. Search matches names and Reference Codes across all 388 Pages. Escape or the × button closes Search. Follow the Eco Campus mark to the Site, then select it again to return Home.

### Choosing a Representation

Open **Choose representation** (the layers icon beside the Page name). Each choice stays on the same Page. On a Level, **Switch Level** lists other Levels with a matching choice. Axonometric Views keep the observer angles. Walkthroughs start at the selected Level’s own Navigation Reference.

| Page | Choices |
| --- | --- |
| All 388 Pages | Axonometric, initially Isometric SE, and a north-up Surface Plan |
| Tree Building and Circular Forum Facilities | Also Exploded, with 8 m of additional separation per Level |
| Immersive Dome Facility | Also an entrance-down Surface Plan and three fixed Perspective Views at Entry, Seat and Path |
| Five Tree Building Levels | Also a Walkthrough on each Level, including the roof garden |
| Tree Building Level 2 | Also a Cut Plan at EC-LOCAL Elevation 11.2 m, 1.2 m above the Level |

Drag to orbit an Axonometric or Exploded View. Drag a Plan to pan. Use two fingers or Shift-drag to pan, and pinch, scroll or press the zoom buttons to zoom. With the canvas focused, use the arrow keys to rotate or pan, WASD to pan, and + or − to zoom. **Reset view** or Home restores the starting camera for the selected Representation. Fixed Perspective Views use their registered viewpoints and field of view.

In a Walkthrough, drag or use the arrow keys to look around. Hold the direction buttons or use WASD to move. The [viewer visit](src/pages/walk.ts) uses the pedestrian body, the hosted Actor Role, dry conditions and no Individual Grants. Movement checks the live mesh, open passages and collision geometry on the current Level. Use **Switch Level** to start on another Level. **Reset view** returns to the start.

Changing the Representation or Level creates a history entry. Finishing an orbit updates the angles in the current Page Address. Pan, zoom and movement during a Walkthrough are temporary. Sharing a Walkthrough opens its registered start.

### Geometry and verification

Follow the Immersive Dome from Site to Subspace using these Page Addresses.

| Rank | URL path |
| --- | --- |
| Site | `/e/ECO-SIT-000001` |
| Zone | `/e/ECO-ZON-000001` |
| Facility | `/e/ECO-FAC-000007` |
| Level | `/e/ECO-LVL-000012` |
| Space | `/e/ECO-SPC-000090` |
| Subspace | `/e/ECO-SUB-000049` |

[Geometry resolution](src/pages/geometry.ts) follows the Spatial Address on each mesh or its nearest tagged ancestor. The five Tree Building Level Views also isolate the physical plate so a Space that Spans Levels cannot bring its upper flights into a lower Level View. Opening that Space directly shows its full geometry. [Framing](src/pages/isometric.ts) fits the visible triangles, including instances, to the available canvas at the selected angles. [Display geometry](src/pages/presentation.ts) keeps Exploded offsets and Cut Plan intersections separate from the physical model. The white model redraws on resize and WebGL restoration.

From the repository root after `npm ci`, run the following checks. The WebGL audit uses one headless Chrome instance. Set `CHROMIUM_PATH` to use a specific executable.

```sh
npm run build:package
npm run test:viewer-contracts
npm run test:isometric -w apps/architectural-viewer
npm test -w apps/architectural-viewer
npm run build:viewer
```

The [independent inventory](../../scripts/verification/viewer/inventory.mjs) supplies 788 planned Capability Rules. The [audit](tests/verify-renderer.mjs) renders all 788 Views and one alternate angle for each of the 390 variable-angle rules. It checks the camera type and measures foreground pixels for each frame. The [verification record](verification/isometric.json) covers those rules and their declared variable parameters. Viewer source, configuration, contracts, lockfile and compiled model changes can invalidate the [build stamp](scripts/page-release.ts). The model revision hashes the compiled JavaScript for current package sources and the JSON files they import or re-export. Outputs left behind by removed modules or imports do not affect it. When the stamp is stale, the resolver reports unverified. After an intentional change, rebuild the package and run `npm run test:isometric -w apps/architectural-viewer -- --record`. Review the updated record, rerun the tests and rebuild or restart Vite. The Chromium job on GitHub Actions repeats the audit from a clean checkout and compares the generated record with the committed one.

The browser suite checks direct loads, reloads, Back and Forward, [camera controls and the Representation picker](tests/view-controls.mjs) at mobile and desktop widths. Run `npm run --silent inspect:viewer-contracts -- ./release/viewer-v1` to regenerate the Page map and planned rules in a new directory. Those generated rules alone provide no evidence of rendering support.

## Routes

The menu has 20 destinations. Each path works from the address bar and in shared links.

| Group | Paths |
| --- | --- |
| Places | `/` (Home), `/campus`, `/interior`, `/dome`, `/expansion`, `/terrain` |
| Building and site studies | `/climate`, `/energy`, `/water`, `/lighting`, `/landscape`, `/envelope`, `/tree`, `/structure`, `/services` |
| Engineering studies | `/safety`, `/stormwater`, `/electrical` |
| Reviews | `/coordination`, `/campus-review` |

The tree building also supports `/walk`, `/plan`, `/exploded`, `/stairs` and `/elevator`. Review tabs have direct paths at `/occupancy`, `/annual`, `/building-review` and `/handoff`. For archived milestone guides, use the view name as a path. For example, the P11 handoff is at `/handoff`.

## Site and Zone identities

**Master plan** and **Terrain** show the Site code and the eight Zone reference codes. Selecting a Zone uses its UUID. The original MP-X01 keys still locate its geometry. **Campus review → Facilities** shows each Facility’s parent Zone and Site. The CSV includes both parent UUIDs, their codes and the complete spatial address as a JSON array. The Handoff export identifies the Site and any associated Zone separately from the stop key.

## Facility identities

**Campus review → Facilities** lists all 41 Facilities by reference code and name. Selection uses each Facility’s permanent UUIDv7. The CSV download includes `identifier`, `referenceCode` and `legacyKey`. The Handoff export keeps all 97 stop keys and includes the related Facility identifier and reference code where applicable.

## Level identities

**Campus review → Facilities** lists each child Level with its reference code and local design elevation. The Facilities CSV includes `levelIdentifiers` and `levelReferenceCodes` as matching JSON arrays. The Handoff CSV includes `levelIdentifier` and `levelReferenceCode` when a stop belongs to a Level. Five stops have no assigned Facility and leave these fields empty.

**Tree Building → Floors** shows each Level code with its programme, drawing key and elevation. Selection uses the Level UUID. The four lift stops and stairs-only Roof Level keep their original behaviour.

## Spaces and Subspaces

Expand a Level in **Campus review → Facilities** to inspect its Spaces and nested Subspaces. A multilevel Space appears under its base Level with the Levels it spans. The Facilities CSV includes matching arrays of UUIDs and codes for both ranks. The Handoff CSV identifies directly associated Spaces and Subspaces where an existing stop provides access.

The Tree Building room selector uses the 70 original drawing targets. Selection passes a Space UUID to the viewer, and the inspector shows its reference code. The inventory also includes circulation, planted beds and shafts that have no selectable room marker.

## P12 · Immersive Dome

Open `/dome` or select **Facilities → ECO-FAC-000007 · Immersive Dome → Explore the immersive dome** in Campus review. The plan puts E07 at the bottom. The shared package retains the P01 site coordinates.

- **Garden** shows eight planted beds around the auditorium. Switch between 12 seats and an open floor. Both layouts keep the 4.5 m presentation floor and the approach from E07 clear.
- **Presentation** starts *Flying rivers*. From 3D it opens the entrance view. In Plan or Inside it preserves the current viewpoint. Play, pause or replay the illustrated water cycle. Reduced motion starts paused.
- **3D** offers a cutaway and full shell. **Plan** hides the canopy. **Inside** offers the entrance, an audience seat or the garden path. Drag to look around. With the canvas focused use the arrow keys, +, − and Home.
- In **Campus review → Routes**, choose **Hosted dome visit** for the journey from the Arrival Pavilion to the center of the Immersive Dome.
- **Access** opens the P12.1 drawing. Compare **Seated** and **Open floor** in Plan or 3D. E1 is the mobility-device position and E2 is the companion. Both count toward the 12 guests. Changeover tracks the 12 upright chairs through five steps. Use the arrows in reverse to restore the banks. The occupied plans are a removable study layer. The two original studies retain the original furniture switch.
- Select a bank, display, the centre, garden loop or E1 docking. Green shows the swept route and amber marks the nearest physical constraint. The blue dashed circle shows the 1.60 m turn. E1 can turn in place beside E2. **Full route table** exports both directions with Dome-local XY and exterior EC-LOCAL XYZ coordinates. Interrupting playback through **Access** selects the return route.
- **E07 unavailable** suspends admission and shows the evacuation route between displays 4 and 5, through the opposite opening at (44, 33, 0). Its 2.40 m walk bypasses P12 and joins P05 at (28.191, 10.261, 0). From there the two routes share the existing return network. **Both exits unavailable** blocks every leg. The outbound walk is specific to the Dome study. It adds no ordinary two-way connections, registered stops or new spatial identities. In `domeApproach`, the exit-only spans have null register indices.

The model probe is 0.90 m wide and 2.05 m high. E1 uses the full 1.60 m disc throughout travel to enclose a 0.90 × 1.30 m rectangle at every orientation. The measured clear diameter at E1 is 1.893 m seated and 2.097 m on the open floor. The Dome sweep uses physical geometry above 20 mm and separate occupied envelopes. T1 follows one sloping plane and meets the level T2 spur via a transition. Paving trim stops at the thresholds. The exterior check sweeps for protrusions and separately samples the supporting surface on five lines across 1.60 m at intervals up to 50 mm. A missing floor or grade deviation of 1 mm fails the check. These geometric checks leave occupancy, emergency hardware, lighting and evacuation capacity for specialist review.

### P12.2 · Seating and changeover

Open **Access → Changeover → Rehearse all 12 chair moves**. The full rehearsal begins with 12 empty chairs. The first move parks E1 for the occupied accessible arrangement. Play, pause, scrub or select a chair to inspect its pivot. **Base** shows the mechanism in 3D. **Restore** follows the same route in reverse. Returning to Changeover shows the last complete row, with E1 reserved for the mobility device.

Each pedestal carries four ball rollers and four locking pads with 35 mm of travel. No tracks or fixings remain on the floor. The plan shows the full 1.66 × 0.86 m moving envelope, a conservative square for the pivot and the handler’s walk to and from E07. The CSV includes both move orders and rack centre coordinates in Dome-local metres. Its clearances are lower bounds from oriented rectangles and the inscribed radius of the 96-sided garden path. The 12 racks travel 102.36 m each way excluding rotation. Storage occupies 9.72 m² with a reserved height of 1.23 m.

The design uses manual racks to preserve the slab and allow recovery of individual chairs. **Manual or retractable?** compares staffing, storage, drive power, recovery and estimated time with two powered banks. Playback is accelerated. The handling rate, spotter placement, 40 mm minimum gap between racks, steering, stability, lock and 8 mm disc edge need a physical trial. These are unoccupied geometric checks.

### P12.3 · Presentation, light and sound

Open **Presentation → Sightlines, light & sound** for the first frame of *Flying rivers*. Choose **Plan** for the ray paths, **Equipment** for the service plan, or cut the model through E07 or both seating banks. The sections project the selected rays onto the drawing, including points outside the cut plane. **Inside** places the camera at the selected eye. **Presentation** returns to playback.

- Compare the twelve seats, accessible arrangement and standing floor. Each includes two hosts. The latter two keep E1 and E2 together. The visibility CSV records four shell and five floor samples per observer. Eye and projector rays are separate finite segments. The virtual shell radius is 9.68 m and the floor image radius is 2.19 m. Coordinates are Dome-local metres, Z up, E07 at negative Y.
- Each of the 168 shell paths has a clear sightline and a clear beam. The hosts shadow both bank samples in all three layouts. E4 and H1 together shadow the upper river on the standing floor. Keep essential content on the shell. Unobstructed samples do not establish whole-image visibility.
- The equipment CSV gives the centres, dimensions, orientation, mounting references, feeds and nominal aims. Six rib-mounted arms bring equipment over the walk. Close the walk for lift access, isolate power and check outreach over the planting. Carry heat back to the six return points. Size extraction and verify isolation of fan noise before specifying equipment.
- Daylight, presentation, cleaning and power loss use illustrative light levels. Backup markers remain on. Glare candidates use a 30° field around the selected sightline, the studio daylight direction and nominal source cones. The speaker check counts direct paths within a 45° half-angle and estimates an ideal first floor reflection for the nearest clear speaker. Check shell focusing and the absorber strips below the image with acoustic modelling.

Photometry, speech intelligibility, thermal performance and emergency lighting need specialist verification. Trial the optics, host blocking, blackout, planting clearance and servicing at full scale. The study adds a removable rig to the isolated Dome. It leaves the registered model and Page Views unchanged.

### P12.4 · Permanent planting and water

Open **Garden → Planting & water**. The study starts at Botanical Display 6. Pick a number on the plan or choose a display. **Inside** looks out from the walk. **3D** shows the selected tool reach. **Bed section** and **E07 detail** are schematics. **Pipes** shows the actual routes in plan. The three CSV exports list the eight linked Subspaces, 120 component checks and 24 routes in Dome-local metres.

The existing triangles define **Current**. **Mature** increases foliage spread by 10%, plant height above the medium by 4% and trunk diameter by 20%. **Pruned** keeps the wider trunks, restores current height and limits spread to 3% above current. These are study assumptions. Plant groups, root allowances and light hours await horticultural review.

- Display 6 has 92 mm to the path today and 19 mm at maturity. Display 3 narrows to 10 mm and Display 1 touches arm R6. The pruned case keeps at least 70 mm clear with no equipment contact. Close the service frontage before extending the tool at 1.45 m. The tool check covers the deployed pole and head. Operator movement and handling need a physical trial.
- Checks cover projected triangles against the complete 96-sided walk and both opening strips. The shell gap uses the inscribed sphere of the physical canopy. The image check bounds the tessellated cap, measures the floor disc and traces the P12.3 sample paths. The equipment check uses the scheduled equipment boxes. These geometric bounds are separate from photometric and acoustic performance.
- The 320 mm root medium and 80 mm drainage layer sit in a lined bed. Supply, gravity return and an independent overflow follow each half-ring to E07. Green identifies supply, blue recovery and amber overflow. The selected active route is solid. Drip isolation and cleanouts are local to each display.
- The containment trial assumes one 3 mm dose with zero uptake and no retention. The bypass case starts at the overflow lip. Each side can direct its full 121.05 L trial to a separate 180 L recovery sump or 180 L reserve cell. The model closes supply for unavailable storage. Verify hydraulic capacity, backflow protection, controls and liner integrity before operation. Campus feed and pump-out are pending. P12.5 owns the operating balance.

### Dome checks

From the workspace root, run the following checks individually. The exterior check compares the full campus model with the viewer's measured profile. Use `--record` on the second command to update it after reviewing model changes. The browser check uses an existing production build or a local `VIEWER_URL`.

```sh
node --import tsx --test --test-concurrency=1 packages/eco-campus/tests/dome*.test.ts
node --import tsx scripts/verification/dome-approach.ts
node apps/architectural-viewer/tests/dome-access.mjs
```

The projected sky and floor are procedural illustrations. The concept allows for 12 guests and two hosts. Seating changeover hardware, egress, acoustic performance, light levels and the garden water and power loads still need review. P11 remains available at its frozen tag.

## P03.15–P11 study views

Use **Menu → Coordination** to compare the frame, inspect crossing pairs, test furniture layouts or replay the 2024 weather series. Select **Campus review** for other Facilities, change the roof and weather, or follow a journey. The arrow controls move through Facilities or ten equal intervals along the chosen route. A blocked route hides the line. Select **Systems** to compare resource assumptions. **Handoff** lets you test endpoints, gates, roles, equipment, transfers and a snapshot held in memory until you leave the view.

The CSV button exports the current study. See [the study guide](../../docs/P11.md) for the reproducible reports, assumptions and limitations.

## Home

Open `/` for a live overview. Drag to orbit the model, toggle the dome or select **Explore central campus** to inspect places. **Tree building**, **Master plan** and **Terrain** open their respective views. **Menu** lists all five places and fourteen studies. Choose **Floors** to change levels and **Rooms** to locate spaces on a phone. **Exit Walk** restores your previous camera and floor. The **Eco Campus** wordmark returns home from any destination.

## Viewer architecture

All 20 destinations use the React root in `src/main.tsx`. React Router selects a scene by path and loads the corresponding module on demand. Browser Back and Forward restore the corresponding view and floor. Camera gestures and timeline changes stay local.

- React owns the header, sheets, controls, study panels, and SVG overlays. `src/components/ui` contains the shared shadcn/ui primitives. Tailwind scans all TSX files. The stylesheets in `src/styles` and the study folders handle the canvas, projected labels and study-specific layouts.
- `src/components/Controls.tsx` connects React to the active scene. Each scene gets a fresh store. A control subscribes only to its own state, so updating a timeline leaves the rest of the sidebar alone. `src/components/Study.tsx` shares the study header, board, camera tools and marker actions.
- Three.js renders the model and handles cameras, picking, geometry and lighting. Building views share one scene to preserve the camera and floor. Leaving the building or switching to a different study scene releases the previous scene, listeners and animation loop.

Run `npm run test:navigation -w apps/architectural-viewer` from the repository root after building. The browser tests start a temporary Vite preview server. Set `CHROMIUM_PATH` for a local browser executable or `VIEWER_URL` to target an existing server.

## Stormwater · P03.14

Choose **Menu → Stormwater** or visit `/stormwater`. The white model starts at peak rain on 12 April. Use the timeline to move between ten-minute intervals. The clock shows the interval end. **First spill** selects the first affected interval and the Overflow panel gives its start. The CSV always covers all 48 hours.

- **Weather** shows the fictional MP-X01 site at 2.60° S, 60.55° W, 85 m nominal, Manaus time (UTC−04). +Y is true north. The compass follows the orbit. Gold marks the daytime sun, blue the wind origin. Dated runs drive the sun direction, with ambient light retained for inspection at night. The cutaways use studio lighting. See [station, date selection and solar calculations](../../packages/eco-campus/README.md#site-and-hourly-weather).
- **Drainage** cuts through the cistern, planted gallery, lined vault and separate first-flush chamber. Set the initial cistern and downstream occupancy, or isolate pumps. Select the vault label to follow the overflow route.
- **Overflow** shows the proposed pressure line on MP-X02. The dashed W2 footprint shows the occupied fraction in blue. Enable the trial, vary W2 occupancy and test a power loss. The route and storage are proposals. The depicted basin and terrain provide no verified receiving capacity.

### Catchments and storage

Vented D01 assumes low inlets and high vents open. Rain reaches 1,468.37 m² of exposed terraces after subtracting overlapping plates, with 70% runoff. Closed D01 shelters the decks and blocks those openings. Only a 12° sector (513.13 m² projected, 85% runoff) connects to the plant in this comparison. The rest of the dome needs a separate drainage strategy. The viewer makes no airflow or whole-shell performance claim.

The first 1 mm of runoff per event goes to a proposed 5 m³ chamber at the existing diversion endpoint. Six dry hours reset the diversion. The chamber stays isolated across both days and any excess counts as uncontained. Harvest passes through the 48 m³ cistern, 8.4 m³ effective gallery and 96 m³ vault in order. Recovery during dry intervals returns up to 1.5 m³/h to free cistern space before draining the gallery sump into the emptied vault. Irrigation and return use the ordinary P03.13 circuits `L00-REUSE` and `L00-RECOVERY`. Missed demand remains visible.

### What the scenarios show

The table uses a vented dome, a 40% full cistern, empty local reserves and W2 disconnected. Station cases are selected observations from [INMET A101 via Possantti and Barbedo](https://doi.org/10.5281/zenodo.14925215). Peak rates for these cases are hourly averages.

| 48-hour case | Rain (mm) | Peak (mm/h) | Harvest (m³) | Spill (m³) |
| --- | ---: | ---: | ---: | ---: |
| 11–12 April 2024 | 91.6 | 28.2 | 91.22 | 0.00 |
| 1–2 August 2024 | 0.0 | 0.0 | 0.00 | 0.00 |
| 6–7 May 2024 | 106.0 | 45.2 | 106.02 | 0.00 |
| P03.11 two 60 mm storms | 120 | 42 | 120.41 | 0.00 |
| P03.11 two 100 mm storms | 200 | 70 | 202.64 | 67.62 |

**P03.11 stress test** resets all settings and shows the final interval. The two synthetic storms run from 15:00 to 17:00 each day. First flush removes 2.937 m³ before harvest. The remaining balance is 19.200 m³ initially stored + 202.635 m³ harvested − 1.811 m³ irrigated − 152.400 m³ held locally = **67.624 m³** uncontained. The first spill starts in the interval beginning at 15:40 on day two. Transfers between local stores cancel in this balance. Prior occupancy matters even in measured rain. With all local stores initially full, the May case spills 105.11 m³.

The trial moves water from the vault only in dry intervals after local recovery. It assumes an additional 4 m³/h pump and a separate lined 12 × 10 × 1 m working volume centered at EC-LOCAL (161, −50) in the W2 reservation. It has no credited outlet. With W2 initially empty, 98.71 m³ moves over 48 hours, including after the second storm, and the spill falls to zero. With W2 half full, 7.62 m³ spills. Loss of normal power disables all three pumps and leaves 69.44 m³ uncontained. Later transfers never erase prior spills.

**WTR-01 remains open.** W2 drawdown depends on power, free space and a dry interval. No emergency outfall, infiltration or forest discharge is assumed. Verify survey levels, route clearances, head, electrical allocation for the extra pump, treatment, groundwater, freeboard, final disposal and a permitted emergency receiver. Coordinate the remainder of D01 with P04 and site systems with P10.1 and P10.7. See the [open tasks](../../docs/open-tasks.md#water).

## Electrical · P03.13

Choose **Menu → Electrical** or visit `/electrical`. Select **Menu → Safety** to compare the routes. The white model uses the P03.12 building option. Switching floors keeps the orbit and moves the target vertically. Use the eye to hide the diagram.

- **Circuits** opens on the L02 interior lighting at 16:00. Select a circuit and a piece of equipment or click a marker. Read from the source bus through the floor board and protection reference to the selected load. The square is the board. Solid lines show active circuits. Dashes indicate idle or unavailable loads. Select **Isolate selected circuit** to remove one branch from the study, then **Restore** to reconnect it. Isolation persists across floors and tabs.
- **Supply** plots the 144 ten-minute samples of the default P03.11 storm day. Drag solar time to compare load, photovoltaic generation, grid import, site storage and surplus. The dashed blue line connects the site plant to the selected board. **Power loss** disconnects all three ordinary sources. **Depleted** also removes emergency power.
- **Emergency** starts with the west descent. Compare the east stair, both exits at L00, the west route to P05 and the eight assistance points above L00. In **Power loss**, drag **Since transfer** to test the dedicated reserve. Try isolating RF-WEST and compare the east and west indicators. The same isolation is assumed from the instant of transfer. The passenger lift is an ordinary circuit only.
- **CSV** downloads the selected instant for all five levels, including disconnected equipment, EC-LOCAL metres, controls, ratings, protection IDs, sources and available reserve. The 534 entries include grouped allowances and strips. The export is independent of the 27 archived registers.

### Assumptions for the P10.7 review

The default study has 50 branches, 112.46 kW connected and 507.9 kWh of demand over 24 hours. Its 55.08 kW coincident peak at 16:00 plus an unassigned 15 kW site allowance gives **70.08 kW to review**. This figure is a scenario for coordination. Grid import is an unconstrained campus supply placeholder for this isolated site. The study inherits the illustrative climate latitude, solar generation and 180 kWh site battery. Load changes do not feed back into thermal or water states.

The 336 W maintained load combines 32 eight-watt light points and eight ten-watt assistance points. A separate, initially full **2 kWh usable AC** reserve gives **5.95 hours** at constant load in the arithmetic model. The outage view samples instantaneous conditions. It excludes recharge, battery aging, transfer delay and any other emergency loads. A branch failure can extend the indicated runtime while leaving an essential load unavailable. Check the warning alongside the meter.

The overlay is a connectivity diagram. Board positions, feeder paths, device IDs, loads and reserve are provisional. Keep CLM-09 and CLM-11 open for equipment selection, demand and starting currents, source capacity, protection and earthing, shaft space, transfer arrangements, lighting calculations, autonomy and local review. No illuminance, compliance, installation or evacuation performance is established. Background reading includes [Brazil’s NR-10 overview](https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/norma-regulamentadora-no-10-nr-10) and [CBMDF NT 21/2021](https://segurancacontraincendio.cbm.df.gov.br/wp-content/uploads/2021/11/NT-021-ILUMINACAO-DE-EMERGENCIA-APROVADO-FINAL.pdf). The latter is a Federal District reference only. The project jurisdiction remains open.

## Safety · P03.12

Choose **Menu → Safety** or visit `/safety`. Use **3D** or **Plan**, drag to orbit, right-drag to pan and scroll to zoom. With the model focused, use the arrow keys in 3D, +/− to zoom and Home to fit. The eye hides the projected overlay. Floor changes keep the orbit and respect reduced motion.

- **Evacuation** starts at one of the 70 recorded viewpoints. Select a floor to change the origin. From L01 through RF, **East stair** follows the original descent to E01 south or E08 north. **West stair** crosses the new bridge and descends to P05. Select a row to isolate a flight. Under **Stair availability**, remove either descent or both. The viewer offers only the remaining choice and shows no descent if both are unavailable.
- **Assisted** displays the 0.90 m approach to the turning pad beside a reserved bay. Compare the east gallery with the west lobby. Select the call point to inspect the transfer. No alarm or external call is sent.
- **Access** uses the ordinary lift through L03. Pick a circle, door rectangle or list entry to inspect it. **Lift boarding** shows an aligned car. **6 resolved** opens the changed locations. RF remains stairs-only.
- **Stairs** selects an east flight by its lower floor. Inspect the extended landing, rail offsets and 252 headroom samples per flight. The 2.10 m headroom height and 0.50 m walking and 0.90 m rolling diameters are study assumptions.
- **CSV** exports both east alternatives for each viewpoint plus 24 door and four boarding checks. The two origin rows repeat the same west and assisted distances where applicable. The export always covers both stairs regardless of the on-screen availability filter. All coordinates and distances use EC-LOCAL metres. The dashed arrival segments show the last four metres of the MP-X02 approach and the lateral transfer at the north apron.

### Geometry review · 15 December 2026

| Origin | Points | East route to E01 or E08 | West route to P05 |
| --- | ---: | ---: | ---: |
| L00 | 12 | 12.96–42.24 m | Direct ground doors |
| L01 | 13 | 34.29–79.26 m | 55.11–89.91 m |
| L02 | 19 | 60.74–116.99 m | 63.27–122.91 m |
| L03 | 14 | 90.19–136.57 m | 83.08–117.62 m |
| RF | 12 | 120.84–164.91 m | 104.07–135.21 m |

These estimates include horizontal travel and inclined stair centrelines. The endpoints differ. Neither threshold nor P05 is a verified place of safety. The solver assumes open doors and stationary furniture.

| Original finding | Design change | Revised result |
| --- | --- | --- |
| L01 East terrace | Moved the centre table and its four chairs 0.13 m outward | 1.66 m diameter |
| L02 Materials and L03 Archive | Shifted the shelves south and shortened them from 3.15 m to 2.12 m | 1.65 m at each turning pad |
| L02 Studio storage and L03 Records storage | Reduced shelf and bin depth by 21% while retaining six tiers | 1.57 m at both points |
| L02 D21 | Moved the Design studio 2 planter away from the inside approach | Both 0.80 × 1.20 m rectangles fit |

The lift shaft still limits the original Materials and Archive viewing points to about 1.30 m. Each retains its original coordinates. A separately checked 0.48 m approach leads north to a full turn clear of the shaft. Before the shelf change the same adjacent pads also failed. Allow for reduced storage capacity.

The wheelchair reference footprint and turning circle use [ABNT NBR 9050:2020, sections 4.2.2 and 4.3.4](https://cdn.campogrande.ms.gov.br/portal/prod/uploads/sites/24/2024/01/ABNT-NBR-9050-15-Acessibilidade-emenda-1_-03-08-2020.pdf#page=25). The perpendicular approach rectangles are model probes. Review lateral approaches, occupied furniture, controls, hardware, sill gaps and lift levelling separately.

### Proposed second descent and assisted evacuation

The west option replaces two façade bays on L01 and L03, uses the L02 terrace gap and opens the RF lookout edge. Four guarded bridges meet a switchback tower with two runs of 14 risers per storey and 2 m returns. Its ground spur reaches the P05 path without using the east stair, passenger lift or B01 lobby. Floor approaches may overlap. Screening out one stair is a design scenario. It does not simulate fire or smoke spread.

Two proposed waiting positions on each upper level use a 1.20 × 0.80 m footprint with a separate 1.50 m turning circle. The east footprint stays reserved in the floor solver. The west recess lies north of through traffic. See [ABNT NBR 9050:2020, section 6.4](https://cdn.campogrande.ms.gov.br/portal/prod/uploads/sites/24/2024/01/ABNT-NBR-9050-15-Acessibilidade-emenda-1_-03-08-2020.pdf#page=69) for the rescue-area design reference. Both locations are candidates pending protection and capacity review.

The operating proposal assigns each call a floor and side. A duty lead would acknowledge the two-way call, maintain contact, coordinate trained responders and record the handover and final accountability. Before occupancy, specialists must review the number of spaces, communications and backup power, staffing during all shifts, individual assistance plans, equipment and drills. A bay alone provides no descent. No lift evacuation is assumed. Retain the L00 research experience for those unable to reach RF.

The west stair is outside B01 and still under the dome. Review smoke separation, enclosure, common travel, fire doors, accessible discharge beyond P05, assembly locations, occupant loads, supports, foundations and connections. The east landing arc of 1.31 m and 1.76 m between grips describe different directions. Neither establishes capacity. This is an architectural concept with no fire certification or real-world emergency instructions.

Run `npm test`, then `npm run build:viewer`. With the matching Playwright browsers installed, run `node apps/architectural-viewer/tests/cross-browser.mjs chromium` from the repository root and repeat with `firefox` and `webkit`. The [task register](../../docs/open-tasks.md) retains the outstanding reviews.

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

Use `npm run test:expansion -w apps/architectural-viewer` from the root after building. The [site register](../../docs/master-plan/expansion/README.md) fixes footprint extents and movement. New building heights, cladding, planting, canopy coverage and equipment are illustrative. The new paths support visual review. P03.11 remains the domain for collision, floor navigation and climate calculations.

## Tree building

Open the [P03.11 building guide](../../docs/milestones/P03.11/Building.md) or [climate guide](../../docs/milestones/P03.11/README.md) for the controls. Visit `/plan` for floor plans or `/stairs` and `/elevator` for vertical circulation.

For all tests use the [workspace verification sequence](../../README.md#verification). Run a single suite with `npm run test:vertical -w apps/architectural-viewer`, substituting the desired script.

To record a walkthrough, generate the route data and start the development server on port 5183. From this app's folder, run `node scripts/record.mjs circulation 1920` with Chrome and FFmpeg installed. Use `FILM_ORIGIN` to override the development server origin.
