# Eco Campus npm release checklist

The 0.4.0 candidate contains the P03.11 model. Only the [library](../packages/eco-campus/package.json) targets the npm registry. The workspace root and architectural viewer stay private. The GitHub workflows run checks without publishing.

## Prepare the candidate locally

Use a clean checkout with Node 24, npm and tar. Run these commands from the repository root.

```sh
npm ci
npm run release:npm
```

The command runs the workspace tests, packs the library and checks the archive against the source tree. A temporary project installs that archive, compiles strict TypeScript, loads all public entry points, exercises the model and runs both Node examples. Only after success does the script copy the tested bytes and their SHA-256 checksum to `release/npm/`. If a run fails, any previous candidate may still be there.

The [package README](../packages/eco-campus/README.md) covers installation in another project. Use the archive under `release/npm/` for npm review. The separate `npm run release` command assembles the offline viewer bundle under `release/`.

## Inspect 0.4.0 without uploading

Run in a subshell from the repository root. The dry run uses the archive directly and skips lifecycle scripts.

```sh
(
  cd release/npm &&
  shasum -a 256 -c SHA256SUMS &&
  npm publish --dry-run --offline --ignore-scripts ./aesircodeworks-eco-campus-0.4.0.tgz
)
```

Review the name, version, target registry, access, tag and file list. Expect JavaScript, declarations, EC-P01 geometry, the package manifest, README and MIT license. Viewer files, master plan tooling and historical screenshots stay out of the package.

## Before authorizing publication

- Verify the dry run reports public access. The library and bundled geometry use the [MIT license](../packages/eco-campus/LICENSE). The [consumer test](../scripts/verification/consumer.mjs) checks the installed license against the repository copy.
- Confirm the intended npm identity with `npm whoami --registry=https://registry.npmjs.org/` and verify that it can publish under `@aesircodeworks` with the chosen access. A dry run cannot establish that permission.
- Check the version with `npm view @aesircodeworks/eco-campus@0.4.0 version` using the authorized account. An unauthenticated 404 cannot confirm availability.
- Review the release commit, check both GitHub workflows on that commit and rerun the candidate checks after any changes. Record the tested SHA-256 alongside the commit.
- Obtain explicit approval before uploading the verified archive or creating a release tag.
