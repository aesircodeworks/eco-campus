# Eco Campus

One architectural model, two npm workspaces. The [library](packages/eco-campus/README.md) builds the P03.11 white model and the optional [MP-X01 expansion](docs/master-plan/expansion/README.md). The [viewer](apps/architectural-viewer/README.md) imports it as `@aesircodeworks/eco-campus` and supplies the viewing experience.

![P03.11 Climate study running in the architectural viewer](docs/architecture/viewer-preview.png)

[See the package rendered in a minimal Three.js scene](docs/architecture/campus-example.png)

[Technical overview · 6-page PDF](docs/overview/Eco-Campus-Technical-Overview.pdf) · [Master plan and regeneration guide](docs/master-plan/README.md)

## Spatial identities

The six spatial ranks cover [Eco Campus and eight Zones](packages/eco-campus/assets/identity/site-zones.json), [41 Facilities](packages/eco-campus/assets/identity/facilities.json), [46 Levels](packages/eco-campus/assets/identity/levels.json), [202 Spaces](packages/eco-campus/assets/identity/spaces.json) and [90 Subspaces](packages/eco-campus/assets/identity/subspaces.json). The [package identity API](packages/eco-campus/README.md#spatial-identities) derives each UUID address from its parent. Open **Master plan** for the Site and Zones or **Campus review → Facilities** to inspect the Spaces and Subspaces under each Level.

## P12 · Immersive Dome

Choose **Menu → Immersive Dome** or open `/dome` locally. Compare the permanent garden and two floor layouts, then select **Presentation** to watch *Flying rivers* from inside the dome. [Viewer controls and project limits](apps/architectural-viewer/README.md#p12--immersive-dome).

## P11 destination milestone

The [P11 handoff](docs/P11.md) covers the coordinated B01 studies, dome, other buildings, expanded site and destination package API. Visit `/handoff` in the running viewer, or choose **Menu → Campus review → Handoff**. The package includes a [Three.js example](packages/eco-campus/README.md#destination-candidate-in-this-workspace). The [P11 milestone](docs/milestones/P11/README.md) freezes the reviewed source and records the checksums of the local builds. The workspace package remains at 0.7.0.

## Run locally

Use Node 24 and npm from this folder.

```sh
npm ci
npm run dev
```

Open the Vite URL in a WebGL 2 browser. The campus overview is at `/`. Choose **Menu** for all [20 destinations](apps/architectural-viewer/README.md#routes). Select the **Eco Campus** wordmark to return home. You can also open a path directly, such as `/campus`, `/interior` or `/climate`.

Visit `/terrain` for the MP-X02 terrain, rainforest and circulation study. Select **Site layers** to compare water levels or **Walk** to follow a route. Use `/expansion` for the original 30 ha layout. The [MP-X01 milestone](docs/milestones/MP-X01/README.md) records the frozen source and plan checksums.

For live package changes use `npm run watch:package` in a second terminal. The viewer resolves the library's compiled exports.

| Goal | Command |
| --- | --- |
| Build the library and React viewer | `npm run build` |
| Preview that build | `npm run preview` |
| Run the independent Three.js example | `npm run example` |
| Inspect connected regions and transition links | `node examples/navigation/index.mjs` |
| Exercise the doors and elevator | `node examples/interactions/index.mjs` |
| Compare the two climate scenarios | `node examples/environmental-systems/index.mjs` |
| Create a local npm archive | `npm run pack:local` |
| Test and stage the npm release candidate | `npm run release:npm` |

Build the package once before running either Node example. The root and viewer are private. Only the library is configured for npm distribution. See the [npm release checklist](docs/npm-release.md) for local installation and verification.

### Review the stormwater study · P03.14

Choose **Menu → Stormwater** or visit `/stormwater`. The [Stormwater layer](apps/architectural-viewer/README.md#stormwater--p0314) compares three Manaus weather records with the P03.11 storms, traces drainage through the tree building and tests a provisional overflow transfer to W2. The [package API](packages/eco-campus/README.md#p0314-stormwater-study-in-the-workspace) can replay and export the water balance without a renderer. The [P03.14 milestone](docs/milestones/P03.14/README.md) records the frozen source, checksums and open overflow question.

### Review the electrical study · P03.13

Choose **Menu → Electrical** or visit `/electrical`. The [Electrical layer](apps/architectural-viewer/README.md#electrical--p0313) links equipment to boards and sources, shows daily loads, and lets you isolate a circuit or test loss of supply. The [P03.13 milestone](docs/milestones/P03.13/README.md) records the frozen source, checksums and open engineering questions.

### Review the tree building · P03.12

Choose **Menu → Safety** or visit `/safety`. The [Safety layer](apps/architectural-viewer/README.md#safety--p0312) traces the furnished building to each ground threshold, checks turning and boarding space, and inspects the shared stair. Compare the east and west stairs, inspect assisted routes, or select **6 resolved** to see the revised clearances. The [P03.12 milestone](docs/milestones/P03.12/README.md) records the frozen design and its open engineering questions.

### Serve the viewer

Run `npm run build` and `npm run preview` to check the production app locally. To deploy, serve the contents of `apps/architectural-viewer/dist/` at the site root. Keep the assets and license notices alongside the small HTML shell.

Configure the host to serve existing files as usual and return `/index.html` with status 200 for application routes. Preserve the requested path so React Router can load the right view on a direct visit or refresh. Verify by opening `/interior` in a new tab and reloading it. Vite's development and preview servers already handle this fallback.

### Deploy the viewer to Cloudflare

The [live viewer](https://eco-campus-viewer.aesircode.workers.dev/) uses Workers Static Assets. The [Worker configuration](cloudflare.config.ts) enables single-page application routing. A direct visit or refresh at `/interior` or `/handoff` loads the React app at that path.

[Check Eco Campus](.github/workflows/check.yml) validates the staged assets and routing on pull requests without publishing. On pushes to `main`, deployment waits for verification and Chromium. Firefox and WebKit remain optional manual checks. The job builds a fresh viewer and publishes only the files from `apps/architectural-viewer/dist/`. A final check skips the upload if a newer commit heads `main`.

Before merging, configure the GitHub Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` for the Aesir Codeworks account. Restrict the token to that account with **Workers Scripts → Edit**. Only the publish step receives these secrets. To retry a failed deploy, rerun the failed job for the latest push to `main`.

To validate the production build locally without credentials or an upload, run these commands from the repository root.

```sh
npm run build
npx --yes cf@1.1.0 deploy apps/architectural-viewer/dist --dry-run
npx --offline cf@1.1.0 deploy --prebuilt --dry-run
```

## Verification

The Python drawing tools have separate [setup and verification instructions](docs/master-plan/README.md#rebuild-and-verify). They are optional for the npm package and viewer.

```sh
npm test
npm run test:package
npm run build
npm run check:routes
npm run schedule
npm run verify:data
npm run test:browser
```

- `npm test` builds the package, checks types, runs library and viewer tests and checks for modeled overlaps and crossing service centerlines.
- `test:package` installs the tarball in a temporary directory, checks the archive file list and all exported paths, compiles a strict TypeScript consumer and exercises movement, doors, elevator travel and climate calculations.
- `check:routes` and `schedule` generate the route dataset and schedules for verification. Run these after the build because Vite clears the output directory.
- `verify:data` checks both archived and generated copies of all 27 registers, plus the generated route dataset, against the [P03.11 checksums](docs/milestones/P03.11/data-sha256.json). The archive stays unchanged. For generated files, [four updated checksums](scripts/verification/baseline.mjs) cover the revised Tree Building approaches and atrium finishes.
- `test:browser` starts temporary Vite preview servers and uses Chrome with temporary profiles to check navigation, WebGL scenes, controls and exports. Set `CHROMIUM_PATH` to use another Chromium executable.

### GitHub checks

Pull requests and pushes to `main` automatically run `verify`, `verify (ubuntu-latest)` and `Viewer (chromium)`. GitHub marks the optional Firefox and WebKit jobs as skipped, which satisfies the required checks on `main`. Authors can squash-merge their own PRs once the checks pass and review conversations are resolved.

To test a branch before opening a PR, run **Check Eco Campus** and **Eco Campus P01** from the Actions tab. Under **Check Eco Campus → Run workflow**, select **Run Firefox viewer tests**, **Run WebKit viewer tests**, or both to include those browsers alongside Chromium. Both options are off by default. The P01 macOS and Windows jobs run for selected master plan changes.

For the full Chrome suite, run **Verify viewer** from the Actions tab. It builds the app and runs the five browser suites in parallel.

After changing an action reference, regenerate [actions.lock](.github/workflows/actions.lock) with [`gh actions-lock`](https://github.com/github/gh-actions-lock) and commit the lockfile with the workflow.

## Repository map

| Location | Responsibility |
| --- | --- |
| [packages/eco-campus](packages/eco-campus/) | Model source, geometry, materials, interactions, spatial data, environmental calculations and unit tests |
| [apps/architectural-viewer](apps/architectural-viewer/) | Camera, input, lighting setup, inspection layers, controls, styles and browser tests |
| [examples](examples/) | Independent consumers of public package imports |
| [scripts](scripts/) | Coordination checks, schedule generation, release assembly |
| [docs/architecture](docs/architecture/README.md) | Package boundaries and model conventions |
| [docs/master-plan](docs/master-plan/README.md) | P01 reference drawings and coordinates |
| [docs/milestones/P03.11](docs/milestones/P03.11/README.md) | Original registers and study guides |

[API examples](docs/api/README.md) · [Building guide](docs/milestones/P03.11/Building.md) · [Open tasks at P03.11](docs/open-tasks.md) · [Proposed roadmap](docs/roadmap.md) · [Change log](CHANGELOG.md)
