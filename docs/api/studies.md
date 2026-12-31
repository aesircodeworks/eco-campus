# Site and engineering studies API

Beyond the core white model and integrated Destination assembly, `@aesircodeworks/eco-campus` exports opt-in design and engineering studies across dedicated subpaths. Each study has its own assumptions and boundaries — do not assume study geometry alters the default campus collision map or navigation graph.

For architectural assumptions and comparative figures, see [docs/systems.md](../systems.md) and [docs/P11.md](../P11.md).

## Site expansion

`@aesircodeworks/eco-campus/expansion` builds the optional 30 ha MP-X01 concept massing as a sibling of `campus.root` (same EC-LOCAL → Three.js transform).

```ts
import { Scene } from 'three'
import { createExpansion, journeys } from '@aesircodeworks/eco-campus/expansion'

const scene = new Scene()
const extension = createExpansion()
scene.add(extension.root)
extension.canopies.visible = false

const [east, north] = journeys.visitor.at(100) // metres from the terminal
const house = extension.footprints.get('H04')

extension.dispose()
```

- `expansionPlan` exposes the read-only 30 ha concept register.
- `journeys` provides read-only `visitor`, `resident`, `freight`, and `field` routes with distances in metres.
- Custom `journey()` paths require at least two distinct points with finite coordinates; `at(metres)` requires a finite distance.
- Supplies massing only — core navigation, collision, saved state, and climate APIs are untouched.

## Terrain and boardwalk network

`@aesircodeworks/eco-campus/terrain` builds relief, rainforest, seasonal water, and connected boardwalk decks beside the core campus. It already includes the 33 expansion building footprints (do not mount `/expansion` alongside `/terrain`).

```ts
import { Scene } from 'three'
import { createCampus } from '@aesircodeworks/eco-campus'
import { createTerrainSite, terrainJourneys, deckLevel } from '@aesircodeworks/eco-campus/terrain'

const scene = new Scene()
const campus = createCampus({}, { openDomeSills: true, omit: ['people'] })
const site = createTerrainSite()
scene.add(campus.root, site.root)

site.terrain.contours.visible = true
site.terrain.season(false) // low water (default is high)

const [x, y] = terrainJourneys.visitor.at(50)
const z = deckLevel('visitor', y, x)
const ground = site.terrain.heightAt(x, y)

site.dispose()
campus.dispose()
```

- Pass `{ openDomeSills: true }` to `createCampus` to interrupt the two base rings at the `D01` portal jambs; the default campus keeps continuous rings.
- The 2 m terrain grid has a cutout around the core campus — use core geometry for ground queries inside the cutout. Elsewhere, `heightAt(x, y)` interpolates rendered triangles.
- Seasonal water levels (`-1.38` m low, `-0.36` m high) are illustrative and independent of the building water model.
- For `deckLevel('freight', y, x)`, pass **both** `y` and `x` because the freight lane and raised receiving ramp overlap in northing at different elevations. Other journeys accept `deckLevel(key, y)`. Missing freight `x` or non-finite coordinates in `deckLevel`, `nearest`, or `heightAt` throw `RangeError`.
- `walkNetwork` (read-only) describes deck spans (plan length, signed grade, width, access, four corners — triangulate `0-1-2` and `0-2-3` — and neighbor indices).
- `stepOnDeck(index, x, y, dx, dy, radius)` steps a walker across connected spans with a rail margin (individual steps capped at `20` m) and returns the next span index and EC-LOCAL coordinates.
- The 60 m north approach proposes a `1.8` m resident lane and `2.8` m cart lane within the `5` m corridor. This study has no surveyed elevations, flood prediction, access enforcement, or vehicle dynamics.

## Safety study

`@aesircodeworks/eco-campus/safety` evaluates evacuation, lift access, assisted refuge bays, and stair headroom on the revised layout (`{ safetyStudy: true }`).

```ts
import { createCampus } from '@aesircodeworks/eco-campus'
import { reviewSafety } from '@aesircodeworks/eco-campus/safety'

const campus = createCampus({}, { safetyStudy: true })
const review = reviewSafety(campus)
const { zone } = review.levels[2].zones[0]

const exit = review.evacuation(zone, 'E01')
const arrival = review.access(zone, 'E08')
const west = review.westExit(zone)
const assisted = review.levels[zone.floor].toBay(zone, 'west')

console.log(exit.distance, arrival.connected, west?.distance, assisted?.distance)
campus.dispose()
```

