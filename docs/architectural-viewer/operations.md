# Build, regression and deployment

From the repository root use Node 24 and `npm ci`. Run `npm run build` to compile the model, check the app types and build the Vite distribution. Run `npm run preview` to serve the result. Model-only changes require a package rebuild. For development `npm run dev` performs the first build.

## Verification

- Run `npm test -w apps/architectural-viewer` and `npm run test:viewer-contracts` after compiling the package. Follow the [Page verification sequence](pages.md) to reproduce the WebGL evidence. The [Dome study](dome.md) has separate checks.
- After a production build, run `npm run check:routes`, `npm run schedule`, then `npm run verify:data`. The build clears the output directory. These steps write routes and schedules there and compare them with the archive. The [verifier](../../scripts/verification/baseline.mjs) pins separate current digests for route checks, Spaces, tree data and `routes.json`.
- [Check Eco Campus](../../.github/workflows/check.yml) runs Chromium on Linux. Firefox and WebKit are manual options. Chromium regenerates the rendering record from a clean build, compares it with the committed record and runs [browser checks](../../apps/architectural-viewer/tests/cross-browser.mjs). [Verify viewer](../../.github/workflows/viewer.yml) runs the broader study suites when someone starts it manually. Browser coverage depends on which job ran. Check navigation through the Pages and through the study menu separately.
- To run a single study suite after building, use `npm run test:vertical -w apps/architectural-viewer` or the corresponding [workspace script](../../apps/architectural-viewer/package.json). Browser tests can use `CHROMIUM_PATH` or `VIEWER_URL` when supported by the suite.

## Serving and deployment

Serve `apps/architectural-viewer/dist/` at the origin root with its assets and license notices. Unknown paths must return the HTML entry with status 200 while preserving the URL. Reload both `/dome` and an Exact Form Page Address and check the requested scene. A redirect to Home loses that state.

[Cloudflare configuration](../../cloudflare.config.ts) selects Workers Static Assets with single-page routing. The pull request job stages the distribution, compares the staged assets and checks the generated Worker configuration. Rehearse without uploading using the same CLI version as the workflow.

```sh
npx cf deploy apps/architectural-viewer/dist --dry-run
npx cf deploy --prebuilt --dry-run
```

On pushes to `main` in the configured repository, publication waits for verification and Chromium. The deployment job rebuilds the distribution and checks that the commit still heads `main` before uploading. The publish step uses the `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` secrets of the `production` environment, which only `main` may use. A successful local build proves neither upload nor live routing.

## Recording circulation

After generating the route data, run the development server on port 5183 or set `FILM_ORIGIN` to its actual origin. With Chrome and FFmpeg installed, run `node scripts/record.mjs circulation 1920` from the [app workspace](../../apps/architectural-viewer/). The [recorder](../../apps/architectural-viewer/scripts/record.mjs) intercepts its own movie page. Its circulation sequence is a Tree Building study.
