# Immersive Dome study

From Home select **Menu → Immersive Dome**. To inspect a planted bed, open **Garden → Planting & water**. The [Facility Page](pages.md) is a separate scene. The [model specification](../architecture/immersive-dome.md) describes the physical assumptions and open work.

## Entry and camera controls

Open `/dome` or select **Facilities → ECO-FAC-000007 · Immersive Dome → Explore the immersive dome** in Campus review. The plan puts E07 at the bottom. The shared package retains the P01 site coordinates.

- **Garden** shows eight planted beds around the auditorium. Switch between 12 seats and an open floor. Both layouts keep the 4.5 m presentation floor and the approach from E07 clear.
- **Presentation** starts _Flying rivers_. From 3D it opens the entrance view. From Plan or Inside in **Garden**, or Plan in **Access**, it preserves the current viewpoint. Play, pause or replay the illustrated water cycle. Reduced motion starts paused.
- **3D** offers a cutaway and full shell. **Plan** hides the canopy. **Inside** offers the entrance, an audience seat or the garden path. Drag to look around. With the canvas focused use the arrow keys, +, − and Home.
- In **Campus review → Routes**, choose **Hosted dome visit** for the journey from the Arrival Pavilion to the center of the Immersive Dome.

### P12.1 · Occupied routes and exits

- **Access** opens the P12.1 drawing. Compare **Seated** and **Open floor** in Plan or 3D. E1 is the mobility-device position and E2 is the companion. Both count toward the 12 guests. Changeover tracks the 12 upright chairs through five steps. Use the arrows in reverse to restore the banks. The occupied plans are a removable study layer. Access, Garden and Presentation share one seating layout, so a change in one carries to the others. **Sightlines, light & sound** keeps its own.
- Select a bank, display, the centre, garden loop or E1 docking. Green shows the swept route and amber marks the nearest physical constraint. The blue dashed circle shows the 1.60 m turn. E1 can turn in place beside E2. **Full route table** exports both directions with Dome-local XY and exterior EC-LOCAL XYZ coordinates. Interrupting playback through **Access** selects the return route.
- **E07 unavailable** suspends admission and shows the evacuation route between displays 4 and 5, through the opposite opening at (44, 33, 0). Its 2.40 m walk bypasses P12 and joins P05 at (28.191, 10.261, 0). From there the two routes share the existing return network. **Both exits unavailable** blocks every leg. The outbound walk is specific to the Dome study. It adds no ordinary two-way connections, registered stops or new spatial identities. In `domeApproach`, the exit-only spans have null register indices.

### P12.2 · Seating and changeover

Open **Access → Changeover → Rehearse all 12 chair moves**. The full rehearsal begins with 12 empty chairs. The first move parks E1 for the occupied accessible arrangement. Play, pause, scrub or select a chair to inspect its pivot. **Base** shows the mechanism in 3D. **Restore** follows the same route in reverse. Returning to Changeover shows the last complete row, with E1 reserved for the mobility device.

Use **Manual or retractable?** to compare changeover options. Rehearsal time is accelerated. The export lists both move orders and the rack centers in Dome-local metres.

### P12.3 · Presentation, light and sound

Open **Presentation → Sightlines, light & sound** for the first frame of _Flying rivers_. Choose **Plan** for the ray paths, **Equipment** for the service plan, or cut the model through E07 or both seating banks. The sections project the selected rays onto the drawing, including points outside the cut plane. **Inside** places the camera at the selected eye. **Presentation** returns to playback.

The visibility export separates observer and projector paths. The equipment export includes position, orientation, mounting, feeds and nominal aims. Scene settings are illustrative.

### P12.4 · Permanent planting and water

Open **Garden → Planting & water**. The study starts at Botanical Display 6. Pick a number on the plan or choose a display. **Inside** looks out from the walk. **3D** shows the selected tool reach. **Bed section** and **E07 detail** are schematics. **Pipes** shows the actual routes in plan. The three CSV exports list the eight linked Subspaces, 120 component checks and 24 routes in Dome-local metres.

Use **Current**, **Mature** and **Pruned** to compare the model, growth assumptions and maintained envelopes. In the pipe diagram green indicates supply, blue recovery and amber overflow. For the selected display, a solid route marks a circuit carrying water in the current test. Drip lines are always solid and turn gray when no water is delivered.

### Dome checks

From the workspace root, run the following checks individually. The exterior check compares the full campus model with the viewer's measured profile. Use `--record` on the second command to update it after reviewing model changes. The browser check uses an existing production build or a local `VIEWER_URL`.

```sh
node --import tsx --test --test-concurrency=1 packages/eco-campus/tests/dome*.test.ts
node --import tsx scripts/verification/dome-approach.ts
node apps/architectural-viewer/tests/dome-access.mjs
```

## P12.6 acceptance still required

Preserve both entry paths. Round-trip all 16 Dome Page Addresses and all 29 original paths. On the Facility Page check both plans, Axonometric and the three fixed Perspectives. In the study compare both layouts, shell and cutaway, plan, Entry, Seat or Floor, Path, play, pause, replay, reset and reduced motion. Check that temporary fittings and picking planes never leak into architectural drawings. Exercise entry, switching and disposal repeatedly. Record scene cost, build identity and any failures.

Test mobile and desktop on Chromium, Firefox and WebKit, separating emulation from device results. Reproduce the [Page verification record](pages.md). These remain acceptance criteria until the combined review is recorded.
