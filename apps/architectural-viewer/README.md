# Eco Campus architectural viewer

This private Vite application consumes the compiled `@aesircodeworks/eco-campus` workspace through its public imports. The application owns the canvas, lighting setup, camera, input, floor transitions, panels, study overlays, exports and playback controls.

From the repository root, run `npm ci` and `npm run dev`. Use a second terminal with `npm run watch:package` when changing library source. Run `npm run build` for the standalone viewer at `dist/index.html` within this app.

## Terrain, rainforest and circulation · MP-X02

Open `dist/MP-X02.html` offline or use `#terrain` in development. The central campus and 33 expansion footprints use the original EC-LOCAL plan. The outer terrain, planting and water levels are design studies.

- **Site layers** controls 2 m contours, upper canopy, palms and understory, seasonal water and circulation. Choose **Forest wetland** to compare low and high water against the same banks. **North approach** highlights the two proposed lanes.
- In **Journeys**, select a route. The chart shows deck height along the route and the steepest grade. Distances follow the plan. **Walk** defaults to visitor arrival, with a 1.64 m eye height. Play or scrub to move, then drag to look around.
- **Explore freely** uses WASD or the directional buttons on the connected decks. An access label describes the intended use of a path. The viewer does not enforce staff permissions or simulate traffic. **Back to route** returns to the last guided position. Press Escape or choose Orbit to leave Walk.
- After building, run `npm run test:terrain -w apps/architectural-viewer` from the repository root. The browser check opens the standalone file, exercises desktop and mobile controls and checks the original viewer entries.

## Expanded site · MP-X01

Open `dist/MP-X01.html` offline or append `#expansion` to the development URL. **Tree building** opens the original P03.11 interior. Select the **Eco Campus** wordmark in the original viewer to return to the master plan. Switching workspaces reloads the page and resets local view state.

- In **Places**, choose a zone, select a building or tap its label to inspect the footprint. Drag to orbit, right-drag to pan and scroll or pinch to zoom. **Plan** looks down with north up. Press **R** to fit the selection and **Esc** to go back.
- In **Journeys**, pick visitor arrival, the resident commute, freight or the hosted field visit. Play or scrub the path. The focus button follows its marker. The progress line is a plan projection. It can show through roofs. Lengths follow the issued centrelines and the P02 forum arc.
- Hide forest, dome, covered walks or labels independently. The camera button saves the 3D canvas without controls or path annotations.

Use `npm run test:expansion -w apps/architectural-viewer` from the root after building. The [site register](../../docs/master-plan/expansion/README.md) fixes footprint extents and movement. New building heights, cladding, planting, canopy coverage and equipment are illustrative. The new paths support visual review. P03.11 remains the domain for collision, floor navigation and climate calculations.

## Tree building

Open the [P03.11 building guide](../../docs/milestones/P03.11/Building.md) or [climate guide](../../docs/milestones/P03.11/README.md) for the controls. The release includes a second offline HTML file for circulation.

For all tests use the [workspace verification sequence](../../README.md#verification). Run a single suite with `npm run test:vertical -w apps/architectural-viewer`, substituting the desired script. The circulation suite needs the generated plans.

To record a walkthrough, generate the route data and start the development server on port 5183. From this app's folder, run `node scripts/record.mjs circulation 1920` with Chrome and FFmpeg installed. Use `FILM_ORIGIN` to override the development server origin.
