# Eco Campus · P03.11

**Tree Building · Passive cooling, ventilation and renewable energy · 14 December 2026**

[Open Energy](../../../apps/architectural-viewer/dist/index.html#energy) · [Open Water](../../../apps/architectural-viewer/dist/index.html#water) · [Lighting](../../../apps/architectural-viewer/dist/index.html#lighting) · [Envelope](../../../apps/architectural-viewer/dist/index.html#envelope)

Start in **Airflow** and press play. Watch the blue air paths enter through high windows on the windward side. Green paths leave through opposite windows. Orange paths rise beside the tree when there is enough buoyancy. Turn **Stack vent** off to isolate the wind-driven component, then move **Transoms** to zero to close the openings.

![Airflow section through all four occupied levels and the central tree](views/P03.11-energy-section.png)

## What changes the cooling load?

Switch from **Breeze** to **Hot day** with the transoms still open. In the hot scenario, outdoor air adds heat. Try reducing the opening and increasing the shade. Select **Night** to test bringing cooler air through the building after sunset.

| Vented dome example | Solar hour | Outdoor air | Wind from | Air changes per hour | Mean after 1 h | Cooling electricity |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| Breeze · equinox | 10:00 | 23°C | W at 3 m/s | 6.8 | 25.1°C | 3.2 kW |
| Hot day · December | 15:00 | 34°C | NE at 1.5 m/s | 3.0 | 27.6°C | 77.9 kW |
| Night · June | 21:00 | 19°C | S at 1 m/s | 3.6 | 23.7°C | 0.0 kW |

These are illustrative four-floor results at 80% opening and 65% shade, with the stack vent, canopy and planted roof enabled. **Mean after 1 h** estimates the air temperature without mechanical cooling. **Cooling electricity** estimates the simultaneous power that would offset positive heat gains at 25°C, floor by floor. The scenarios change the weather, hour, season and dome setting while retaining your shading and equipment choices. Use the reset arrow to restore all defaults.

## Five views

- **Airflow** cuts along the wind direction through the atrium. Change the bearing, wind speed or enclosure. The closed dome reduces wind and stack flow and increases the assumed solar warming of intake air.
- **Heat** shows twelve sectors per floor. Choose L00 through L03 to see where sunlight enters. Compare L03 with and without the planted roof. Colors indicate estimated temperatures from 22°C to 30°C and above.
- **Façade** shows the top-hung transoms and external louvers. Opening controls move 122 transoms across four occupied levels. The eight external door bays stay clear. Shade position changes the estimate of direct solar gain.
- **Solar** locates 430 modules on D01. Select a time in the 24-hour chart to see which faces receive sun. The clear strip between banks reserves the north water collection sector.
- **Battery** shows the inverter, six storage cabinets and building connection. Click through the hours to see state of charge, grid draw and the direction of power transfer. Turn off the battery or array to compare grid demand.

[Heat plan](views/P03.11-energy-heat.png) · [Façade](views/P03.11-energy-facade.png) · [Closed transoms](views/P03.11-energy-closed.png) · [Night ventilation](views/P03.11-energy-purge.png) · [Phone controls](views/P03.11-energy-controls.png)

Use **N** for Energy, **H** for Water, **R** to refit the current view and **Esc** to return to the building. Drag to orbit and scroll to zoom. On a phone, tap the Energy heading to unfold the controls. Air and energy colors are study overlays. The architectural model retains its white finish.

## Electricity over 24 hours

![D01 module banks with the clear gutter sector and connection to the inverter](views/P03.11-energy-solar.png)

Amber bars show solar production and green bars show demand. Each pair represents one hour. The first row of readings changes with the selected hour. Totals below the bars cover the entire day. Expand **Assumptions & balance** for cooling energy, surplus and signed grid power.

The 1.12 × 2.00 m modules assume 21% conversion efficiency for **202.27 kWp DC** in total. Each panel uses its own outward normal and the existing solar clock at an assumed 23.5° south. The direct beam is modeled as 0.92 times the square root of the positive vertical sun component in kW/m². The model applies an AC yield factor of 0.84. It omits diffuse light, actual clouds, self-shading, local obstruction and temperature effects on modules.

The proposed **180 kWh** battery starts at 90 kWh at midnight. Local production serves current demand first. Surplus charges the battery at up to 55 kW. For shortfalls, discharge is capped at 55 kW and the grid supplies the remainder. Each transfer is 94% efficient. The calculation carries stored energy forward in one-hour steps. Remaining surplus assumes no export credit. For comparisons, check both the initial and final charge.

| Vented dome, fixed weather for each day | Solar | Demand | Grid | Surplus | End charge |
| --- | ---: | ---: | ---: | ---: | ---: |
| Breeze | 945.7 kWh | 549.0 kWh | 0.0 kWh | 389.2 kWh | 78.8 kWh |
| Hot day | 875.4 kWh | 2,133.8 kWh | 1,177.0 kWh | 0.0 kWh | 0.0 kWh |

The hot-day example illustrates why peak solar rating alone cannot establish self-sufficiency. The scenarios are independent and repeat the selected wind and outdoor temperature for every hour. The Night preset selects 21:00 within a full June day. Solar production at that hour is zero.

[Battery and distribution](views/P03.11-energy-battery.png) · [Enclosed dome](views/P03.11-energy-enclosed.png) · [Solar on a phone](views/P03.11-energy-phone-solar.png)

## Rainwater overflow

**Water → Storm → Overflow** follows runoff from the 48 m³ cistern through the 8.4 m³ planted gallery into a new 96 m³ lined vault. At 40% initial cistern fill and empty overflow stores, the 60 mm deck event sends **23.00 m³** to the vault with **0.00 m³ uncontained**. The design assumes no pumping or infiltration during the storm.

![Overflow from the tank to the planted gallery and lined vault](views/P03.11-water-detention.png)

Move **Later dry cycles** to 35. At the assumed full-zone irrigation dose, the two overflow stores empty and the cistern retains 47.71 m³. Raise **Vault before rain** to test a second event with less storage available. The viewer flags uncontained water. Site-specific emergency discharge and first-flush disposal remain open.

[Water and recovery guide](Water.md) · [Drawdown examples](EC-P03.11-Water-Recovery.csv) · [After 35 cycles](views/P03.11-water-recovery.png)

## Reading the estimates

Each hour starts at 25°C. The heat calculation uses the occupied ring inside the façade, a 4.57 m clear height and an effective thermal capacity of 0.034 kWh per m² per degree. The model combines direct solar gains through the glazed bays, overhangs, canopy, shade, roof, internal loads, envelope transfer and incoming air. Each floor's 12 sectors redistribute direct façade gains around that floor's mean.

Crossflow uses the lesser of the windward and leeward projected transom areas. Stack flow uses the height to the atrium outlet and a positive temperature difference. The model combines both contributions by the square root of the sum of their squares. Air changes per hour equal 3,600 times flow in m³/s divided by the modeled volume. The arrows illustrate paths through a simplified open floor. Partitions, leakage, humidity, individual pressure fields and actual airflow around the tree require further analysis.

The assumed cooling coefficient of performance is 3.4. From 08:00 to 19:00 the model uses 14 W/m² of internal gains and 13 W/m² of base electrical load. Outside those hours it uses 2 and 2.5 W/m² respectively. The base load is an allowance. Individual lighting circuits, pumps and lift trips have no separate electrical simulation.

The PV layout uses the P01 dome geometry in both enclosure scenarios. The battery pad center is (21.2, 33.5) in EC-LOCAL metres. The Water source and Energy dome settings are independent comparisons. Confirm the dome strategy, local weather, ventilation and comfort targets, equipment loads, structural support, storage location and electrical design before sizing systems or projecting annual yield.

## Data

[144 hourly electricity balances](EC-P03.11-Energy-Hours.csv) · [576 floor results](EC-P03.11-Energy-Floors.csv) · [122 transoms](EC-P03.11-Transoms.csv) · [430 module centers and normals](EC-P03.11-PV.csv)

The registers cover three weather presets and both dome settings at the default openings and shading. The interactive controls recalculate the preview. Packaged CSVs retain the reference cases.

## Relation to the Climate layer

[Climate](../../../apps/architectural-viewer/dist/index.html#climate) advances a separate shared history. It uses the same building, geometry and solar clock, and recalculates the weather, heat, electricity and water budgets together every ten minutes. Changing this standalone study leaves the Climate history intact.