- The default campus retains its original six modeled clearance constraints for comparison; `{ safetyStudy: true }` adds the revised interior layout and proposed west egress tower.
- West bridges, west stairs, and waiting bays are design studies outside the core free-walk and navigation meshes. A west trace combines a checked floor approach with bridge and stair centrelines to `P05`; an assisted trace stops at the turning pad beside the chosen bay with waiting positions reserved.
- Build a review once per furnished layout. It samples EC-LOCAL metres without moving doors or the lift, flooding a 12 cells/m floor grid (reserving the atrium and stair, including open door-leaf pockets, and checking shortcuts against rotated footprints). The frozen horizontal audit uses the same solver at 40 cells/m.
- An interrupted evacuation returns `distance: null`. Routine lift access returns no course for `RF`. Probes test modeled geometry only.

## Electrical study

`@aesircodeworks/eco-campus/systems/electrical` models floor boards, the 534-item equipment schedule, daily supply dispatch, and emergency reserve snapshots.

```ts
import {
  electricalDay,
  electricalCSV,
  schedule,
} from '@aesircodeworks/eco-campus/systems/electrical'

const day = electricalDay()
const powerLoss = electricalDay(undefined, {
  mode: 'outage',
  elapsedHours: 2,
  isolated: 'RF-WEST',
})
const atNoon = powerLoss.frames[72]
const csv = electricalCSV(powerLoss, 72)

// `schedule` has 50 branches, which hold the 534 items.
console.log(schedule.length, day.peak.kW, atNoon.essentialGapKW, csv.length)
```

- The first argument accepts P03.11 climate settings. Each of the 144 frames gives ten-minute mean loads in kW.
- Lighting comes from fixtures/strips, cooling from per-floor requests, fans from occupancy and vent position, and pumps from water volumes; plug loads and lift duty are allowances. Normal runs dispatch PV and site storage against this schedule inside the study only.
- `boards`, `schedule`, and `supply` describe schematic EC-LOCAL connections.
- `mode: 'outage'` samples a fixed `elapsedHours` after losing normal power at each clock step; `'depleted'` disables both supplies. Both return `null` for daily consumption and site capacity totals.
- `isolated` excludes one branch from the start of the scenario. Always inspect `essentialGapKW` even when emergency reserve remains. Ratings and schematic positions require engineering review.

## Stormwater study

`@aesircodeworks/eco-campus/systems/stormwater` runs 48-hour drainage, storage, recovery, and conditional `W2` transfer trials over 288 ten-minute intervals.

```ts
import { stormRun, stormCSV, siteSun } from '@aesircodeworks/eco-campus/systems/stormwater'

const local = stormRun({ event: 'april' })
const stress = stormRun()
const trial = stormRun({ transfer: true, receiverFill: 50 })

console.log(local.totals.rain, stress.last.uncontained, trial.last.uncontained)
const noon = siteSun('2024-04-11', 12)
const csv = stormCSV(trial)
```

| Option                            | Values / Default                                               | Meaning                                                                                                                                  |
| --------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `event`                           | `'april'`, `'august'`, `'may'`, `'twin'`, `'stress'` (default) | Default reproduces two 100 mm synthetic storms with vented `D01`, 40% cistern, empty gallery/vault, normal power, and `W2` disconnected. |
| `closed`                          | `boolean`                                                      | Switches from vented dome to a single 12° collector.                                                                                     |
| `fill`, `reserve`, `receiverFill` | `0`–`100` (%)                                                  | Initial fill of cistern, gallery+vault combined, and `W2` receiver.                                                                      |
| `transfer`                        | `boolean`                                                      | Enables the finite `W2` sensitivity transfer trial (no authorized discharge or infiltration assumed).                                    |
| `fault`                           | `'normal'`, `'outage'`, `'reuse'`, `'recovery'`, `'transfer'`  | Applies a fault condition for the entire 48-hour run.                                                                                    |

