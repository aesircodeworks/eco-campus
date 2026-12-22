# Building and Site systems

These are design studies with different time bases, model boundaries and input assumptions. The proposed systems vocabulary has no separate approved hierarchy. Use the [spatial hierarchy](spatial.md) for location. A System may serve multiple Entities. A pump has a physical position, connects to equipment and serves a demand. Those relationships do not change its enclosing Space.

| Question                                               | Module                                                                                                                                                                                        | Interpretation                                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| How does the Tree Building respond over two days?      | [Climate](../packages/eco-campus/src/systems/climate/climate.ts)                                                                                                                              | P03.11 synthetic weather, six steps per hour, linked heat, daylight, electricity and water |
| How do changes affect one subsystem?                   | [Lighting](../packages/eco-campus/src/systems/lighting/), [energy](../packages/eco-campus/src/systems/energy/energy.ts), [irrigation](../packages/eco-campus/src/systems/irrigation/water.ts) | Standalone inputs and starting conditions                                                  |
| What happens if a circuit fails?                       | [Electrical](../packages/eco-campus/src/systems/electrical/)                                                                                                                                  | One illustrative day or an outage snapshot                                                 |
| Can storage contain two storms?                        | [Stormwater](../packages/eco-campus/src/systems/stormwater/)                                                                                                                                  | P03.14, 48 h including first flush, recovery and conditional transfer                      |
| How does the choice of enclosure affect annual demand? | [Annual](../packages/eco-campus/src/coordination/annual.ts)                                                                                                                                   | 2024 Manaus station replay, automatic and fixed operation                                  |
| Does supply meet Site demand?                          | [Campus balance](../packages/eco-campus/src/destination/balance.ts)                                                                                                                           | 34 residents plus up to 12 visitors, shared storage, farms, utilities and standby          |

## Building climate

The original question remains open. Should D01 shelter a ventilated common garden with conditioned rooms, or enclose a controlled volume? The vented and closed scenarios approximate that trade-off. Neither establishes the final conditioned boundary.

- **Weather and sun.** A repeatable example day interpolates outdoor temperatures, wind speed, bearing and cloud cover. Equinox and solstice settings use the existing 23.5° south solar clock. The season changes the sun path while holding the weather profile constant. Cloud cover reduces direct solar input and photovoltaic output. A storm lasts from 15:00 to 17:00, with 70% of the depth falling in the middle hour. The dry option removes the front's rain, peak wind, cloud and rapid cooling.
- **Ventilation and shade.** The four occupied Levels start at 25°C. With automatic controls, the 122 transoms close in rain and vary from 8% to 92% when dry, based on the difference between the indoor mean and incoming air. The stack opens when the building is warmer than intake air and above 21°C in dry conditions. Solar exposure drives the shade. Fixed mode holds 80% opening, 65% shade and an open stack for comparison.
- **Heat.** Each floor starts the next interval at its previous temperature. The model uses sensible heat from the façade, roof, occupancy, lighting and moving air. It assumes 0.034 kWh/m² per degree of thermal capacity. Mechanical cooling removes up to 32 W/m² above a 26°C target at an assumed coefficient of performance of 3.4. Indoor air is the area-weighted mean. Airflow arrows are schematic.
- **Electricity.** Daylight and clouds drive light intensity. The five lighting groups share a 3 W/m² full-output allowance. Pump use adds 0.4 kWh per cubic metre of irrigation or return transfer. The 202.27 kWp array serves demand, then charges the 180 kWh battery. Each direction assumes a 55 kW transfer limit and 94% efficiency. Grid imports serve unmet load. Surplus receives no export credit.
- **Water.** The cistern starts at 40% with both overflow stores empty. A six-hour dry gap resets first flush. Irrigation requests 3 L/m² per cycle over 30 minutes at 06:00 and 19:00. Rain pauses irrigation. Exposed beds wait another 12 dry hours. Sheltered beds resume at the next scheduled cycle. When dry, the vault can return up to 1.5 m³/h into available tank space. The gallery drains into the emptied vault. These assumed rates model recovery between storms.

The [archive](milestones/P03.11/README.md) preserves the interval data. Power samples in kW require multiplication by 1/6 h to get kWh. Water volumes per step are already in m³. The standalone storm begins just before rainfall. The coupled day starts at midnight, so the morning irrigation cycle changes available storage. The lighting geometry supplies fixture locations and indicative sun direction. It does not establish illuminance or glare.

## Electrical distribution

[The equipment schedule](../packages/eco-campus/src/systems/electrical/schedule.ts) maps 534 items to 50 branches. The [daily calculation](../packages/eco-campus/src/systems/electrical/index.ts) replaces the climate load estimate for its own dispatch. It does not feed those changes back into thermal or hydraulic results.

The default 144 steps yield 112.46 kW connected, 507.9 kWh daily demand and a coincident peak of 55.08 kW. A separate 15 kW allowance raises the capacity comparison to 70.08 kW. That allowance is not a dedicated Dome schedule.

The 336 W maintained load combines 32 eight-watt light points and eight ten-watt assistance points. A separate, initially full **2 kWh usable AC** reserve gives **5.95 hours** at constant load in the arithmetic model. The outage calculation samples instantaneous conditions. It excludes recharge, battery aging, transfer delay and any other emergency loads. A branch failure can extend the indicated runtime while leaving an essential load unavailable. Check the unsupplied essential load alongside the reserve duration.

