# Immersive Dome · B07

**P12 is in progress.** The approved use is a hosted presentation about the Amazon water cycle with a permanent perimeter garden. Twelve guests and two hosts form the design case. The garden stays in both seated and open layouts. Preserve the white model, P01 registration and identities. P11 retains the earlier conservatory concept at its tag.

## Registration and identity

All lengths are metres unless marked otherwise. [The assembly](../../packages/eco-campus/src/architecture/buildings/B07/index.ts) translates to the Facility centre and rotates about Z so Dome-local negative Y meets E07. Dimensions use the local frame. Exterior points use EC-LOCAL. The ideal path centreline has radius 6.01 m. Use the modeled 96-sided walk for clearances.

| Element                | Current geometry                                                                                      | What to protect                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Immersive Dome         | Centre (36, 27, 0). Diameter 20.00. Crown at +10.00.                                                  | Preserve the P01 footprint and alignment.                                                          |
| E07                    | (28, 21, 0). Portal 3.00 wide.                                                                        | Maintain the 10.00 route to the centre and the 1.80 nominal aisle.                                 |
| Immersive Presentation | Diameter 4.50, about 15.90 m².                                                                        | Keep the disc free of fixed seating and storage. Check the modeled 8 mm rise and adjacent details. |
| Audience Seating       | Two banks of six at radius 4.10. Angular pitch 0.285 radians.                                         | Check actual chair backs, arms, occupied legs, approach and host positions.                        |
| Perimeter Circulation  | Inner radius 5.16, outer radius 6.86. Nominal width 1.70.                                             | Keep a continuous loop in both layouts. The central aisle is a separate measurement.               |
| Botanical Garden       | Eight beds between radii 7.10 and 9.35 m. E07 opening 0.52 radians. Garden exit opening 0.48 radians. | Keep all eight displays. Displays 4 and 5 end on either side of the evacuation passage.            |

The 16 [registered Entities](../spatial.md) comprise Facility `ECO-FAC-000007`, Ground Level `ECO-LVL-000012`, Auditorium and Botanical Garden (`ECO-SPC-000090` and `000091`), and 12 Subspaces. The first four (`ECO-SUB-000049` through `000052`) record the presentation disc, east and west seating and perimeter circulation. The remaining eight (`000053` through `000060`) identify the displays. Layout, growth and playback never allocate new Entities.

## P12.1 · Occupied access

[Access study](../../packages/eco-campus/src/destination/dome-access.ts) · [Sweep](../../packages/eco-campus/src/architecture/buildings/B07/sweep.ts) · [Regression cases](../../packages/eco-campus/tests/dome-access.test.ts)

The ordinary hosted route reaches the centre from A1 via E07. Test each seating bank, all display fronts, the loop, centre and docking path in both directions. E1 is the mobility-device position, E2 the companion. Both count toward the 12 guests. The occupied seated layout parks E1’s chair. The nominal 12-chair setup is a different case.

The model probe is 0.90 m wide and 2.05 m high. E1 uses the full 1.60 m disc throughout travel to enclose a 0.90 × 1.30 m rectangle at every orientation. On the E07 route the narrowest docking widths are 1.715 m seated, limited by E2, and 1.800 m open, the full nominal aisle. With E07 unavailable, docking uses the 1.699 m perimeter lane. The measured clear diameter at E1 is 1.893 m seated and 2.097 m on the open floor. The Dome sweep uses physical geometry above 20 mm and separate occupied envelopes. T1 follows one sloping plane and meets the level T2 spur via a transition. Paving trim stops at the thresholds. The exterior check sweeps for protrusions and separately samples the supporting surface on five lines across 1.60 m at intervals up to 50 mm. A missing floor or grade deviation of 1 mm fails the check. These geometric checks leave occupancy, emergency hardware, lighting and evacuation capacity for specialist review.

With E07 unavailable, admission stops. The alternative leaves between displays 4 and 5 at (44, 33, 0). Its 2.40 m walk joins P05 at approximately (28.191, 10.261, 0). The two return paths share infrastructure beyond this junction. This exit-only geometry has no ordinary two-way stop or new identity. When both exits close, no route is available. Interruption alone changes no physical geometry. A second modeled opening leaves hardware, lighting, capacity and the shared return path subject to review.

## P12.2 · Chair storage and changeover

[Arrangement](../../packages/eco-campus/src/architecture/buildings/B07/layout.ts) · [Transfers](../../packages/eco-campus/src/architecture/buildings/B07/transport.ts) · [Tests](../../packages/eco-campus/tests/dome-transport.test.ts)

