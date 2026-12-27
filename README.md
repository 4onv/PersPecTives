<img src="Assets/PersPecTives.png" width="290" alt="PersPecTives">

# What gets hidden?

An installer can see a canoe in a print. From a lower eye position the same canoe disappears behind a plinth. PersPecTives lets an exhibition team trace that obstruction and compare two changes before rehanging the work.

## Open the installation book

From the extracted project folder, use Node.js 24 with built-in SQLite.

```sh
node server.js
```

Open **http://127.0.0.1:4173/**. There are no npm runtime packages. The process binds only to that computer. Each book uses its own private key, has a separate revocable read-only key and stores immutable revisions in SQLite. Copy your editor key privately before closing the page. A lost key cannot be recovered through the UI. [Storage, security, API and testing](INSTALLATION.md)

**Offline option.** Download this repository as a ZIP, extract it and open **index.html**. No build, account, camera, external requests or server. Choose **Walkthrough** for the ten-scene tour. With reduced motion enabled use Next to advance. Exit restores your own measurements.

**Native status.** The [Lens Studio 5.26 source kit](native/README.md) includes a Khronos-validated glTF rig, artwork, a unit mesh, JavaScript controls and a proposed LEAF scenario. Run `node native/check-kit.js` to check the files offline. The required SPECS Base Template scene, official planning interview, CLAD/MCP build, LEAF run and native Preview recording are outstanding. This is not a completed Devpost entry. [Round 3 setup and evidence checklist](devpost/round-3.md) · [Native acceptance checks](devpost/native-workflow.md)

## Find a blind spot in 30 seconds

Select **Narrow divider**. The 15 measurement cells are all clear, yet the canoe disappears 20 cm to the right of centre. At a 95 cm eye height, slide along **Between viewpoints**. The canoe is blocked from approximately +14.55 to +25.53 cm. Choose **Nominal +15 cm** and drag the split across the print. The art returns, yet the tightest ray passes only **0.83 mm** above the plinth. Switch to **5 mm target +20 cm** to compare the higher mount. This is the default recommendation for that example target. Both proposals show 100% of the surface. Only one reaches the selected gap.

The **Eye** and **Gap** selectors stay beside the artwork on phones. Eye jumps between 95, 115 and 160 cm. The inspector slider accepts intermediate heights. Gap sets a vertical design allowance from 0 to 20 mm. The limiting line shows one offset that produces the smallest separation, the eye height tested, the perpendicular wall distance and the plinth. A pin identifies a viewing line, so the tightest offset can be between pins.

Switch to **Two display cases** to examine overlapping sightlines from the left, or **Single plinth** for the centred installation. Choose **Working report** to download a self-contained HTML record. Open it in any browser and print or save as PDF. It includes physical dimensions, the sampled grid, continuous spans and candidate adjustments. Save study exports editable JSON separately.

## Check an installation before moving it

1. In the server workspace, pin the current +20 cm position. Set the lateral offset to 0 and pin the centre. Return to +20. Select **Save layout** and bind the first revision. Keep its editor key private.
2. Choose **Nominal +15 cm** and apply it. Save R2 and inspect the signed gap in the installation book. The nearest ray clears the divider by just **0.83 mm**.
3. Try the default example of a 5 mm vertical allowance. Preview a **137 cm** mount, 5 cm above R2. Apply it, save R3 and export the two-page report. Change the target to match a real measurement plan. It has no regulatory significance.
4. Inspect any earlier revision without editing it. To restore a proposal, load its measurements into the working scene and save a new revision. Pinned positions retain their eye height, lateral offset and distance while the layout changes.

## Try a layout

