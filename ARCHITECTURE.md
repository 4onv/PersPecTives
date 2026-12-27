# Geometry and verification

## One model, two rendering environments

Assets/PersPecTives.js defines the numerical kernel, exposes it to Node and regular browser scripts, and starts its Lens adapter only in the Snap runtime. The legacy three-argument function is a closed-form regression oracle for the centred, full-width scene. The app and Lens use measureScene, audit and slidePlan. gallery.js draws the print, fallback projection and spatial diagrams. optics.js renders the visitor view. studies.js defines the three example installations and produces printable reports. app.js owns validated scene data, undo snapshots, the temporary walkthrough, keyboard and dwell controls and study exchange. GalleryAnchor.js snapshots camera yaw and pose into a world-space origin on start. Only explicit placement changes it afterwards.

### Optional installation service

[Installation book](INSTALLATION.md) documents the Node 24 server, versioned SQLite data, measurements, local access and tests. The static entry point remains independent. Only HTTP delivery injects the book controls. The server revalidates fields and calls the shared kernel on each read, write and export. margin.js supplies the same integer clearance comparisons to the draft and the server. analysis.js checks that the nominal lift agrees with inverse projection. See the separate rational oracle in tests/book-oracle.py. section.js clips the oblique plane through the active eye and canoe point, and draws it in the browser and exported report. A server scene export is a manual input to the unverified Lens adapter.

## Derivation

The print is on z=0 over x in [−40,40], y in [base,base+60]. The viewer is at (xₑ,e,D). Each opaque, floor-standing, axis-aligned solid occupies [x₀,x₁] × [0,h] × [n,n+depth]. D is at least 180 cm and no front extends beyond 165 cm. The positive separation avoids projections through infinity.

Project the top corners onto the wall using

    X = xₑ + (x − xₑ) D/(D − z)
    Y = e  + (h − e)  D/(D − z)

Straight top edges project to segments. Since both the eye and print are above the floor, a ray blocked at a given y is also blocked at every lower print y at the same x. The maximum projected top edge across solids therefore bounds the union. Split the horizontal span at clipped segment endpoints, crossings between edges and intersections with the top and bottom of the print. Select the highest segment at each interval midpoint. Its clipped height is affine over that interval, so the trapezoid integral gives the hidden area without double counting. Vertical edges have zero area but can constrain clearance. The implementation uses floating point with a 1e−9 tolerance at contact. The 12 drawn rays and hatch spacing never determine the score.

The area score is 100 × (1 − hidden area / 4800). A point touching a plinth still fails clearance. Rounded percentages can therefore read 100 while an adjustment is needed. The canoe check is one point at x=−4, y=base+13, not a segmentation of the whole boat.

**Lift.** The lowest permitted whole-cm move is one integer strictly above the maximum projected obstruction, less the current base and clamped at zero. Take the largest required lift over 15 fixed sample eyes and the current eye. Disable it if the result exceeds the 180 cm mount cap.

**Shift.** For a bottom-edge point u, the ray at depth z has x = u + z(xₑ−u)/D and y = base + z(e−base)/D. Intersect the plinth depth interval with y ≤ h. On that clipped interval, evaluate the left and right x extrema at both ends. Expand by half the box width and subtract its centre to obtain a closed interval of forbidden common shifts. Reject any shift in any such interval or with a final centre outside ±130 cm. Test integers in increasing magnitude, preferring right on ties. This is exact over that discrete search domain. It does not establish whether the room or walking path can accommodate the move.

## What happens between the sample eyes?

For a target at (u,v,0), clip the box depth interval to v + z(e − v)/D ≤ h. On the remaining interval invert the x projection to obtain the eye position

    xₑ = u + (x − u) D/z

For fixed x and u this expression is monotone in positive z. Since z < D, the leftmost eye uses the left side of the box and right end of the target. The rightmost eye uses the opposite pair. Evaluate both limits at both clipped depths. The connected set of possible intercepts maps to a closed interval, including tangency. Merge the intervals over boxes and clip to [−120,120]. For a detail use u = −4 at v = base + 13. For the complete print use the whole bottom edge at v = base.

A ray only rises when the base or eye height increases. corridorLift checks the lower of the current height and 95 cm, then binary searches integer bases through 180 cm for the first with no blocked offsets. A single touching offset can still fail a line whose clear length rounds to 240 cm. Distance is fixed throughout. This is a sightline test, with no assertion that the visitor can occupy every point.

In Narrow divider all 15 fixed points pass. At the 95 cm eye the detail disappears from +14.545 to +25.531 cm. At least some print is obstructed from +8.737 to +32.947 cm. A base of 132 cm removes both intervals. Set the base to 131 cm to reproduce the last failing height.

## Rendering and scale

The WebGL 2 camera starts at the selected eye and aims at the centre of the work. Each pixel generates a ray using a 30° vertical field of view, orthonormal camera axes and the current aspect ratio. Wall, floor and slab intersections compete for the nearest positive hit. The print uses physical wall coordinates to sample the procedural texture. Shadows and the optional detail marker do not enter the score. Looking obliquely changes apparent size. The denominator remains 4,800 square centimetres even when part of the print falls outside the viewport.

