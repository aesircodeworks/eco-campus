# Eco Campus · P03.11

**Tree Building · Integrated climate simulation · 14 December 2026**

[Open Climate](../../../apps/architectural-viewer/dist/index.html#climate) · [Energy](../../../apps/architectural-viewer/dist/index.html#energy) · [Water](../../../apps/architectural-viewer/dist/index.html#water) · [Lighting](../../../apps/architectural-viewer/dist/index.html#lighting)

At 14:00 the roof array produces 100.2 kW and the battery is full. By 16:20 rain has closed the windows. Solar output falls to 4.1 kW and the building draws on both storage and the grid. Move to **Evening** to see the vents reopen as the air cools.

![Morning sun, white model, climate panel and shared timeline](views/P03.11-climate-morning.png)

## First visit

1. Open **Climate** with **C** or the cloud and sun icon. Press play under the model. The amber curve shows solar generation, the green line shows building load and the blue band marks rain. Select a time directly on the chart or use the arrow keys on the slider. The hourly controls step from the current time.
2. Choose **Heat**, then **Façade**. Compare the screens and top-hung windows before and during **Storm**. Switch between **Auto** and **Fixed** to replay the same weather with different window and shade settings.
3. Choose **Evening** and **Airflow**. Blue and green paths mark incoming and outgoing air. Orange paths rise beside the tree. Choose **Night** to inspect the lighting and remaining battery charge.
4. Select **48 h**, choose **Storage**, then drag to the far right. Switch from **Vented** to **Closed**. Expand **Compare domes** to see the complete runs side by side. Choose **100 mm storm** to check the available space under heavier rainfall.
5. Use **Solar** to inspect the dome and the panel banks. The building and façade views omit the shell for clarity. With the dome closed, rain appears over the shell in Solar and the sheltered building stays dry.

The clock uses ten-minute intervals. Each reading shows the weather at the labeled time and the resulting temperatures and storage at the end of that interval. **23:50** finishes at midnight. The 48-hour run repeats the weather while carrying the building state through the night. Changing a setting recalculates the full history from the same initial conditions. Seeking uses that history, so it cannot duplicate rainfall or charging.

At 1× the clock advances 30 simulated minutes per second on a device keeping up with playback. Choose 2× or 6× to speed up. Play stops at the final interval. Press play again to restart. The clock can pause while the flow and rain animations continue to illustrate the selected conditions. With reduced motion enabled those animations run during playback only.

On narrow screens, tap **Climate** to expand the controls. Select a weather moment to return to the model. Drag to orbit, scroll to zoom, use **R** to refit the selected view and **Esc** to return to the building. The reset arrow restores the default run.

[Compact view](views/P03.11-climate-compact.png) · [Phone](views/P03.11-climate-phone.png) · [Phone controls](views/P03.11-climate-controls.png) · [Rain on a phone](views/P03.11-climate-phone-storm.png)

## Five moments on day one

The default run uses the vented dome, automatic controls, equinox sun and a 60 mm storm. All results below are scenario estimates.

| Start | Outdoor | Indoor mean | Vents | Shade | Solar | Load | Battery |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 09:00 | 23.0°C | 22.7°C | 8% | 65% | 80.1 kW | 38.6 kW | 54.0 kWh |
| 14:00 | 35.0°C | 26.5°C | 8% | 77% | 100.2 kW | 66.6 kW | 180.0 kWh |
| 16:20 | 23.3°C | 26.2°C | 0% | 0% | 4.1 kW | 65.7 kW | 86.3 kWh |
| 18:00 | 21.0°C | 24.6°C | 92% | 0% | 0.0 kW | 44.2 kW | 13.8 kWh |
| 22:00 | 19.0°C | 21.9°C | 46% | 0% | 0.0 kW | 16.3 kW | 0.0 kWh |

![Storm response, illuminated circulation, closed transoms and active collection](views/P03.11-climate-storm.png)

[Noon](views/P03.11-climate-noon.png) · [Hot afternoon](views/P03.11-climate-heat.png) · [Façade](views/P03.11-climate-facade.png) · [Evening](views/P03.11-climate-evening.png) · [Night](views/P03.11-climate-night.png)

## Two storms and the dome decision

The **Vented** case assumes rain reaches the three decks. **Closed** shelters the beds and collects from the north D01 sector. The 430 panels remain in the same positions for both comparisons. The results use the same sun and weather, so the collection and thermal assumptions account for the differences.

| After 48 h at 60 mm per day | Vented · Auto | Closed · Auto |
| --- | ---: | ---: |
| Solar generation | 1,532.7 kWh | 1,532.7 kWh |
| Building load | 1,494.3 kWh | 1,547.4 kWh |
| Cooling electricity | 222.1 kWh | 274.5 kWh |
| Grid imports | 351.5 kWh | 356.4 kWh |
| Grid share of load | 23.5% | 23.0% |
| Harvest after losses and first flush | 120.41 m³ | 51.31 m³ |
| Reused for irrigation | 1.81 m³ | 3.62 m³ |
| End vault volume | 81.40 m³ | 10.49 m³ |
| Uncontained | 0.00 m³ | 0.00 m³ |

Both simulations finish with the 48 m³ cistern and 8.4 m³ gallery full. The 96 m³ vault receives less water with the dome closed. It also returns water when the sheltered beds need irrigation. Water storage uses neutral inspection lighting, including at night.

The vented case also shows a timing tradeoff. Over 48 hours, automatic control reduces modeled cooling electricity from 280.9 to 222.1 kWh relative to the fixed façade. It still imports 7.6 kWh more electricity from the grid because demand and solar output occur at different times. Both runs start with 90 kWh in the battery and finish empty. Production alone cannot establish energy independence.

![Water held in the recovery system after the second storm](views/P03.11-climate-vault.png)

**Stress case** · With two 100 mm storms and exposed decks, the modeled stores fill and 67.62 m³ remains uncontained. This is a volume warning. No infiltration or off-site discharge is assumed. Check local storm sequences, peak flows, storage drawdown, freeboard, first flush disposal and a permitted emergency route before sizing equipment.

[Rain collection](views/P03.11-climate-collection.png) · [Storm comparison](views/P03.11-climate-comparison.png) · [Dome and solar array](views/P03.11-climate-dome.png)

## How the model responds

![Evening crossflow and buoyancy through the central atrium](views/P03.11-climate-airflow.png)

- **Weather and sun.** A repeatable example day interpolates outdoor temperatures, wind speed, bearing and cloud cover. Equinox and solstice settings use the existing 23.5° south solar clock. The season changes the sun path while holding the weather profile constant. Cloud cover reduces direct solar input and photovoltaic output. A storm lasts from 15:00 to 17:00, with 70% of the depth falling in the middle hour. The dry option removes the front's rain, peak wind, cloud and rapid cooling.
- **Ventilation and shade.** The four occupied levels start at 25°C. With automatic controls, the 122 transoms close in rain and vary from 8% to 92% when dry, based on the difference between the indoor mean and incoming air. The stack opens when the building is warmer than intake air and above 21°C in dry conditions. Solar exposure drives the shade. Fixed mode holds 80% opening, 65% shade and an open stack for comparison.
- **Heat.** Each floor starts the next interval at its previous temperature. The model uses sensible heat from the façade, roof, occupancy, lighting and moving air. It assumes 0.034 kWh/m² per degree of thermal capacity. Mechanical cooling removes up to 32 W/m² above a 26°C target at an assumed coefficient of performance of 3.4. Indoor air is the area-weighted mean. Airflow arrows are schematic.
- **Electricity.** Daylight and clouds drive light intensity. The five lighting groups share a 3 W/m² full-output allowance. Pump use adds 0.4 kWh per cubic metre of irrigation or return transfer. The 202.27 kWp array serves demand, then charges the 180 kWh battery. Each direction assumes a 55 kW transfer limit and 94% efficiency. Grid imports serve unmet load. Surplus receives no export credit.
- **Water.** The cistern starts at 40% with both overflow stores empty. A six-hour dry gap resets first flush. Irrigation requests 3 L/m² per cycle over 30 minutes at 06:00 and 19:00. Rain pauses irrigation. Exposed beds wait another 12 dry hours. Sheltered beds resume at the next scheduled cycle. When dry, the vault can return up to 1.5 m³/h into available tank space. The gallery drains into the emptied vault. These assumed rates model recovery between storms.

The Energy, Water and Lighting studies retain separate controls. For example, Water's isolated reference storm starts with a 40% cistern just before the rain. Climate starts at 40% at midnight, then uses 0.91 m³ for morning irrigation. That explains the first-day vault readings of 23.00 m³ and 22.10 m³ respectively.

## Review data and limits

[96 scenario summaries](EC-P03.11-Climate-Runs.csv) · [Ten-minute weather, floor temperatures and power](EC-P03.11-Climate-Timeline.csv) · [Ten-minute water balances](EC-P03.11-Climate-Water.csv)

The summaries cover both durations, both domes, automatic and fixed operation, three seasons and four storm depths. Each interval table contains 576 records covering the two default equinox dome comparisons. Interval power is in kW. Divide by six to obtain kWh. Interval water volumes are already in m³.

The model supports concept review. It uses illustrative weather, simplified airflow and thermal assumptions, and estimated electrical loads. Local weather, humidity, actual materials, equipment selection, ventilation targets, PV shading, battery duty and hydraulic design require further study. These numbers cannot establish annual performance or site drainage capacity.

[Energy assumptions](Energy.md) · [Water and recovery](Water.md) · [Daylight and fixtures](Lighting.md)

## Review files

[Building and schedules](Building.md) · [Lighting study](Lighting.md) · [Circulation](../../../apps/architectural-viewer/dist/EC-P03.11-Circulation.html) · [Verification](Verification.md) · [Frozen P03.10 checksums](P03.10-frozen.sha256)

Use the [workspace instructions](../../../README.md) for this build. The HTML viewer opens offline in a WebGL 2 browser.
