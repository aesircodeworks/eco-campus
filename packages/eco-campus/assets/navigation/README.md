# Eco Campus navigation v1

**Approved and frozen · 18 December 2026 · Base `753c901` with the reviewed working changes**

[The dictionary and relationship model](v1.md) and [checksum manifest](baseline-v1.json) define the v1 baseline. Changes require Marco’s approval. The frozen spatial hierarchy and its 388 Entities remain the source of all Subject identifiers.

Both session resolvers use the [production register](../../src/navigation/register.ts) and [explicit allocations](../../src/navigation/allocation.ts). The [navigation API guide](../../../../docs/api/navigation.md) shows the TypeScript API. [Migration tests](../../tests/navigation-review/migration.ts) compare the complete live document with the independent review fixtures and the pre-migration fingerprint, including record order. They also verify the 17 schema exports.

## Reproduce

Use the repository root and Node 22.22.3 with npm 10.9.8 or a compatible project toolchain. In a fresh checkout, first run `npm ci`. The lockfile pins Ajv 8.20.0 as a development dependency. The checks use the TypeScript sources directly and resolve every schema locally.

```sh
npm run test:navigation-review
npm run --silent inspect:navigation-review
```

The first command uses one Node test worker and exits nonzero on failure. The second writes the two live graphs as one validated JSON document to stdout. It leaves the working tree alone. For a smaller view with jq, run the following command.

```sh
npm run --silent inspect:navigation-review | jq '.value.graphs[] | {context, points: (.points|length), connections: (.connections|length), defaults: (.defaults|length), compatibility: (.compatibility|length)}'
```

| Graph                  | Points |         Connections | Default Resolutions | Compatibility inputs |
| ---------------------- | -----: | ------------------: | ------------------: | -------------------: |
| Exterior               |     97 | 1,010 path segments |                 130 |                  432 |
| Tree Building interior |     70 |      34 Transitions |                  75 |                  249 |

The snapshot lists registered paths and Transitions. The interior mesh supplies walkable Regions and Approaches at query time. Its temporary polygon and Region numbers never identify a spatial Entity.

## Frozen decisions

1. **D01 · Points and Transitions.** The 167 Navigation Points have 155 distinct Subjects. The 24 doors, four stair flights and six elevator journeys have two sides each. Door sides use the portal orientation, even on a reverse route. Vertical sides share 12 physical approaches. Only E01 and E08 link an exterior gate to an interior door. Address a side through its Transition. No new spatial rank is introduced.
2. **D02 · Defaults.** [Explicit defaults](../../tests/navigation-review/defaults.json) give 204 Entities 205 rules. Each Entity has at most one per context. `L00`, `ECO-LVL-000001` and its UUID pick B01 outside. Inside they select the union of eligible arrival Regions for the Ground Level. Never substitute a parent, a nearby point or a fixed landing. The Roof requires stairs.
3. **D03 · Identity.** [Point mappings](../../tests/navigation-review/points.json) give each Subject a role and, where required, a code. The 40 entries, 11 gates, 108 activities, three transfers and five waypoints use seven codes across three repeated Subject–role pairs. A2 is a transfer while both its Facility and Ground Level retain their defaults. Geometry checks containment independently of the declared Subject. The 70 interior Targets come from `destination.target`. The mesh chooses the usable Approach.
4. **D04 · E08.** The Public gate allows a visitor to start and end there when open. From other exterior points the counts for visitor, hosted, resident and service are 0, 0, 71 and 24. The two approaches retain Resident and Service restrictions. Both session resolvers require `Open` at the threshold, including after restoring a snapshot. An opening or closing door stays unavailable even if `mesh.available()` reports enough physical clearance. The same rule applies to room and terrace doors.
5. **D05 · Access.** The register includes 10 Public, 45 Hosted, seven Private and eight Service activities. The two Ground Level vertical approaches are Public and the ten upper approaches are Hosted. Doors use the Level policy outside and the room policy inside when a room is registered. Vertical journeys specify Hosted and have a policy on each side. Private requires a matching actor and resource grant in addition to the resident role. The live interior resolver has no actor parameter. Grant issuance, maintenance exceptions and emergency operation await separate approval.
6. **D06 · Rain.** All 24 bindings for B05, E05, B05.inside, B06, E06 and the bowl close in both directions and at rest. The Forum steps and ramp close. `west-exit` and the public P02 through route stay reachable. The suite also checks reopening.

## Read the schemas

Start with the [register](navigation-register.schema.json) and [reference](navigation-reference.schema.json). Each schema has its own Draft 2020-12 `$id`. Both top-level documents carry the namespace, version, type and value. Nested records reuse the same definitions.

| Files ending in `.schema.json`                                  | Contract                                                                                                  |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `navigation-register`, `navigation-context`                     | Graph scope, Site or Facility and the four record collections                                             |
| `navigation-reference`, `navigation-point`, `physical-position` | Explicit Subject UUIDv7, purpose, optional discriminator, EC-LOCAL Target in metres and Containing Entity |
| `endpoint`, `default-resolution`, `compatibility`               | Point, Transition Side or Level, scoped defaults and exact Legacy Keys                                    |
| `connection`, `transition`, `approach`, `movement-profile`      | Physical links, two named sides, mesh selections and movement constraints                                 |
| `access-policy`, `individual-grant`                             | Class, roles, grant requirement and host-supplied permission                                              |
| `route-request`, `route`, `route-evaluation`                    | Endpoints, actor, profile, ordered links, authorization, availability and traversability                  |

The first shape check accepts the same UUIDv7 spelling as the [frozen spatial schema](../identity/spatial-identity.schema.json). Canonical UUIDs are lowercase. Normalize before matching or enforcing uniqueness. Legacy Keys remain exact, including case, punctuation and leading zeros. A code is required only for a repeated Subject and role. Omission always means the uncoded reference. Site-specific combinations belong in the registry.

## Audit trail

- [Review tests](../../tests/navigation-review.test.ts) check all six frozen files, 388 Entities, all current references, policy rules and invalid combinations. [The fixture loader](../../tests/navigation-review/registry.ts) compiles the schemas locally. [Assembly](../../tests/navigation-review/assemble.ts) expands compact reference codes into UUIDs.
- [Exterior](../../tests/navigation-review/exterior.json) contains 97 source keys, 260 Entity inputs, one Level drawing key and 74 composites, including both forms of `.sample`. [Interior](../../tests/navigation-review/interior.json) contains 210 activity inputs, 15 Level inputs and 24 door keys. The five shared strings are E01, E08 and the three forms of L00. The 681 bindings cover 676 distinct strings.
- [Transition fixtures](../../tests/navigation-review/transitions.json) and [live checks](../../tests/navigation-review/model.ts) verify the default mesh, portal orientation, disconnected landings, gate state, rain and all 70 activities from each entrance. With doors open, 58 activities have a step-free route from each entrance.
- [All 42 historical inputs](../../tests/navigation-review/rejections.json) record the expected rejection stage. [Replay](../../tests/navigation-review/replay.ts) uses the withdrawn draft.2 schema and its 97 references for the first 24 structural and six registry failures. The later 179-reference proposal contributes four structural and eight registry failures. Its [12 historical landings](../../tests/navigation-review/historical-landings.json) appear only in replay. Current tests separately reject an unknown stair and elevator access to the Roof.

The suite checks the approved model revision and the default pedestrian profile. It does not certify arbitrary routes or authorize visitors. Path segment keys are local to a graph build. The package exports the live register and schemas. The review fixtures remain test-only.