## Review and independent evidence

Run tests/run.sh for the reproducible checks. Results below are observations from Chromium in Linux, not Lens performance figures.

| Test | Evidence |
|---|---|
| geometry.js | 206,976 centred cases checked against the separate endpoint formula, including positive-clearance minimality |
| spatial.js | Seed 24891, 5,000 two-solid scenes, mirrored order and union monotonicity, 200,000 three-axis line-segment versus box checks, 0 disagreements |
| spatial.js | 100 partially hidden scenes, 320 × 240 midpoint raster each. Worst absolute deviation from analytic area was 0.207 percentage points across 7.68 million rays |
| spatial.js | 150 exhaustive shift comparisons, coincident obstacles, exact tangency, bad dimensions and invalid numbers |
| bands.js | 1,156,800 checks against a separate depth inequality oracle across 2,400 two-box scenes and 241 offsets for each target. Zero disagreements. 2,400 lift feasibility and minimality checks using the interval solver. One Node run took 45 ms for 96,000 interval unions |
| optics.py | 45 Chromium WebGL scenes including rational divider boundaries and the last failing mount height, 367,215 print pixels, zero classification disagreements with CPU checks. Median 10 ms diagnostic readback at 240 × 150. This includes synchronization and does not measure frame rate |
| report.py | Offline report export, continuous solution, undo and tour restoration at 320, 390 and 1440 px |
| rig.js | Nine named nodes, six controls with separated initial dwell cones. Khronos glTF validator 2.0.0-dev.3.10 returned zero errors and warnings. Snap import is pending |
| projection.py | Chromium SVG polygon fill checks across 105 visitor views on a 160 × 120 grid. Largest area deviation was 0.484 percentage points. This measures sampling difference, not a bound on model uncertainty |
| component.js and anchor.js | API doubles only. Mesh indices and finite vertices, node reuse, calibration, dwell, 120 action cycles, rotation and explicit re-placement |
| browser.py, workflow.py and drag.py | Real local file in Chromium. Keyboard and emulated touch, 320–1440 px, out-of-range dimensions, missing assets, reversible plan movement, save/load, rejected JSON, reduced motion, tour controls and dwell cancellation |
| accessibility.py | axe-core WCAG 2.0/2.1 A and AA rules on main, calibration and tour in two viewports. Zero reported violations. Bidirectional Tab checks cover mobile focus at widths of 320, 390 and 520 px. Automated coverage is incomplete |

The workflow test prints the median and 95th percentile of 100 successive input handlers, including SVG DOM updates. One run measured 0.5 ms median and 1.5 ms at the 95th percentile. These timings exclude painting, native rendering and GPU work. Re-run on target hardware.

## Mounting tolerance and rounding

At depth fraction t, the outermost rays span ±(40 + 80t) cm. For each box, clip the depth range against that span and evaluate the lowest ray at its limiting endpoint. Represent t as z / (160D), where z is the depth scaled by 160 and D is wall distance. Even a half-centimetre edge yields an integer z at the horizontal entry plane. For base B, eye e and box top H, compare the signed numerator `(160D − z)B + ze − 160DH` with zero and test ten times that numerator against the mm target times 160D. Cross-products for ordering gaps stay below 2^53 throughout the validated ranges. Division is used only for presentation and witness positions. Ties keep the first line and box in input order.

The limiting ray's x is chosen by projecting the box's left and right sides back through the opposite print edges and clamping the supplied offset into that interval. A user can see why a pin at one position constrains a nearby position on its viewing line. Server input excludes all witness values and results. The rational oracle independently enumerates ray crossings, checks each reported gap and confirms that the witness reaches the specified box.

An area is never used to decide whether a mount clears. A sliver that rounds to 100% is labelled >99.9%. Zero-area tangency can genuinely yield 100% and still fail the line test. The unverified Lens adapter uses nominal dimensions only. Vertical allowances are part of the browser and server study.

## Boundaries and failure handling

A JSON export holds a version, one scene and derived results. Only validated numeric fields and box count are copied on browser import. Results and extra keys are ignored. Malformed, oversized or invalid input leaves the last valid scene intact. Undo keeps at most 60 changes in memory. Save before closing the tab.

The offline simulator and native reference do not persist sessions automatically. The optional installation server persists explicitly saved revisions. No camera scan, person tracking or room reconstruction. The plan assumes one flat wall and no tilt. If WebGL 2 is unavailable the visitor view falls back to an SVG image plane parallel to the wall. Its overlapping box faces use painter ordering. The elevation mask is an area diagram. The cutaway intentionally draws rays through solids. Neither is a prediction of optical rendering through eyewear. The two boxes may intersect physically. A clear sample is not a promise about all heights, positions, mobility, visual acuity, lighting or circulation. Validate the installation with people using the actual space.
