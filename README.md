<img src="Assets/PersPecTives.png" width="290" alt="PersPecTives">

# PersPecTives

An exhibit installer can see the whole print from one spot and miss how much the plinth hides from another visitor. Try different eye heights, trace the obstruction, then change the mount.

**Status** — Working offline browser simulator and portable, unverified Lens Studio JavaScript component. No native scene, .esproj, CLAD build, LEAF results or Lens Studio Preview recording yet. This repository alone cannot serve as a Round 3 submission.

## Try it in a minute

Extract the entire archive and open **index.html** in a modern browser. There is no install, camera access, server, account, analytics or external asset request.

1. Switch to **Visitor view**. At the initial eye height of 115 cm, 53.6% of the artwork is visible.
2. Choose 160 cm and then 95 cm. The visible share drops from 85.7% to 19.4%.
3. Return to **Spatial view**. Dashed rays and striped artwork identify the obstruction. Press **Raise artwork** at 95 cm. The lower edge moves from 80 to 129 cm. All three example heights now clear.
4. Try the extreme case. Set the eye height to 80 cm and the plinth to 125 cm. The mount cannot clear it within the modeled range. Lower the plinth and try again. Reset restores the original scene.

Use Tab and Enter for buttons and arrow keys for sliders. The eye heights illustrate positions, not population averages or disability categories.

## Geometry

The print spans 80 × 60 cm at 200 cm from a centered viewer. A 100 cm wide solid plinth covers depths 90 through 140 cm. Every modeled horizontal ray falls within its width. At depth d a line to print height y passes at eye + (y − eye) × d / 200. Because this is linear, checking the two ends of the depth interval suffices. The larger of the two clearance thresholds determines the exact hidden height. The lift leaves positive clearance at whole-centimetre resolution. Twelve illustrative rays sample the print independently of the percentage.

The spatial diagram draws rays through the plinth for inspection. Visitor view projects the front and top faces from the selected eye with automatic framing. Only the print area counts. The frame, lateral offsets, crowds, refraction and room measurements are outside the model. Validate the actual exhibit with visitors. This is a design aid, not a compliance determination.

## Reproduce checks

Run from the extracted directory with Node.js 22+ and Python 3.12 in a virtual environment.

```sh
node tests/geometry.js
node tests/component.js
python -m pip install playwright==1.62.0
python -m playwright install chromium
python tests/browser.py
```

Set CHROMIUM to an existing Chromium executable to skip the browser download. Browser tests open index.html from disk, exercise desktop and emulated touch controls, and check the missing-geometry failure state. Component tests use local doubles for Snap APIs. They cannot verify runtime bindings, rendering, targeting or comfort on device.

## Native continuation and authorship

See [planning notes](devpost/prototype-notes.md) and [native workflow](devpost/native-workflow.md). The shared model and candidate Lens component live in Assets/PersPecTives.js. The browser adds two projections, continuously adjustable dimensions and a three-height comparison. The proposed Lens uses discrete presets and hands-free controls.

Kun selected the concept and name and supplied the logo. OpenAI Codex authored the prototype code, original scene geometry, illustrative artwork, tests and working notes with AI assistance. No inference runs inside the simulator. No organizer skill files, vendor libraries or third-party assets are bundled. The official planning interview and native build remain open.