Manual racks keep the slab clear of tracks and permit recovery of one chair at a time. The full unoccupied rehearsal starts with 12 chairs and parks E1 first. The accessible layout already has E1 parked. Determine the resulting layout from the actual parked inventory.

Each pedestal has four ball rollers and four locking pads with 35 mm travel. The 1.66 × 0.86 m moving envelope includes handling space. Pivots use a conservative square. The 12 moves total 102.36 m of translation each way. Storage occupies 9.72 m² with 1.23 m reserved height. Test steering, stability, locks, the 40 mm rack gap, the 8 mm disc edge, staffing and changeover duration at full scale. Powered banks are a comparison option.

## P12.3 · Presentation, light and sound

[Rig](../../packages/eco-campus/src/architecture/buildings/B07/rig.ts) · [Sightline calculation](../../packages/eco-campus/src/architecture/buildings/B07/presentation.ts) · [Tests](../../packages/eco-campus/tests/dome-presentation.test.ts)

Three arrangements give 42 observer positions including the hosts. Each tests four points on the 9.68 m radius virtual shell and five on the 2.19 m radius floor image. Trace eye and beam paths separately. All 168 shell samples clear both tests. Hosts shadow bank samples. On the standing floor E4 and H1 shadow the upper river. Put essential content on the shell. These samples cannot establish visibility everywhere.

Six rib-mounted arms bring equipment over the walk. Confirm physical servicing reach over the garden, shutdown isolation, heat removal and fan noise. The glare screen covers 30° on each side of the sightline and uses illustrative light scenes. Sound checks use direct paths within a 45° half-angle and an ideal first floor reflection. Whole-shell focusing, speech intelligibility, blackout, emergency lighting and photometry remain unverified.

## P12.4 · Permanent planting and water

[Planting schedule](../../packages/eco-campus/src/architecture/buildings/B07/planting.ts) · [Clearance study](../../packages/eco-campus/src/architecture/buildings/B07/planting-clearance.ts) · [Tests](../../packages/eco-campus/tests/dome-planting.test.ts)

The mature case adds 10% foliage spread, 4% height above the medium and 20% trunk diameter. Maintenance retains the thicker trunks, restores current height and limits spread to 3% above current. These are geometric scenarios. Species, root volume and light requirements remain open.

- Display 6 has 92 mm to the path today and 19 mm at maturity. Display 3 narrows to 10 mm and Display 1 touches arm R6. The pruned case keeps at least 70 mm clear with no equipment contact. Close the service frontage before extending the tool at 1.45 m. The tool check covers the deployed pole and head. Operator movement and handling need a physical trial.
- Checks cover projected triangles against the complete 96-sided walk and both opening strips. The shell gap uses the inscribed sphere of the physical canopy. The image check bounds the tessellated cap, measures the floor disc and traces the P12.3 sample paths. The equipment check uses the scheduled equipment boxes. These geometric bounds are separate from photometric and acoustic performance.

The lined beds contain 320 mm of medium above 80 mm of drainage. Eight supply, eight return and eight overflow paths run along the two half-rings to E07. Local drip isolation and cleanouts serve each display. A 3 mm test dose with zero uptake or retention gives 121.05 L per side. Each side has a 180 L recovery sump and a separate 180 L reserve. The bypass case begins at the overflow lip. Unavailable storage inhibits supply. Backflow, physical controls, liner integrity, pump-out and ultimate receivers remain open.

## P12.5 · Services and campus demand still to develop

1. Locate installed equipment and connection points. For projection, sound, controls, normal and plant lighting, irrigation, ventilation, cooling and dehumidification, record quantity, rated power, schedule, duty cycle, heat, source and confidence.
2. Compare garden hours, full presentation, changeover, overnight care and loss of power. State coincident kW, daily kWh and water and drainage in L/day. Derive annual totals from an explicit calendar.
3. Reconcile any generic allowance in [the existing balance](../../packages/eco-campus/src/destination/balance.ts) before adding B07. Run otherwise identical cases with and without its specific loads. Report the change in energy shortfall and water demand. Carry equipment and loads into P18, receivers and overflow into P19.

## P12.6 · Acceptance still open

Verify centre and E07 alignment to 10⁻⁶ m, the 16 identities and unchanged boundaries. Test all combinations of layout and enclosure, occupied geometry, empty-chair reversal, missing or duplicate parts, all growth cases and disposal. Record residual conflicts, their positions and design dispositions.

[Booking and route tests](../../packages/eco-campus/tests/dome.test.ts) must retain a hosted 0.90 m step-free round trip, reject the 1.81 m and independent visitor cases, accept 12 guests plus two hosts and reject overbooking. Rain and snapshot restoration must preserve those bookings. Record the revision, inputs, costs and regression evidence for all six work packages before requesting freeze approval.
