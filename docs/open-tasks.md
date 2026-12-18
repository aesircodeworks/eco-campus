# Eco Campus · Open tasks

**14 December 2026** · Baseline **P03.11** · **67 open tasks** at issue

[Tree building](#tree-building) · [Structure](#structure) · [Services](#services) · [Water](#water) · [Climate and energy](#climate-and-energy) · [Planting](#planting) · [Campus](#campus) · [Site](#site) · [Roadmap](roadmap.md)

## Where to start

**[P11 milestone](milestones/P11/README.md) · 16 December 2026.** The P03.15–P11 concept register tracks the latest checks and remaining work. The issue count above is historical. Prioritize B07 services, access flags, receivers and emergency overflow, energy shortfall and aircraft interface. Retain the original IDs for specialist review.

**[Frozen design study · P03.14](milestones/P03.14/README.md) · 16 December 2026.** The [Stormwater layer](../apps/architectural-viewer/README.md#stormwater--p0314) uses MP-X01 north and Manaus A101 records. Vented D01 is the working comparison. The closed case collects only one sector. First flush is isolated and the W2 trial is off by default. The emergency route remains open under WTR-01.

**[Frozen design study · P03.13](milestones/P03.13/README.md) · 15 December 2026.** The [Electrical layer](../apps/architectural-viewer/README.md#electrical--p0313) traces 534 entries on 50 circuits. See the [site allowance and emergency assumptions](../apps/architectural-viewer/README.md#assumptions-for-the-p107-review). CLM-09 and CLM-11 stay open while the ratings, supply, routing and lighting concept are provisional.

**[Frozen design study · P03.12](milestones/P03.12/README.md) · 15 December 2026.** The [Safety layer](../apps/architectural-viewer/README.md#safety--p0312) records 140 original exit alternatives plus 58 west traces and 116 approaches to assistance bays. All six model conflicts have been addressed. BLD-04 is documented. BLD-01–03 remain open for specialist review.

Two decisions affect several parts of the building. **CLM-01** determines where rain lands and how air moves through the main dome. **WTR-01** addresses the **67.62 m³** left uncontained in the two-storm stress test. The [water comparison](#water) records the exact scenario.

The [P03.11 verification report](milestones/P03.11/Verification.md) records 96 passing automated tests, 12 passing browser suites and 768 connected horizontal routes. Those checks establish how the model behaves. Accessibility, structural performance and site drainage still need design review.

## Using this checklist

The priorities below are suggestions. At issue, 22 tasks have high priority, 27 have medium priority, one is for future study and 17 campus and site tasks are unranked. The roadmap is a proposed sequence and adds no tasks to those counts.

When closing an item, tick its box and add the milestone or a link to the decision, drawing or test result. Keep the task ID so earlier references remain useful. Maintain this document outside the frozen milestone folders.

## Tree building

**B01 · 8 tasks** · [Building notes](milestones/P03.11/Building.md) · [View floor plans and circulation](../apps/architectural-viewer/README.md#tree-building) · [Vertical circulation](milestones/P03.11/EC-P03.11-Vertical.csv)

### High priority

- [ ] **BLD-01** Review fire safety, available exits and evacuation routes from every occupied level, including the roof garden. The proposed second descent reaches P05. Verify common travel, independence, smoke protection under the dome, capacity, onward discharge and emergency door operation. Validate the eight waiting positions, call system, responders and handover plan.
- [ ] **BLD-02** Check wheelchair turning, door approaches and elevator boarding beyond the horizontal route tests. The six geometric changes passed the model checks. Review the two adjacent turning pads, storage capacity, lateral approaches, occupied furniture, sill gaps and lift controls.
- [ ] **BLD-03** Check stair headroom, landings, handrails and guards, including their supports and connections. Review east landings, the four new bridges, west switchbacks, foundations, edge conditions, anchorages and guard loads.

### Medium priority

- [x] **BLD-04** Document the accessibility and evacuation implications of stairs-only access from L03 to the roof. [P03.12 records the L00 alternative and the proposed assisted evacuation strategy](../apps/architectural-viewer/README.md#geometry-review--15-december-2026).
- [ ] **BLD-05** Coordinate the elevator pit, overhead clearance, drive, equipment and controls with the L03 limit.
- [ ] **BLD-06** Recheck circulation with chairs occupied or pulled out and service carts in use.
- [ ] **BLD-07** Review acoustic separation between workspaces, meeting rooms and service rooms.
- [ ] **BLD-08** Detail door hardware, weather seals, thresholds and entrance drainage.

## Structure

**7 tasks** · [Structural concept](architecture/structure.md) · [Current frame](milestones/P03.11/EC-P03.11-Structure.csv) · [Floor projections](milestones/P03.11/EC-P03.11-Projections.csv)

### High priority

- [ ] **STR-01** Review the L02 cantilever. The maximum slab projection past L01 is 7.28 m. The longest modeled edge beam extension is 7.96 m, measured from the façade ring.
- [ ] **STR-02** Trace how loads transfer through the offset columns, radial beams and rings down to the foundations.
- [ ] **STR-03** Establish how the asymmetric frame resists lateral loads and twisting.
- [ ] **STR-04** Confirm soil and groundwater conditions, foundation locations and offset footings against the surveyed root zone.
- [ ] **STR-05** Verify roof and terrace loads with saturated planting beds, occupants and equipment.

### Medium priority

- [ ] **STR-06** Coordinate the L01 overhang above W02 and the L02 overhang above W01 with supports, headroom, drainage and the approach path.
- [ ] **STR-07** Detail structural connections, slab openings and sleeves. Check clearances using the full dimensions of the services.

## Services

**8 tasks** · [Plumbing and ventilation concept](architecture/services.md) · [Service routes](milestones/P03.11/EC-P03.11-Services.csv) · [Shafts](milestones/P03.11/EC-P03.11-Shafts.csv)

### High priority

- [ ] **MEP-01** Extend the ventilation concept beyond the current roof connections inside D01. Define plant capacity, distribution routes and shell penetrations.
- [ ] **MEP-02** Locate outdoor air intakes, room exhausts and plumbing vents. Review replacement air paths, separation and fire strategy.
- [ ] **MEP-03** Confirm incoming water and sewage connection points, elevations and routes past foundations and roots.
- [ ] **MEP-04** Check pipe and duct sizes, fittings, insulation and access space against the frame and slabs in 3D. Current checks follow centerlines.

### Medium priority

- [ ] **MEP-05** Verify waste pipe slopes, traps, vent connections and cleanout access.
- [ ] **MEP-06** Allocate space for hot water, metering, isolation valves and backflow protection.
- [ ] **MEP-07** Check inspection access, working space and replacement routes for service equipment.
- [ ] **MEP-08** Confirm the café operating brief and review its long vent route, drainage and any kitchen pretreatment needs.

## Water

**8 tasks** · [Water study](milestones/P03.11/Water.md) · [Climate runs](milestones/P03.11/EC-P03.11-Climate-Runs.csv) · [Water routes](milestones/P03.11/EC-P03.11-Water-Paths.csv)

| P03.11 rainfall scenario | Duration | Uncontained water |
| --- | ---: | ---: |
| One 60 mm storm | 24 h | 0.00 m³ |
| Two 60 mm storms | 48 h | 0.00 m³ |
| Two 100 mm storms | 48 h | **67.62 m³** |

These illustrative runs use the vented dome, exposed decks, automatic controls and equinox weather. No infiltration or off-site discharge is assumed. The stress case reports excess volume. It does not establish a peak flow rate or a required tank size.

### High priority

P03.14 reproduces 67.62 m³. Dry-interval transfer to an empty trial store at W2 reduces the modeled spill to zero. Starting half full leaves 7.62 m³ and loss of normal power leaves 69.44 m³. The [trial and its limits](../apps/architectural-viewer/README.md#what-the-scenarios-show) leave WTR-01–08 open. Coordinate a permitted receiving system with P04, P10.1 and P10.7.

- [ ] **WTR-01** Identify a permitted emergency overflow route and receiving point. Retest the two-storm case with the proposed route.
- [ ] **WTR-02** Define where the first flush of roof runoff goes and how it is handled separately from stored irrigation water.
- [ ] **WTR-03** Test the cistern, gallery and vault against local storm sequences, partially occupied storage, recovery time and freeboard.
- [ ] **WTR-04** Confirm peak flows, pipe sizes, pump duty and head, sump isolation, backflow protection and discharge points.

### Medium priority

- [ ] **WTR-05** Check infiltration potential, groundwater levels, maintenance access and paving loads over buried storage.
- [ ] **WTR-06** Define treatment and water quality requirements for irrigation reuse.
- [ ] **WTR-07** Refine zone demand and irrigation timing. Verify how quickly storage recovers between storms.
- [ ] **WTR-08** Detail terrace waterproofing, deck build-up, collector slopes, downpipe supports and outlets.

## Climate and energy

**12 tasks** · [Climate simulation](milestones/P03.11/README.md) · [Energy](milestones/P03.11/Energy.md) · [Lighting](milestones/P03.11/Lighting.md)

### High priority

- [ ] **CLM-01** Choose a vented, closed or hybrid strategy for D01. Document which surfaces collect rain, where air enters and exits, and how the shell supports solar panels. P03.11 compares vented and closed cases.
- [x] **CLM-02** [MP-X01 and P03.14](../packages/eco-campus/README.md#site-and-hourly-weather) set the fictional sky at 2.60° S, 60.55° W and +Y true north. The P03.11 comparison retains 23.5° S.
- [ ] **CLM-03** P03.14 adds three 48-hour Manaus A101 series. Check canopy conditions, sub-hourly rainfall and long-term spacing before calibrating the wider climate model.

### Medium priority

- [ ] **CLM-04** Set comfort and ventilation targets. Check airflow around the tree, through partitions and across occupied floors.
- [ ] **CLM-05** Incorporate humidity, leakage, glazing properties and actual material performance into the thermal model.
- [ ] **CLM-06** Validate solar panel shading, mounting, structural support and expected annual production.
- [ ] **CLM-07** Review battery location, capacity, power limits and charging schedule against generation and demand.
- [ ] **CLM-08** Compare automated and fixed controls using cooling demand, comfort and grid imports together. In the vented 48-hour reference run, automation cuts cooling electricity but increases grid imports by 7.6 kWh.
- [ ] **CLM-09** Replace estimated loads with equipment schedules for lighting, ventilation, cooling, pumps and the elevator.
- [ ] **CLM-10** Evaluate daylight, glare, heat gain, fixture output and indoor illuminance.
- [ ] **CLM-11** Develop electrical distribution, circuit loads, grid and storage connections, and emergency lighting.

### Future study

- [ ] **CLM-12** Extend the coupled simulation to a full year using site weather, equipment schedules and the selected dome strategy.

## Planting

**7 tasks** · [Tree and atrium](milestones/P03.11/EC-P03.11-Tree.csv) · [Roof garden and terraces](milestones/P03.11/EC-P03.11-Landscape.csv) · [Deck drainage and irrigation](milestones/P03.11/EC-P03.11-Deck-Water.csv)

### High priority

- [ ] **PLT-01** Select the central tree species against site conditions, mature size and the available growing space.
- [ ] **PLT-02** Confirm the root protection area with an arborist. The 8 m radius in the model is provisional.
- [ ] **PLT-03** Check mature trunk, branches and canopy against each atrium opening, the roof, dome framing and services.

### Medium priority

- [ ] **PLT-04** Establish soil volume, drainage and water management for the central tree. Its root zone is separate from the deck irrigation network.
- [ ] **PLT-05** Select roof and terrace planting for the chosen dome and exposure conditions.
- [ ] **PLT-06** Confirm planter depth, mature growth, saturated weight and clearance from paths and guards.
- [ ] **PLT-07** Plan access for pruning, planting replacement, drain cleaning and irrigation maintenance.

## Campus

**9 unranked tasks** · [Site schedule](master-plan/EC-P01-Schedule.csv) · [Run the campus white model](../README.md#run-locally) at `/campus`

These are the remaining campus elements to develop beyond the exterior study. Existing site identifiers are retained.

- [ ] **B02 · Focus Zone** — Develop the architecture, interiors, circulation and building services.
- [ ] **B03 · Innovation Hub** — Develop the architecture, interiors, circulation and building services.
- [ ] **B04 · Connect Lounge** — Develop the architecture, interiors, circulation and building services.
- [ ] **B05 · Design Table** — Detail the outdoor work deck, furniture, access and weather exposure.
- [ ] **B06 · Circular Forum** — Detail seating, a step-free route into the bowl, exits and drainage at the recessed floor.
- [x] **B07 · Secondary dome use** — On 17 December 2026, the owner chose a hosted immersive presentation dome with a permanent perimeter garden. See [P12](../apps/architectural-viewer/README.md#p12--immersive-dome).
- [ ] **B07 · Design review** — Verify egress, sightlines, seating changeover, projection and acoustic requirements. Coordinate irrigation, drainage, daylight, heat and electricity with the site studies.
- [ ] **D01 · Main Dome** — Develop framing, glazing, openings, ventilation, solar supports and drainage for the full shell.
- [ ] **W01 · West Basin** — Establish depth, edge treatment and water systems beneath the L02 overhang.
- [ ] **W02 · East Basin** — Establish depth, edge treatment and water systems beneath the L01 overhang.

## Site

**8 unranked tasks** · [Master plan](master-plan/EC-P01-Master-Plan.pdf) · [Shared coordinate system](master-plan/README.md) · [Control points](master-plan/EC-P01-Control.csv) · [Paths](master-plan/EC-P01-Routes.csv)

- [ ] **SITE-01** Obtain surveyed boundaries, terrain and elevations.
- [ ] **SITE-02** Register EC-LOCAL against survey coordinates while retaining the tree origin. Record translation, rotation and vertical offset and check an independent control point.
- [ ] **SITE-03** Verify gradients, accessible routes and entrance transitions across the campus.
- [ ] **SITE-04** Develop service and emergency access to the buildings and main dome.
- [ ] **SITE-05** Detail external paths, paving, landscape edges and planting.
- [ ] **SITE-06** Coordinate underground utilities with foundations, tree roots, basins and buried water storage.
- [ ] **SITE-07** Develop campus-wide stormwater management, including the rest of D01 and the emergency route in WTR-01.
- [ ] **SITE-08** Integrate the remaining buildings into the shared climate and energy model.