1. Choose **Visitor view**, then compare 160 and 95 cm. Locate the canoe to see its anchor through the obstruction. The marker is an annotation. The printed canoe stays behind the plinth.
2. **Elevation** hatches the hidden surface. **Cutaway** traces twelve representative rays. **Plan** lets you drag the eye or move a plinth laterally. The two plan axes use different display scales.
3. Under **Adjust gallery dimensions**, measure from the wall below the centre of the print. Positive x points right when facing it. Enter the visitor's perpendicular wall distance, each plinth's centre offset, width, gap behind it, depth and height. All measurements use whole centimetres. A second plinth can overlap the first in projection.
4. Select any of the 15 positions in the comparison table to inspect that view. Expand **Single viewpoint only** for a lift that ignores the path and gap target. The two actions under **Clear the samples** consider that eye and all 15 points. Undo compares alternatives. Reset returns to the reference gallery.
5. Save a local JSON study for a colleague. Reopening it validates dimensions and recomputes all results. No visitor identities or images are stored.

The **Single plinth** starting view is **53.6%** clear at 115 cm. Raising by 28 cm clears this eye but leaves the 95 cm centre at 66.1%. From the initial state either raise the print **49 cm** or translate the plinth **113 cm right** to clear the 15 samples and current eye. The alternative matters when the wall mount cannot move.

## Interaction

Tab moves focus. Enter activates buttons. Arrow keys adjust sliders. Numeric calibration duplicates the drag controls. A pointer or head mouse can activate the presets, viewpoint cells, view modes and adjustment buttons with a 1.2-second hover. Enable it under the matrix, leave to cancel and use Escape to stop. This browser feature has no eye tracking. Warm hatching, dash patterns, numbers and text complement color. The animated tour pauses in a hidden tab and starts in manual mode when reduced motion is requested.

## Engineering and evidence

- [Architecture, equations, independent checks and known limits](ARCHITECTURE.md)
- [Scene direction, references and 85-second demonstration](devpost/prototype-notes.md)
- [Official Round 3 rules](https://learn-specs.devpost.com/rules) and [setup](https://learn-specs.devpost.com/resources)

Run the suite with Node 24 and Python 3.12 from the repository root. The browser requires no build step. The optional local service uses Node built-ins. These commands install test tools only, in a separate working environment.

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
npm install --prefix ../perspectives-tools --ignore-scripts axe-core@4.11.1 gltf-validator@2.0.0-dev.3.10 typescript@5.9.3
TYPESCRIPT_PATH="$PWD/../perspectives-tools/node_modules/typescript" GLTF_VALIDATOR="$PWD/../perspectives-tools/node_modules/gltf-validator" AXE_PATH=../perspectives-tools/node_modules/axe-core/axe.min.js SHOWCASE=../captures sh tests/run.sh
```

If Chromium is already available set CHROMIUM to its absolute executable path and skip the browser download. Windows users can run the shell script with Git Bash or run the listed Node and Python tests individually. Omitting AXE_PATH skips axe. The optional tests/artwork.py renderer regenerates Assets/Crossing.png from the original procedural drawing. Run that renderer only in a working copy if you want to replace the texture.

The perspective comparison in tests/optics.py requires WebGL 2. The interface falls back to a parallel image plane if it is unavailable. The script also tests that fallback. Set GLTF_VALIDATOR to the installed module directory for external format validation. Without it the node names and geometric target checks still run. TYPESCRIPT_PATH enables a syntax and behavior rehearsal with test doubles, including a deliberately dropped Path event. Only the editor can verify the actual Leaf package, decorators and Preview interactions.

To capture a silent simulator walkthrough run `SHOWCASE=../fresh-captures python tests/record.py` with FFmpeg and libx264 available. Use a fresh destination. For the captioned installation case use `SHOWCASE=../book-captures python tests/film-book.py` with FFmpeg drawtext. Both videos use timed browser frames. A real Lens Studio Preview recording is still required.

## Credits

Kun selected PersPecTives and provided the revised integrated wordmark. OpenAI Codex authored the implementation, generated the procedural landscape, scene and cube, and wrote the tests and working notes. No AI inference runs in the simulator. The public project contains no third-party design files or downloaded gallery images. See the design notes for inspiration and limits. The official skill pack reached its missing-project setup check. Its interview and approval are still pending.