- Each frame begins at elapsed hour `t`; water volumes (m³) and cumulative balances are reported at interval end.
- `water.excess` and `dirtyExcess` are incremental per interval; `uncontained` is cumulative; `error` is the mass-balance residual; `firstSpill` is `undefined` when the run is fully contained.

## Building climate, water, energy, and lighting

Standalone P03.11 subsystem studies are available at:

- `@aesircodeworks/eco-campus/systems` — service shafts, plumbing, and ventilation routes
- `@aesircodeworks/eco-campus/systems/lighting` — daylight and fixture schedules
- `@aesircodeworks/eco-campus/systems/water` — rainwater harvesting and irrigation
- `@aesircodeworks/eco-campus/systems/energy` — PV and battery dispatch
- `@aesircodeworks/eco-campus/systems/climate` — coupled 48-hour thermal/water/energy simulation

See the [environmental systems example](../../examples/environmental-systems/index.mjs) and [docs/systems.md](../systems.md) for scenario assumptions.

## Coordination and annual replay

- Import `coordinate`, `occupancy`, `clashCSV`, and `occupancyCSV` from `@aesircodeworks/eco-campus/coordination/geometry` to omit the annual weather dataset from your bundle.
- Import `coordinate`, `occupancy`, `annual`, `clashCSV`, `occupancyCSV`, and `yearCSV` from `@aesircodeworks/eco-campus/coordination` for full reports including the 2024 Manaus annual replay.
- Pass a `core` created with `{ safetyStudy: true }`. Call `coordinate(core, false)` to keep baseline routes; the default comparison evaluates revised members and envelopes without mutating the scene.
- The annual replay parses its weather series on first use. `yearCSV` exports mean temperature and relative humidity per period, while in-memory `temperature` and `humidity` fields hold sums of hourly readings.

## Site and hourly weather

### Fictional site and solar geometry

MP-X01 uses **2.60° S, 60.55° W** and **85 m** nominal elevation for sky and clock calculations (no survey tie). EC-LOCAL stays in metres with `+X` east, `+Y` true north, and `+Z` up.

`siteSun` implements the [NOAA fractional-year equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) in Manaus civil time (`UTC−04`), returning geometric altitude and clockwise azimuth from true north. `bearing` is relative to project north (currently aligned to true north).

### INMET A101 dataset and attribution

Both the three 48-hour stormwater excerpts (`/systems/stormwater`) and the annual 2024 replay (`/coordination`) are adapted from INMET automatic station **A101, Manaus** (3.10333° S, 60.01639° W, 61.25 m), sourced from:

> Iporã Possantti and Rafael Barbedo, [_A mirror dataset designed for hydrometeorological time series analysis in Brazil_](https://doi.org/10.5281/zenodo.14925215), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

This weather data retains its CC BY 4.0 license independently of the MIT-licensed package code and geometry. Observations represent regional conditions; canopy wind, sub-hourly peaks, and long-term storm frequencies remain unknown.

### Reproducing the extracts

- **48-hour stormwater excerpts (`inmet_autoh_db.parquet`):** Filter `station_id` to `A101`, convert UTC `datetime` to `UTC−04`, and keep 2024 local timestamps. Round hourly precipitation `p` (mm), dry-bulb temperature `temp_db` (°C), relative humidity `rm` (%), wind speed `ws` (m/s), and direction from true north `wd` (°) to one decimal. Require all five fields finite within `0–400`, `0–55`, `0–100`, `0–90`, and `0–360` respectively with no gap filling (8,702 distinct hours). Require complete 48-hour pairs from `01:00` day one through `00:00` following day two (262 complete pairs). Select the wettest pair in April, the first rain-free pair in August, and the wettest pair across the screened year. `stormRun` spreads each hourly rainfall total across six equal 10-minute steps and holds other end samples constant; `stormCSV` includes source timestamps, station, credit, and link. Synthetic comparisons (`twin`, `stress`) retain the P03.11 solar clock without assigning dated observations.
- **Annual 2024 replay:** Selects Manaus 2024, converts UTC hour ends to local time (`UTC−04`), rounds to tenths, and leaves gaps empty (see [weather_year.py](../../scripts/verification/weather_year.py)). At run time, [annual.ts](../../packages/eco-campus/src/coordination/annual.ts) estimates each missing hour from the nearest available day at the same hour.
