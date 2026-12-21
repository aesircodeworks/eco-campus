# Package toolchain

Use Node.js 24 with npm, the version family selected in [CI](../../.github/workflows/check.yml). Run `npm ci` at the root against [package-lock.json](../../package-lock.json). The library is a TypeScript 7 ESM package. The [compiler](../../packages/eco-campus/tsconfig.json) uses NodeNext resolution, strict ES2022 settings, JSON modules and declaration output. Production imports resolve through `dist/src`. Source-only test success cannot prove the published imports work.

| Dependency | Role |
| --- | --- |
| `three` ^0.187.0 | Required peer. Share one Three.js installation with the consuming application. |
| `@types/three` ^0.187.0 | Optional type peer for TypeScript consumers |
| `polyclip-ts` ^0.16.8 | Runtime polygon operations |
| `tsx` and Node test runner | Execute source-level test suites and verification scripts |
| Ajv 8.20.0 | Development validation of the offline Draft 2020-12 schema graph |
| Python 3.12 | Separate [master plan generation and drawing checks](../master-plan/README.md#rebuild-and-verify) |

Sources · [Package manifest](../../packages/eco-campus/package.json) · [Base compiler settings](../../tsconfig.base.json) · [Workspace commands](../../package.json)
