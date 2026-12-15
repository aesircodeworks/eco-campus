# Eco Campus architectural viewer

This private Vite application consumes the compiled `@aesircodeworks/eco-campus` workspace through its public imports. The application owns the canvas, lighting setup, camera, input, floor transitions, panels, study overlays, exports and playback controls.

From the repository root, run `npm ci` and `npm run dev`. Use a second terminal with `npm run watch:package` when changing library source. Run `npm run build` for the standalone viewer at `dist/index.html` within this app.

Open the [P03.11 building guide](../../docs/milestones/P03.11/Building.md) or [climate guide](../../docs/milestones/P03.11/README.md) for the controls. The release includes a second offline HTML file for circulation.

For all tests use the [workspace verification sequence](../../README.md#verification). Run a single suite with `npm run test:vertical -w apps/architectural-viewer`, substituting the desired script. The circulation suite needs the generated plans.

To record a walkthrough, generate the route data and start the development server on port 5183. From this app's folder, run `node scripts/record.mjs circulation 1920` with Chrome and FFmpeg installed. Use `FILM_ORIGIN` to override the development server origin.
