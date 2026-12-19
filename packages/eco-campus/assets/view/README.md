# Representation and View v1

Marco approved and froze the [v1 contract](v1.md) on 19 December 2026. Its five JSON Schemas share the frozen identity and Navigation v1 dependencies. D15 sets the signed distance tolerance to 10⁻⁶ m. The tests verify the five versioned URNs and file digests. Preserve this baseline when introducing future versions.

Use the pinned workspace dependencies and run from the repository root.

| Command | Result |
| --- | --- |
| `npm run test:view-review` | Single-worker Node tests including Ajv 2020-12, the model survey and negative cases |
| `npm run --silent inspect:view-review` | JSON summary by Rank and distance tolerance |
| `npm run --silent inspect:view-review -- --all` | Summary plus all 388 rows, UUIDs, sampled planes and missing associations |

The scripts read the local package source. They require no renderer, browser, credentials or network. The review command exercises the four saved Revision 3 View examples and the Visibility example in `tests/view-review/revision-3.json`. Each validation stage is observable. A shape match alone does not grant travel or imply renderer support.

## D15 sampling protocol

1. Build the physical Tree Building Levels and atrium, plus the other 40 detailed Facility models. Use EC-LOCAL children before the Three.js Y-up display conversion. Omit the studio, opening clones, alternative study overlays and duplicate massing. Apply each mesh and instance transform.
2. Read the nearest explicit spatial address and propagate evidence up its frozen parent chain. A list of selectable IDs supplies no triangle ownership. Never distribute a parent's geometry over its untagged children. Lack of evidence yields `unverified`.
3. Weld equal vertex positions and find edge-connected, nondegenerate triangle components within each mesh instance. A point contact cannot join two components. For a plane to pass, one such component needs vertices strictly beyond the distance tolerance on both sides. Along the connected faces, the cut then crosses a triangle or follows a shared edge with nonzero length. Two disconnected objects on opposite sides are insufficient.
4. Positive Footprint and vertical silhouette Area require a nonzero triangle determinant in the relevant coordinate pair. Evaluate the four cardinal bearings. No distance epsilon is applied to Area. These are existence tests, not measurements of total Area.
5. Test a horizontal cut at the base Level datum plus 1.2 m (use absolute Z = 1.2 m for Site, Zone and Facility), and a vertical Section halfway between minimum and maximum X. These are probes. A miss at one plane does not exclude all possible planes.
6. For X and Z separately, choose the component with greatest span. Test a plane through its midpoint, then graze its outer face at fixed signed depths −1, 0, 0.5, 2 and 20 micrometres. Positive depth points inward. Repeat the same planes at 0.1, 1 and 10 micrometres. `changedStandard` and `changedInteriors` identify sensitivity by Entity. Grazing controls isolate the effect of the approved distance threshold.
7. Check the Tree Building's actual 8 m display separation. For the Circular Forum, locate both Level groups by UUID. Move each one alone, then apply the ordered offsets together. Check the world matrix of every mesh, including the stationary ramp and central stair. Restore the transforms and check them again. The review also exercises a second separation with and without seating.
8. Independently sample upward surfaces near Level datums with the physical locator. Ray-test exterior Targets on shared paving. `minContactDistanceM` reports the smallest matching distance found for the address. Contact establishes a sample position only. It cannot certify a complete mesh assignment.
9. Corroborate the original 161 missing assignments against the independent physical locator. Compare transformed triangle centroids, check the total upward Area of each repartitioned slab and sample built components in the Tree Building, Forum and Immersive Dome. The `assignmentSampled` flag marks this targeted cross-check, including the Ancestors of each confirmed record. Other rows can still have directly measured geometry. The test pins the original Reference Code ranges and fails if any of them lack either check.

The evidence is limited to the selected architectural meshes and explicit associations. In particular, the Site and Zones include descendant architecture. The survey does not establish completeness of terrain, occlusion, every possible cut, or seamless topology between separate meshes. Treat counts as a reproducible review of this model revision. Keep geometry decisions separate from renderer availability and operational access.
