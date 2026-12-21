# Repository Guidelines

## Project Structure

- `packages/eco-campus/` contains the model package. Edit TypeScript in `src/` and find geometry, identity registers, and JSON Schemas in `assets/`. Start with the [model guide](docs/README.md).
- `apps/architectural-viewer/src/` contains the React and Three.js application. Import the model through public `@aesircodeworks/eco-campus` exports. Keep [viewer documentation](docs/architectural-viewer/README.md) in `docs/architectural-viewer/`.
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

## Coding and Model Conventions

Use strict TypeScript and ESM. Include `.js` extensions in relative package imports. Use camelCase for functions and PascalCase for types and React components. Format changed files with Prettier using two spaces, single quotes, trailing commas, no semicolons, and a 100-column print width.

Keep physical coordinates in EC-LOCAL metres (east, north, up). Convert to Three.js `(x, z, -y)` once. Preserve UUIDs, Reference Codes, and the [spatial hierarchy](docs/spatial.md). Obtain explicit approval before changing frozen contracts.

## Testing

Use Node’s test runner with `tsx`. Use `*.test.ts` in both workspaces. The viewer also accepts `*.test.mjs`. Cover expected behavior and rejected inputs. Run a focused regression locally with one worker.

```sh
node --import tsx --test --test-concurrency=1 packages/eco-campus/tests/dome-access.test.ts
```

For rendering changes, check the affected Views in Playwright after building. Use [GitHub Actions](.github/workflows/check.yml) for broad verification.

## Commits and Pull Requests

Write imperative subjects such as `Preserve door state when restoring a session`. Include a phase identifier when relevant. Open PRs against `main`. Explain the change, link related issues, list checks and outstanding limitations, and attach visual evidence for visible changes. Keep review screenshots out of Git.
