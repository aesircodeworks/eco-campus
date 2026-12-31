# Architectural Pages

## Viewer Capability, Page and Page Address v1

The [frozen contract](v1.md) covers VP-01–VP-07 and four JSON Schemas. All 388 Pages have direct URLs alongside the 29 original paths. The original menu opens the study scenes. Serve `/e/*` through the same HTML entry point, preserving the query string.

- Short Form opens the current Default View. For example, `/e/ECO-LVL-000003` requests Tree Building Level 2 in Isometric SE.
- Exact Form supplies a complete View. For example, `/e/ECO-LVL-000003?v=1&cutElevationM=11.2&form=cut&framing=%7B%22mode%22%3A%22fit%22%7D&kind=plan&upAzimuthDeg=0&visualStyle=whiteModel` requests a Cut Plan at 11.2 m.
- [The register](../../apps/architectural-viewer/src/pages/register.ts) derives immediate relationships from the Spatial Address. [The resolver](../../apps/architectural-viewer/src/pages/resolver.ts) accepts URLs or structured Page Addresses and evaluates the frozen View stages. Equivalent inputs replace the current history entry. Invalid inputs remain visible for diagnosis.
- If validation or rendering fails, the viewer shows the result without substituting a different View. Opening a Walkthrough sets a starting position and waits for input.

### Browsing Pages

On Home, choose **Explore all Pages** to open the Site. Each Page lists its immediate children. Follow the names and Reference Codes from Site through Zone, Facility, Level and Space to Subspace. The list disappears when a Page has no children.

- **Mobile** — Tap or swipe the sheet handle to expand or collapse it. Tap the parent name to go up one Rank.
- **Desktop** — Use the arrows to page through the Level strip or the down chevron to show all children. The strip follows the current Rank. With an entry focused, use arrow keys, Home or End. Select an ancestor to return to its Page.
- **Both** — The tag button toggles clickable labels anchored to the model. Search matches names and Reference Codes across all 388 Pages. Escape or the × button closes Search. Follow the Eco Campus mark to the Site, then select it again to return Home.

### Choosing a Representation

Open **Choose representation** (the layers icon beside the Page name). Each choice stays on the same Page. When another Level of the Facility offers the same choice, **Switch Level** lists the matching Levels, including the current one. Axonometric Views keep the observer angles. Walkthroughs start at the selected Level’s own Endpoint.

| Page                                        | Choices                                                                                      |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| All 388 Pages                               | Axonometric, initially Isometric SE, and a north-up Surface Plan                             |
| Tree Building and Circular Forum Facilities | Also Exploded, with 8 m of additional separation per Level                                   |
| Immersive Dome Facility                     | Also an entrance-down Surface Plan and three fixed Perspective Views at Entry, Seat and Path |
| Five Tree Building Levels                   | Also a Walkthrough on each Level, including the roof garden                                  |
| Tree Building Level 2                       | Also a Cut Plan at EC-LOCAL Elevation 11.2 m, 1.2 m above the Level                          |

Drag to orbit an Axonometric or Exploded View. Drag a Plan to pan. Use two fingers or Shift-drag to pan, and pinch, scroll or press the zoom buttons to zoom. With the canvas focused, use the arrow keys to rotate or pan, WASD to pan, and + or − to zoom. **Reset view** or Home restores the starting camera for the selected Representation. Fixed Perspective Views use their registered viewpoints and field of view.

In a Walkthrough, drag or use the arrow keys to look around. Hold the direction buttons or use WASD to move. The [viewer visit](../../apps/architectural-viewer/src/pages/walk.ts) uses the pedestrian body, the hosted Actor Role, dry conditions and no Individual Grants. Movement checks the live mesh, open passages and collision geometry on the current Level. Use **Switch Level** to start on another Level. **Reset view** returns to the start.

Changing the Representation or Level creates a history entry. Finishing an orbit updates the angles in the current Page Address. Pan, zoom and movement during a Walkthrough are temporary. Sharing a Walkthrough opens its registered start.

### Geometry and verification

Follow the Immersive Dome from Site to Subspace using these Page Addresses.

| Rank     | URL path            |
| -------- | ------------------- |
| Site     | `/e/ECO-SIT-000001` |
| Zone     | `/e/ECO-ZON-000001` |
| Facility | `/e/ECO-FAC-000007` |
| Level    | `/e/ECO-LVL-000012` |
| Space    | `/e/ECO-SPC-000090` |
| Subspace | `/e/ECO-SUB-000049` |

[Geometry resolution](../../apps/architectural-viewer/src/pages/geometry.ts) follows the Spatial Address on each mesh or its nearest tagged ancestor. The five Tree Building Level Views also isolate the physical plate so a Space that Spans Levels cannot bring its upper flights into a lower Level View. Opening that Space directly shows its full geometry. [Framing](../../apps/architectural-viewer/src/pages/isometric.ts) fits the visible triangles, including instances, to the available canvas at the selected angles. [Display geometry](../../apps/architectural-viewer/src/pages/presentation.ts) keeps Exploded offsets and Cut Plan intersections separate from the physical model. The white model redraws on resize and WebGL restoration.

From the repository root after `npm ci`, run the following checks. The WebGL audit uses one headless Chrome instance. Set `CHROMIUM_PATH` to use a specific executable.

```sh
npm run build:package
npm run test:viewer-contracts
npm run test:isometric -w apps/architectural-viewer
npm test -w apps/architectural-viewer
npm run build:viewer
```

The [independent inventory](../../scripts/verification/viewer/inventory.mjs) supplies 788 planned Capability Rules. The [audit](../../apps/architectural-viewer/tests/verify-renderer.mjs) renders all 788 Views and one alternate angle for each of the 390 variable-angle rules. It checks the camera type and measures foreground pixels for each frame. The [verification record](../../apps/architectural-viewer/verification/isometric.json) covers those rules and their declared variable parameters. Viewer source, configuration, contracts, lockfile and compiled model changes can invalidate the [build stamp](../../apps/architectural-viewer/scripts/page-release.ts). The model revision hashes the compiled JavaScript for current package sources, the JSON files they import or re-export and the package manifest. Outputs left behind by removed modules or imports do not affect it. When the stamp is stale, the resolver reports unverified. After an intentional change, rebuild the package and run `npm run test:isometric -w apps/architectural-viewer -- --record`. Review the updated record, rerun the tests and rebuild or restart Vite. The Chromium job on GitHub Actions repeats the audit from a clean checkout and compares the generated record with the committed one.

The browser suite checks direct loads, reloads, Back and Forward, [camera controls and the Representation picker](../../apps/architectural-viewer/tests/view-controls.mjs) at mobile and desktop widths. Run `npm run --silent inspect:viewer-contracts -- ./release/viewer-v1` to regenerate the Page map and planned rules in a new directory. Those generated rules alone provide no evidence of rendering support.

## Evidence boundaries

The 788 rules consist of 388 Axonometric, 389 Surface Plan, one Cut Plan, two Exploded, three Perspective and five Walkthrough choices. The 390 alternate angles exercise the two variable-angle kinds. The contract allows Section and Elevation Drawing, but neither has a rendering rule. Passing a pixel check cannot establish that labels remain legible or that a Section is physically accurate.

For mobile regression, use a 393 × 852 viewport, a short landscape canvas and touch input. After a two-finger pan, lift one finger and ensure no rotation reaches the URL. Check that labels disappear when no row fits. For the Level 2 Cut Plan inspect D21–D23 for picking planes and check glazing transparency. Browser emulation leaves physical device testing open.

[Routes and entry points](README.md) · [Build checks](operations.md)
