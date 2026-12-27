# Geometry and verification

## One model, two rendering environments

Assets/PersPecTives.js defines the numerical kernel, exposes it to Node and regular browser scripts, and starts its Lens adapter only in the Snap runtime. The legacy three-argument function is a closed-form regression oracle for the centred, full-width scene. The app and Lens use measureScene, audit and slidePlan. gallery.js draws the print, projection and spatial diagrams. app.js owns validated scene data, undo snapshots, the temporary walkthrough, keyboard and dwell controls and study exchange. GalleryAnchor.js snapshots camera yaw and pose into a world-space origin on start. Only explicit placement changes it afterwards.

## Derivation

The print is on z=0 over x in [−40,40], y in [base,base+60]. The viewer is at (xₑ,e,D). Each opaque, floor-standing, axis-aligned solid occupies [x₀,x₁] × [0,h] × [n,n+depth]. D is at least 180 cm and no front extends beyond 165 cm. The positive separation avoids projections through infinity.

Project the top corners onto the wall using

    X = xₑ + (x − xₑ) D/(D − z)
    Y = e  + (h − e)  D/(D − z)

Straight top edges project to segments. Since both the eye and print are above the floor, a ray blocked at a given y is also blocked at every lower print y at the same x. The maximum projected top edge across solids therefore bounds the union. Split the horizontal span at clipped segment endpoints, crossings between edges and intersections with the top and bottom of the print. Select the highest segment at each interval midpoint. Its clipped height is affine over that interval, so the trapezoid integral gives the hidden area without double counting. Vertical edges have zero area but can constrain clearance. The implementation uses floating point with a 1e−9 tolerance at contact. The 12 drawn rays and hatch spacing never determine the score.

The area score is 100 × (1 − hidden area / 4800). A point touching a plinth still fails clearance. Rounded percentages can therefore read 100 while an adjustment is needed. The canoe check is one point at x=−4, y=base+13, not a segmentation of the whole boat.

**Lift.** The lowest permitted whole-cm move is one integer strictly above the maximum projected obstruction, less the current base and clamped at zero. Take the largest required lift over 15 fixed sample eyes and the current eye. Disable it if the result exceeds the 180 cm mount cap.

**Shift.** For a bottom-edge point u, the ray at depth z has x = u + z(xₑ−u)/D and y = base + z(e−base)/D. Intersect the plinth depth interval with y ≤ h. On that clipped interval, evaluate the left and right x extrema at both ends. Expand by half the box width and subtract its centre to obtain a closed interval of forbidden common shifts. Reject any shift in any such interval or with a final centre outside ±130 cm. Test integers in increasing magnitude, preferring right on ties. This is exact over that discrete search domain. It does not establish whether the room or walking path can accommodate the move.

## Review and independent evidence

Run tests/run.sh for the reproducible checks. Results below are observations from Chromium in Linux, not Lens performance figures.

| Test | Evidence |
|---|---|
| geometry.js | 206,976 centred cases checked against the separate endpoint formula, including positive-clearance minimality |
| spatial.js | Seed 24891, 5,000 two-solid scenes, mirrored order and union monotonicity, 200,000 three-axis line-segment versus box checks, 0 disagreements |
| spatial.js | 100 partially hidden scenes, 320 × 240 midpoint raster each. Worst absolute deviation from analytic area was 0.207 percentage points across 7.68 million rays |
| spatial.js | 150 exhaustive shift comparisons, coincident obstacles, exact tangency, bad dimensions and invalid numbers |
| projection.py | Chromium SVG polygon fill checks across 105 visitor views on a 160 × 120 grid. Largest area deviation was 0.484 percentage points. This measures sampling difference, not a bound on model uncertainty |
| component.js and anchor.js | API doubles only. Mesh indices and finite vertices, node reuse, calibration, dwell, 120 action cycles, rotation and explicit re-placement |
| browser.py, workflow.py and drag.py | Real local file in Chromium. Keyboard and emulated touch, 320–1440 px, out-of-range dimensions, missing assets, reversible plan movement, save/load, rejected JSON, reduced motion, seven tour steps and dwell cancellation |
| accessibility.py | axe-core WCAG 2.0/2.1 A and AA rules on main, calibration and tour in two viewports. Automated coverage is incomplete |

The workflow test prints the median and 95th percentile of 100 successive input handlers, including SVG DOM updates. These timings exclude painting, native rendering and GPU work. Re-run on target hardware.

## Boundaries and failure handling

A JSON export holds a version, one scene and derived results. Only validated numeric fields and box count are copied on browser import. Results and extra keys are ignored. Malformed, oversized or invalid input leaves the last valid scene intact. Undo keeps at most 60 changes in memory. Save before closing the tab.

No camera scan, person tracking, room reconstruction or persistence between sessions. The plan assumes one flat wall and no tilt. The visitor camera follows the artwork framing and uses a parallel image plane. Solid projection covers the correct silhouettes but overlapping box faces use painter ordering. The elevation mask is an area diagram. The cutaway intentionally draws rays through solids. Neither is a prediction of optical rendering through eyewear. The two boxes may intersect physically. A clear sample is not a promise about all heights, positions, mobility, visual acuity, lighting or circulation. Validate the installation with people using the actual space.
