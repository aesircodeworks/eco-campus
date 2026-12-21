# Open design work

The [roadmap](roadmap.md) sequences the work. This register keeps the original issue IDs. A checked item records a decision already made. For closure, link the affected geometry or inputs, the comparison at a named revision, and the disposition of any residual risk. The [implementation limits](codebase/CONCERNS.md) are separate from physical design approvals.

## Current priorities

1. **B07.** The approved program is the Immersive Dome with a permanent perimeter garden. Complete [P12.5 and P12.6](architecture/immersive-dome.md). Account for equipment heat and simultaneous demand, plant maintenance and the local water receivers. Resolve the remaining floor-image shadows and confirm the unloading and egress assumptions.
2. **B01.** Start the next coordination pass with the [P03.15 comparison](P11.md#b01-coordination). The refined frame and service paths remain optional. Decide which changes to carry into the base model only after checking the remaining interfaces.
3. **D01 and W2.** Resolve the enclosure strategy (CLM-01) together with the emergency overflow receiver (WTR-01). Even the closed case connects only a 12° sector. A positive W2 transfer result assumes free storage and power.

## Tree Building

- [ ] **BLD-01** Review fire safety, available exits and evacuation routes from every occupied level, including the roof garden. The proposed second descent reaches P05. Verify common travel, independence, smoke protection under the dome, capacity, onward discharge and emergency door operation. Validate the eight waiting positions, call system, responders and handover plan.
- [ ] **BLD-02** Check wheelchair turning, door approaches and elevator boarding beyond the horizontal route tests. The six geometric changes passed the model checks. Review the two adjacent turning pads, storage capacity, lateral approaches, occupied furniture, sill gaps and lift controls.
- [ ] **BLD-03** Check stair headroom, landings, handrails and guards, including their supports and connections. Review east landings, the four new bridges, west switchbacks, foundations, edge conditions, anchorages and guard loads.
- [x] **BLD-04** Recorded stairs-only RF access and the proposed L00 alternative in [P03.12](milestones/P03.12/README.md). Specialist review remains open under BLD-01–03.
- [ ] **BLD-05** Coordinate the elevator pit, overhead clearance, drive, equipment and controls with the L03 limit.
- [ ] **BLD-06** Resolve remaining occupied-chair and cart restrictions from the [P03.16 comparison](P11.md#b01-coordination). Recheck group staging after furniture revisions.
- [ ] **BLD-07** Review acoustic separation between workspaces, meeting rooms and service rooms.
- [ ] **BLD-08** Detail door hardware, weather seals, thresholds and entrance drainage.

## Structure

- [ ] **STR-01** Review the L02 cantilever. The maximum slab projection past L01 is 7.28 m. The longest modeled edge beam extension is 7.96 m, measured from the façade ring.
- [ ] **STR-02** Trace how loads transfer through the offset columns, radial beams and rings down to the foundations.
- [ ] **STR-03** Establish how the asymmetric frame resists lateral loads and twisting.
- [ ] **STR-04** Confirm soil and groundwater conditions, foundation locations and offset footings against the surveyed root zone.
- [ ] **STR-05** Verify roof and terrace loads with saturated planting beds, occupants and equipment.
- [ ] **STR-06** Coordinate the L01 overhang above W02 and the L02 overhang above W01 with supports, headroom, drainage and the approach path.
- [ ] **STR-07** Detail structural connections, slab openings and sleeves. Check clearances using the full dimensions of the services.

## Services

- [ ] **MEP-01** Extend the ventilation concept beyond the current roof connections inside D01. Define plant capacity, distribution routes and shell penetrations.
- [ ] **MEP-02** Locate outdoor air intakes, room exhausts and plumbing vents. Review replacement air paths, separation and fire strategy.
- [ ] **MEP-03** Confirm incoming water and sewage connection points, elevations and routes past foundations and roots.
- [ ] **MEP-04** Replace provisional service envelopes and elbow allowances with sized fittings and insulation. Review the 16 slab openings and 10 intentional junctions.
- [ ] **MEP-05** Verify waste pipe slopes, traps, vent connections and cleanout access.
- [ ] **MEP-06** Allocate space for hot water, metering, isolation valves and backflow protection.
- [ ] **MEP-07** Clear or redesign the 16 flagged working spaces in the refined comparison. Demonstrate inspection and replacement routes.
- [ ] **MEP-08** Confirm the café operating brief and review its long vent route, drainage and any kitchen pretreatment needs.

## Water

[Storage, recovery and failure cases](systems.md#stormwater-and-recovery) · [Design consequences for the Site](P11.md#from-the-dome-to-the-village)

- [ ] **WTR-01** Identify a permitted emergency overflow route and receiving point. Retest the two-storm case with the proposed route.
- [ ] **WTR-02** Confirm treatment and final disposal of the 5 m³ first-flush chamber contents. Check repeated events without emptying.
- [ ] **WTR-03** Extend the tested A101 events to local peak intensities, repeated storms, partially occupied stores and freeboard. Retest transfer with loss of power.
- [ ] **WTR-04** Confirm peak flows, pipe sizes, pump duty and head, sump isolation, backflow protection and discharge points.
- [ ] **WTR-05** Check infiltration potential, groundwater levels, maintenance access and paving loads over buried storage.
- [ ] **WTR-06** Define treatment and water quality requirements for irrigation reuse.
- [ ] **WTR-07** Refine zone demand and irrigation timing. Verify how quickly storage recovers between storms.
- [ ] **WTR-08** Detail terrace waterproofing, deck build-up, collector slopes, downpipe supports and outlets.

## Climate and energy

- [ ] **CLM-01** Choose a vented, closed or hybrid D01 strategy. Define the conditioned boundary, collection surfaces, air paths and PV supports.
- [x] **CLM-02** [MP-X01 and P03.14](../packages/eco-campus/README.md#site-and-hourly-weather) set the fictional sky at 2.60° S, 60.55° W and +Y true north. The P03.11 comparison retains 23.5° S.
- [ ] **CLM-03** P03.14 adds three 48-hour Manaus A101 series. Check canopy conditions, sub-hourly rainfall and long-term spacing before calibrating the wider climate model.
- [ ] **CLM-04** Set comfort and ventilation targets. Check airflow around the tree, through partitions and across occupied floors.
- [ ] **CLM-05** Incorporate humidity, leakage, glazing properties and actual material performance into the thermal model.
- [ ] **CLM-06** Validate solar panel shading, mounting, structural support and expected annual production.
- [ ] **CLM-07** Review battery location, capacity, power limits and charging schedule against generation and demand.
- [ ] **CLM-08** Reconcile the automatic and fixed [annual results](P11.md#b01-coordination) with comfort targets, demand peaks and actual schedules before selecting controls.
- [ ] **CLM-09** Replace provisional electrical ratings and operating hours with selected equipment data. Include dedicated B07 demand without double counting.
- [ ] **CLM-10** Evaluate daylight, glare, heat gain, fixture output and indoor illuminance.
- [ ] **CLM-11** Verify branch ratings, starting currents, emergency photometry, protection and backup duration for the [electrical study](systems.md#electrical-distribution).
- [ ] **CLM-12** Recheck the 2024 regional replay against local observations, selected enclosure strategy and revised equipment schedules.

## Planting

- [ ] **PLT-01** Select the central tree species against site conditions, mature size and the available growing space.
- [ ] **PLT-02** Confirm the root protection area with an arborist. The 8 m radius in the model is provisional.
- [ ] **PLT-03** Check mature trunk, branches and canopy against each atrium opening, the roof, dome framing and services.
- [ ] **PLT-04** Establish soil volume, drainage and water management for the central tree. Its root zone is separate from the deck irrigation network.
- [ ] **PLT-05** Select roof and terrace planting for the chosen dome and exposure conditions.
- [ ] **PLT-06** Confirm planter depth, mature growth, saturated weight and clearance from paths and guards.
- [ ] **PLT-07** Plan access for pruning, planting replacement, drain cleaning and irrigation maintenance.

## Campus and Site

The [Facility comparisons](P11.md#from-the-dome-to-the-village) identify the remaining work for B02–B06 and D01. Confirm basin depths, edge protection and hydraulics below the L01 and L02 overhangs. Carry the arrival, village, research, food, logistics, utility and movement checks into P15–P20.

- [ ] **SITE-01** Obtain surveyed boundaries, terrain and elevations.
- [ ] **SITE-02** Register EC-LOCAL against survey coordinates while retaining the tree origin. Record translation, rotation and vertical offset and check an independent control point.
- [ ] **SITE-03** Verify gradients, accessible routes and entrance transitions across the campus.
- [ ] **SITE-04** Develop service and emergency access to the buildings and main dome.
- [ ] **SITE-05** Detail external paths, paving, landscape edges and planting.
- [ ] **SITE-06** Coordinate underground utilities with foundations, tree roots, basins and buried water storage.
- [ ] **SITE-07** Develop campus-wide stormwater management, including the rest of D01 and the emergency route in WTR-01.
- [ ] **SITE-08** Reconcile all Facility loads and return flows against the [shared Site balance](P11.md#site-resource-assumptions). Record the change from the current planning allowances.