The passenger elevator uses normal supply. Check the [failure cases](../packages/eco-campus/tests/electrical.test.ts) for isolation, loss of main power and depletion. Circuit sizing, protection, earthing, switching, autonomy and emergency lighting require review.

## Stormwater and recovery

Vented D01 assumes low inlets and high vents open. Rain reaches 1,468.37 m² of exposed terraces after subtracting overlapping plates, with 70% runoff. Closed D01 shelters the decks and blocks those openings. Only a 12° sector (513.13 m² projected, 85% runoff) connects to the plant in this comparison. The rest of the dome needs a separate drainage strategy.

The first 1 mm of runoff per event goes to a proposed 5 m³ chamber at the existing diversion endpoint. Six dry hours reset the diversion. The chamber stays isolated across both days and any excess counts as uncontained. Harvest passes through the 48 m³ cistern, 8.4 m³ effective gallery and 96 m³ vault in order. Recovery during dry intervals returns up to 1.5 m³/h to free cistern space before draining the gallery sump into the emptied vault. Irrigation and return use the ordinary P03.13 circuits `L00-REUSE` and `L00-RECOVERY`. Missed demand remains visible.

The [storage geometry](../packages/eco-campus/src/systems/irrigation/water.ts) uses EC-LOCAL metres. The gallery holds water only in its voids.

| Store   | Centre X, Y | Base Z | Width × depth × working height | Usable volume |
| ------- | ----------- | -----: | ------------------------------ | ------------: |
| Cistern | −10, 27     |  −3.25 | 8 × 4 × 1.5                    |         48 m³ |
| Gallery | −22, 29.1   |  −3.15 | 6 × 4 × 1 at 35% voids         |        8.4 m³ |
| Vault   | −16.8, 34.5 |  −4.25 | 10 × 6 × 1.6                   |         96 m³ |

A full [irrigation cycle](milestones/P03.11/EC-P03.11-Water-Zones.csv) requests 294.3 L for 16 RF beds, 157.2 L for seven L01 beds and 454.1 L for 15 L02 beds. These figures exclude the permanent planting in B07.

### What the scenarios show

The table uses a vented dome, a 40% full cistern, empty local reserves and W2 disconnected. Station cases are selected observations from [INMET A101 via Possantti and Barbedo](https://doi.org/10.5281/zenodo.14925215). Peak rates for these cases are hourly averages.

| 48-hour case             | Rain (mm) | Peak (mm/h) | Harvest (m³) | Spill (m³) |
| ------------------------ | --------: | ----------: | -----------: | ---------: |
| 11–12 April 2024         |      91.6 |        28.2 |        91.22 |       0.00 |
| 1–2 August 2024          |       0.0 |         0.0 |         0.00 |       0.00 |
| 6–7 May 2024             |     106.0 |        45.2 |       106.02 |       0.00 |
| P03.11 two 60 mm storms  |       120 |          42 |       120.41 |       0.00 |
| P03.11 two 100 mm storms |       200 |          70 |       202.64 |      67.62 |

The two synthetic storms run from 15:00 to 17:00 each day. First flush removes 2.937 m³ before harvest. The remaining balance is 19.200 m³ initially stored + 202.635 m³ harvested − 1.811 m³ irrigated − 152.400 m³ held locally = **67.624 m³** uncontained. The first spill starts in the interval beginning at 15:40 on day two. Transfers between local stores cancel in this balance. Prior occupancy matters even in measured rain. With all local stores initially full, the May case spills 105.11 m³.

The optional W2 trial moves water from the vault only in dry intervals after local recovery. It assumes an additional 4 m³/h pump and a separate lined 12 × 10 × 1 m working volume centered at EC-LOCAL (161, −50) in the W2 reservation. It has no credited outlet. With W2 initially empty, 98.71 m³ moves over 48 hours, including after the second storm, and the spill falls to zero. With W2 half full, 7.62 m³ spills. Loss of normal power disables all three pumps and leaves 69.44 m³ uncontained. Later transfers never erase prior spills.

**WTR-01 remains open.** W2 drawdown depends on power, free space and a dry interval. No emergency outfall, infiltration or forest discharge is assumed. Verify survey levels, route clearances, head, electrical allocation for the extra pump, treatment, groundwater, freeboard, final disposal and a permitted emergency receiver. Coordinate the unassigned D01 runoff with the Site receivers in P14, P18 and P19. See the [open tasks](open-tasks.md#water).

## Regional weather and annual comparison

The [site basis](master-plan/expansion/README.md) is fictional at 2.60° S, 60.55° W and nominal 85 m, aligned to true north for this study. The [regional station](api/studies.md#site-and-hourly-weather) is INMET A101 in Manaus. Preserve UTC−04 hour-end timestamps, the distinction between observed and synthetic rain and the data credit. The storm samples spread an hourly depth over six equal intervals. Their peaks cannot be read as measured ten-minute intensities.

The [annual comparison](P11.md#b01-coordination) fills gaps separately. The [Site reference](P11.md#site-resource-assumptions) uses 600 kWh shared storage and includes the field array. It takes B01 demand before local dispatch. Do not add the P03.11 battery again. The separate [B07 garden trial](architecture/immersive-dome.md) has no reconciled annual service balance yet.
