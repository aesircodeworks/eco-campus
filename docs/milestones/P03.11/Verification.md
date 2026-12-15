# P03.11 · Original milestone verification

These results and checksums belong to the original release. See the [workspace checks](../../../README.md#verification) for the package split.

The standalone viewer was tested offline in Chrome with software WebGL using temporary browser profiles. The checks use desktop and phone viewport sizes. The water checks compare canvas pixels after the tank level changes and during flow playback. The lighting tests compare rendered pixels with shadows and artificial light enabled and disabled.

| Check | Result |
| --- | --- |
| Automated tests | 96 passed, 0 failed |
| Coupled climate simulation | 48 combinations × 288 intervals checked for electrical and water balance |
| Climate tables | 96 full-run results, 576 interval balances for power and 576 for water |
| Interval history | Time order, storage continuity and totals match both equinox reference durations |
| Water budget | 40,804 input combinations balanced, including both collection options |
| Water registers | 22 flow traces, 3 zones, 18 events, 12 recovery examples |
| Previously modeled plan overlaps above 1 mm | 0 |
| Existing interior service centerline intersections with frame | 0 |
| Proposed water centerline intersections with frame | 0 |
| Horizontal circulation checks | 768 of 768 linked |
| Unchanged registers | 24 match P03.10 after updating revision labels |
| Energy registers | 122 transoms, 430 modules, 144 balanced hours and 576 floor results |
| Fixture points | 458 across five groups |
| Solar samples | 207 across three seasonal paths |
| Saved views | 127 |
| Frozen P03.10 checksums | 456 of 456 matched |
| Clean install and build | Viewer, route data and all 27 CSV files matched byte for byte |

## Browser checks

| Coverage | Command | Result |
| --- | --- | --- |
| Climate playback, weather changes, recovery, two storms, dome comparison and mobile | `npm run test:climate` | Passed |
| Airflow, heat, shades, transoms, solar, storage and phone | `npm run test:energy` | Passed |
| Water views, tank level, animated flow, valves, weather and phone | `npm run test:water` | Passed |
| Playback, circuit controls, keyboard and phone | `npm run test:lighting-controls` | Passed |
| Sun, shade, seasons and electric light in nine views | `npm run test:lighting` | Passed |
| Circulation plans and destination counts | `npm run test:circulation` | Passed |
| Structural inspection and export | `npm run test:frame` | Passed |
| Tree, canopy and atrium | `npm run test:tree` | Passed |
| Roof garden, terraces and outdoor systems | `npm run test:landscape` | Passed |
| Façade, eight doors and entrance walk | `npm run test:envelope` | Passed |
| Stairs, elevator, roof arrival and cancellation | `npm run test:vertical` | Passed |
| Navigation, floor transitions and PNG capture | `npm run test:browser` | Passed |

## Interpretation

The tests verify model behavior and consistency. Ten-minute climate steps carry all four thermal states, battery charge, cistern, gallery and vault across midnight. Rainfall and weather are illustrative. Site records, repeated-storm drainage capacity and an emergency discharge route require confirmation. Energy checks cover wind, stack flow, solar response, storage limits and hourly power conservation. Temperatures and power are scenario estimates. The water checks cover vault recovery, endpoint continuity, gravity gradients, approach clearances at the 13 drops, water conservation and irrigation allocation. The frame check casts along the service and water centerlines in both directions, excluding slabs and the protected root volume. Water routes are checked separately against the 8 m root reserve. Further design must confirm sleeve and pipe clearances, foundations, infiltration, discharge and hydraulic sizing. The sun study assumes 23.5° south and project north. Site-specific daylight, glare, heat gain and electrical loads require further analysis. The circulation checks cover horizontal paths. RF access remains by stair from L03.

## SHA-256 records

Viewer HTML `341620735057d3141543a926c4009dfd44e095fc759788faca0635348920cd9d`

Frozen P03.10 archive `48aeef39b457bc14409efa2002b99360e262dab1afa58a6c8a8b037fe4bac1b1`
