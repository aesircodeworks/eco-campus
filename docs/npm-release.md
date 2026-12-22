# Eco Campus npm release checklist

The [library](../packages/eco-campus/package.json) is the only publishable workspace. Its version is `0.7.0`. Identify the tested archive by commit and digest. The workflows do not publish to npm.

## Prepare the candidate locally

Use a clean checkout with Node 24, npm and tar. Run these commands from the repository root.

```sh
npm ci
npm run release:npm
```

The command runs the workspace tests, packs the library and checks the archive against the source tree. A temporary project installs that archive, compiles strict TypeScript, loads all public entry points, exercises the model and runs the example programs selected by the script. Only after success does the script copy the tested bytes and their SHA-256 checksum to `release/npm/`. If a run fails, any previous candidate may still be there.

The [package README](../packages/eco-campus/README.md) covers installation in another project. Use the archive under `release/npm/` for npm review.

## Inspect 0.7.0 without uploading

Run in a subshell from the repository root. The dry run uses the archive directly and skips lifecycle scripts.

```sh
(
  cd release/npm &&
  shasum -a 256 -c SHA256SUMS &&
  npm publish --dry-run --offline --ignore-scripts ./aesircodeworks-eco-campus-0.7.0.tgz
)
```

Review the name, version, target registry, access, tag and file list. Expect JavaScript, declarations, both geometry registers, five identity registers, the spatial schema, 17 navigation schemas, five View schemas, the manifest, README and MIT license. Preserve [weather data attribution](../packages/eco-campus/README.md#license-and-data-attribution) (extraction details in [docs/api/studies.md](api/studies.md#site-and-hourly-weather)).

## Before authorizing publication

- Verify the dry run reports public access. The library and bundled geometry use the [MIT license](../packages/eco-campus/LICENSE). The [consumer test](../scripts/verification/consumer.mjs) checks the installed license against the repository copy.
- Confirm the intended npm identity with `npm whoami --registry=https://registry.npmjs.org/` and verify that it can publish under `@aesircodeworks` with the chosen access. A dry run cannot establish that permission.
- Check the version with `npm view @aesircodeworks/eco-campus@0.7.0 version` using the authorized account. An unauthenticated 404 cannot confirm availability.
- Review the release commit, check the applicable GitHub checks on that commit and rerun the candidate checks after any changes. Record the tested SHA-256 alongside the commit.
- Obtain explicit approval before uploading the verified archive or creating a release tag.
