# Eco Campus

One architectural model, two npm workspaces. The [library](packages/eco-campus/README.md) builds the P03.11 white model and the optional [MP-X01 expansion](docs/master-plan/expansion/README.md). The [viewer](apps/architectural-viewer/README.md) imports it as `@aesircodeworks/eco-campus` and supplies the viewing experience.

![P03.11 Climate study running in the architectural viewer](docs/architecture/viewer-preview.png)

[See the package rendered in a minimal Three.js scene](docs/architecture/campus-example.png)

[Technical overview · 6-page PDF](docs/overview/Eco-Campus-Technical-Overview.pdf) · [Master plan and regeneration guide](docs/master-plan/README.md)

## Run locally

Use Node 24 and npm from this folder.

```sh
npm ci
npm run dev
```

Append `#terrain` to the Vite URL for the MP-X02 terrain, rainforest and circulation study. Select **Site layers** to compare water levels or **Walk** to follow a route. Use `#expansion` for the original 30 ha layout. After `npm run build` the corresponding offline files are `MP-X02.html` and `MP-X01.html` under `apps/architectural-viewer/dist/`. The [MP-X01 milestone](docs/milestones/MP-X01/README.md) records the frozen source and plan checksums.

The standard entry opens the campus overview. Choose **Explore central campus**, **Tree building**, **Master plan**, **Terrain** or **Studies**. Select the **Eco Campus** wordmark to return home. For specific building views, append `#climate`, `#energy`, `#water`, `#lighting`, `#stairs` or `#interior`. For live package changes use `npm run watch:package` in a second terminal. The viewer resolves the library's compiled exports.

| Goal | Command |
| --- | --- |
| Build the library and single-file viewer | `npm run build` |
| Preview that build | `npm run preview` |
| Run the independent Three.js example | `npm run example` |
| Inspect connected regions and transition links | `node examples/navigation/index.mjs` |
| Exercise the doors and elevator | `node examples/interactions/index.mjs` |
| Compare the two climate scenarios | `node examples/environmental-systems/index.mjs` |
| Create a local npm archive | `npm run pack:local` |
| Test and stage the npm release candidate | `npm run release:npm` |

Build the package once before running either Node example. The root and viewer are private. Only the library is configured for npm distribution. See the [npm release checklist](docs/npm-release.md) for local installation and verification.

### Deploy the viewer

The [live viewer](https://eco-campus-viewer.aesircode.workers.dev/) runs on Cloudflare Workers Static Assets. On pushes to `main`, [Check Eco Campus](.github/workflows/check.yml) publishes `apps/architectural-viewer/dist/` after verification and all three browser checks pass. Superseded commits, pull requests and manual checks skip publishing.

Configure the GitHub Actions repository secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` for Aesir Codeworks. Scope the token to that account with **Workers Scripts → Edit**. To retry a failed deployment, rerun the failed job for the latest push to `main`.

To check the deployment locally without uploading, run `npm run build` followed by `npx --yes cf@1.1.0 deploy apps/architectural-viewer/dist --dry-run`.

### Review the stormwater study · P03.14

Choose **Studies → Stormwater** or open `apps/architectural-viewer/dist/P03.14.html` after `npm run build`. The [Stormwater layer](apps/architectural-viewer/README.md#stormwater--p0314) compares three Manaus weather records with the P03.11 storms, traces drainage through the tree building and tests a provisional overflow transfer to W2. The [package API](packages/eco-campus/README.md#p0314-stormwater-study-in-the-workspace) can replay and export the water balance without a renderer. The [P03.14 milestone](docs/milestones/P03.14/README.md) records the frozen source, checksums and open overflow question.

### Review the electrical study · P03.13

Open `apps/architectural-viewer/dist/P03.13.html` after `npm run build` or use `#electrical` in development. The [Electrical layer](apps/architectural-viewer/README.md#electrical--p0313) links equipment to boards and sources, shows daily loads, and lets you isolate a circuit or test loss of supply. The [P03.13 milestone](docs/milestones/P03.13/README.md) records the frozen source, checksums and open engineering questions.

### Review the tree building · P03.12

Run `npm run build` and open `apps/architectural-viewer/dist/P03.12.html`, or use `#safety` during development. The [Safety layer](apps/architectural-viewer/README.md#safety--p0312) traces the furnished building to each ground threshold, checks turning and boarding space, and inspects the shared stair. Compare the east and west stairs, inspect assisted routes, or select **6 resolved** to see the revised clearances. The [P03.12 milestone](docs/milestones/P03.12/README.md) records the frozen design and its open engineering questions.

### Open the offline viewers

With Node 24 and Chrome installed, run `npm ci` and `npm run build:offline` from the repository root. Open the files in `apps/architectural-viewer/dist/` in a WebGL 2 browser.

- **Campus overview** — Open `index.html` and choose **Tree building** to enter the interior. To start in a view named in a study guide, append its fragment to the file URL, for example `index.html#water`.
- **Circulation** — Open `EC-P03.11-Circulation.html` to explore floor plans and routes.

## Verification

The Python drawing tools have separate [setup and verification instructions](docs/master-plan/README.md#rebuild-and-verify). They are optional for the npm package and viewer.

```sh
npm test
npm run test:package
npm run build:offline
npm run verify:data
npm run test:browser
npm run release
```

- `npm test` builds the package, checks types, runs library and viewer tests and checks for modeled overlaps and crossing service centerlines.
- `test:package` installs the tarball in a temporary directory, checks the archive file list and all exported paths, compiles a strict TypeScript consumer and exercises movement, doors, elevator travel and climate calculations.
- `build:offline` builds both workspaces, computes routes, generates the schedules and renders circulation plans. The plans and browser tests use Chrome with temporary profiles. On macOS in Codex, launch the browser steps with permission outside the sandbox.
- `verify:data` checks both archived and generated copies of all 27 registers, plus the generated route dataset, against the [P03.11 checksums](docs/milestones/P03.11/data-sha256.json). Keep that historical record unchanged.
- `release` checks the reference data and collects the two built HTML files, the npm archive and checksums in `release/`. It performs no upload. To rebuild individual outputs, run `npm run build`, then `npm run check:routes`, `npm run schedule` and `npm run plans` in that order. Vite clears the viewer's output directory when it builds.

### GitHub checks

Pull requests to `main` require `verify`, `verify (ubuntu-latest)`, `Viewer (chromium)`, `Viewer (firefox)` and `Viewer (webkit)`. Authors can squash-merge their own PRs once the checks pass and review conversations are resolved.

These checks run on pull requests and pushes to `main`. To test a branch before opening a PR, run **Check Eco Campus** and **Eco Campus P01** from the Actions tab. The P01 macOS and Windows jobs run for selected master plan changes.

For the full Chrome suite, run **Verify offline release** from the Actions tab. It builds the viewers, exercises the browser tests, assembles the local release and verifies checksums without publishing anything.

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
