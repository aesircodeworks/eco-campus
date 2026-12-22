# Package boundaries and data provenance

## At runtime

The package operates on local inputs. The caller supplies the Three.js scene, clock, command source and persistence medium. There is no built-in identity provider or network service for bookings. A [session](../../packages/eco-campus/src/destination/session.ts) validates the values supplied by its caller. Actor Roles, Individual Grants and a reservation record are distinct. The caller must establish who may act and supply appropriate grants. Treat session snapshots as state, never as proof of authorization.

`alignDoor(kind, offset, heading)` computes a stationary registration transform at the [apron anchors](../spatial.md). The offset is local XYZ in metres and heading is clockwise from north. The transfer ledger records party, kind, count and destination. Placement feasibility still depends on measured door offsets and vehicle envelopes.

## Inputs and distribution

| Input                                                         | Handling                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [P01 and MP-X01](../../packages/eco-campus/assets/geometry/)  | JSON is bundled. The drawing tools have their own pinned environment. The duplicate MP-X01 JSON under the plan folder must match the package copy.                                                                                                                                                                                      |
| [Weather series](../../scripts/verification/weather_year.py)  | Runtime uses the local extract. Rebuilding the extract requires source station data. Preserve attribution to Iporã Possantti and Rafael Barbedo, dataset DOI 10.5281/zenodo.14925215 under CC BY 4.0. [Selection and transformations](../api/studies.md#site-and-hourly-weather) differ between the short events and the annual replay. |
| [Schema graph](../../packages/eco-campus/src/view/schemas.ts) | Resolve versioned URNs locally. A consumer supplies its own validator. The package does not need an online schema registry.                                                                                                                                                                                                             |
| [npm candidate](../npm-release.md)                            | Use the tested archive digest and source revision. The model code is [MIT licensed](../../packages/eco-campus/LICENSE). The weather data retains its own license.                                                                                                                                                                       |

For security issues follow the [private reporting process](../../.github/SECURITY.md). Avoid embedding credentials or operational records in examples.
