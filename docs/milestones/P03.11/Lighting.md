# Eco Campus · P03.11

**B01 · Lighting, daylight and shadows · 14 December 2026**

[Open the lighting study](../../../apps/architectural-viewer/dist/index.html#lighting) · [Landscape](../../../apps/architectural-viewer/dist/index.html#landscape) · [Tree and atrium](../../../apps/architectural-viewer/dist/index.html#tree) · [Envelope](../../../apps/architectural-viewer/dist/index.html#envelope) · [Interior](../../../apps/architectural-viewer/dist/index.html#interior)

## First visit

The Lighting link opens on the Tree Building at 08:30 solar time. Press **L** or select the sun icon in the toolbar. On a small screen, expand **Lighting** at the upper left. Close the panel with **Esc** or **×** to keep the chosen light and return to the controls for the current view.

1. Select **Roof garden** in the viewpoint menu. Turn on **Solar exposure** and drag across the chart from morning through noon to late afternoon. Amber marks surfaces receiving direct sun. Blue marks shaded surfaces. The complete tree crown casts into the roof view even though the camera cuts it away.
2. Compare **June solstice**, **Equinox** and **Dec solstice** at a fixed time. The up and down arrows give sunrise and sunset. The readout gives altitude above the horizon and azimuth clockwise from project north. Choose **Building exterior** and enable **Sun path** for a three-dimensional arc with hourly markers.
3. Choose **Lobby & café · Plan**. Turn off **Solar exposure**, then toggle **Shadows** to see how much the upper slabs, façade and canopy affect the floor. The exposure overlay always uses shadows.
4. Select **Atrium · Walk**, then **Dusk** and **Night**. Expand **Artificial lights** to isolate the tree, stairs, interiors, gardens or entrance and façade lighting. Visit **East stair** to inspect the handrails and treads.
5. Select **Studio** to restore the original white-model illumination. The solar study leaves the original material palette in place.

## Controls

| Control | Use |
| --- | --- |
| Sun chart | Drag to scrub from 04:00 to 21:00, or focus the slider and use the arrow keys for minute steps. |
| Play | Run forward through the rest of the day. Press again to pause. Playback from the end starts at 04:00. |
| Day / Dusk / Night | Visit 08:30, nine minutes before the selected sunset, or 20:00. Preset transitions respect reduced motion. |
| Auto / On / Off | Fade electric light in at twilight, force it on, or keep it off. The percentage describes the master setting. |
| Solar exposure | Compare direct sunlight and shade at the displayed instant. Electric light is suppressed in this view. |
| Camera icon | Save the model view as a PNG without the control panels. |

## Interpretation

The P01 reference defines east, north and up in local metres. Its tree axis stays at (0, 0). The sun study assumes **23.5° south**, with project north treated as true north for illustration. Time is apparent solar time. The study uses no device position, time zone or civil calendar. The project still needs a surveyed site location and true-north rotation before site-specific analysis.

Shadows follow the directional light and modeled opaque geometry. In the isolated floor views a separate rendering pass temporarily restores the upper floor plates, crown, ceiling elements and exterior screens for shadow casting. The diagram shows direct illumination at one instant. It does not calculate annual solar hours, indoor illuminance, glare or heat gain. Glass transmission, atmospheric conditions and leaf density are approximate.

The electric lighting study uses grouped luminous surfaces and local light falloff. Lamp positions follow the model geometry. It does not specify lumens, circuit loads or emergency lighting. The same stairs-only roof access and L03 elevator limit apply.

## Relation to the Climate layer

[Climate](../../../apps/architectural-viewer/dist/index.html#climate) advances a separate shared history. It uses the same building, geometry and solar clock, and recalculates the weather, heat, electricity and water budgets together every ten minutes. Changing this standalone study leaves the Climate history intact.
