# Repository Guidelines

## Project Structure

- `packages/eco-campus/` contains the model package. Edit TypeScript in `src/` and find geometry, identity registers, and JSON Schemas in `assets/`. Start with the [model guide](docs/README.md).
- `apps/architectural-viewer/src/` contains the React and Three.js application. Import the model through public `@aesircodeworks/eco-campus` exports. Keep [viewer documentation](docs/architectural-viewer/README.md) in `docs/architectural-viewer/`.
- `docs/api/` holds consumer-facing package API guides by subsystem. Keep `packages/eco-campus/README.md` as a concise package front door.
- Each workspace owns its `tests/`. Use `scripts/verification/` for cross-workspace checks and `examples/` for runnable package examples.

## Build and Development

Use Node.js 24 and npm from the repository root.

| Command                 | Purpose                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `npm ci`                | Install locked dependencies.                                                           |
| `npm run dev`           | Compile the package and start the Vite viewer.                                         |
| `npm run watch:package` | Recompile model edits in a second terminal during development.                         |
| `npm run build`         | Build the package, type-check the viewer, and produce its production bundle.           |
| `npm test`              | Run type checks, workspace tests, clash and coordination checks, and viewer contracts. |
| `npm run test:package`  | Verify the packed library in an isolated consumer after building.                      |
| `npm run docs:api`      | Generate HTML API reference in `build/api/index.html` using Deno 2.                    |

## Coding and Model Conventions

Use strict TypeScript and ESM. Include `.js` extensions in relative package imports. Use camelCase for functions and PascalCase for types and React components. Format changed files with Prettier using two spaces, single quotes, trailing commas, no semicolons, and a 100-column print width.

Keep physical coordinates in EC-LOCAL metres (east, north, up). Convert to Three.js `(x, z, -y)` once. Preserve UUIDs, Reference Codes, and the [spatial hierarchy](docs/spatial.md). Obtain explicit approval before changing frozen contracts.

## Documentation

Keep documentation organized into three distinct layers — never turn `packages/eco-campus/README.md` into an append-only changelog or spec dump:

1. **Package front door ([packages/eco-campus/README.md](packages/eco-campus/README.md)):** Consumer-facing overview only (~200 lines). Cover what the package does, which entry point to pick, installation, minimal quickstart, coordinates, short capability summaries linking to `docs/api/`, the `## Entry points` table, runnable examples, and license/data attribution. Avoid internal phase codes (`P03.x`, `MP-X0x`) in headings, approval governance notes, and workspace-only CLI commands.
2. **Subsystem API guides ([docs/api/](docs/api/README.md)):** Put detailed API behavior, edge cases, worked code examples, and option tables in the matching guide (`core-campus.md`, `spatial-identities.md`, `navigation.md`, `views.md`, `destination.md`, `studies.md`). Edit existing sections in place instead of appending new phase sections at the bottom.
3. **Symbol reference & architectural specs:** Document parameter bounds, return shapes, and `RangeError` rules as `/** */` JSDoc comments in `packages/eco-campus/src/` (use named interfaces for returned objects). Note that edits to `packages/eco-campus/package.json` or comments on functions/constants change the viewer's `modelRevision` hash and require refreshing the rendering record with `npm run test:isometric -w apps/architectural-viewer -- --record` (see [docs/api/README.md](docs/api/README.md#generated-api-reference)). Keep architectural decisions, frozen dictionaries, milestone baselines, and open engineering tasks in `docs/*.md` and `packages/eco-campus/assets/`. Never edit historical `docs/milestones/*/SHA256SUMS`.

### Documentation maintenance rules

- **Keep `## Entry points` machine-readable:** [scripts/docs/api.mjs](scripts/docs/api.mjs) parses `^## Entry points\n+((?:\|.*\n)+)` directly from `packages/eco-campus/README.md`. Keep the Markdown table immediately under that heading (no prose in between) and update it whenever adding or removing an export in `packages/eco-campus/package.json`.
- **Use full GitHub URLs in `packages/eco-campus/README.md`:** Links to files outside `packages/eco-campus/package.json`'s `"files"` array (such as `docs/api/*.md`, `examples/*`, or `assets/*/v1.md`) must use full `https://github.com/aesircodeworks/eco-campus/...` URLs so they never 404 on npm or inside `node_modules/`.
- **Preserve weather attribution:** Keep the CC BY 4.0 INMET A101 credit (Possantti & Barbedo, `doi:10.5281/zenodo.14925215`) in `packages/eco-campus/README.md`.
- **Write for humans:** Prefer short paragraphs (3–4 lines max), scannable tables, and verified code snippets over long prose walls. When renaming headings or moving docs, grep for inbound links across `docs/`, `packages/`, and `scripts/` and update every reference.

## Testing

Use Node’s test runner with `tsx`. Use `*.test.ts` in both workspaces. The viewer also accepts `*.test.mjs`. Cover expected behavior and rejected inputs. Run a focused regression locally with one worker.

```sh
node --import tsx --test --test-concurrency=1 packages/eco-campus/tests/dome-access.test.ts
```

For rendering changes, check the affected Views in Playwright after building. Use [GitHub Actions](.github/workflows/check.yml) for broad verification.

## Commits and Pull Requests

Write imperative subjects such as `Preserve door state when restoring a session`. Include a phase identifier when relevant. Open PRs against `main`. Explain the change, link related issues, list checks and outstanding limitations, and attach visual evidence for visible changes. Keep review screenshots out of Git.
