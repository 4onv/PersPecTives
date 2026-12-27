<img src="Assets/PersPecTives.png" width="290" alt="PersPecTives">

# What gets hidden?

An installer can see a canoe in a print. From a lower eye position the same canoe disappears behind a plinth. PersPecTives lets an exhibition team trace that obstruction and compare two changes before rehanging the work.

**Try the browser study.** Download this repository as a ZIP, extract it and open **index.html**. No build, account, camera, external requests or server. Choose **Walkthrough** for the seven-scene tour. With reduced motion enabled use Next to advance. Exit restores your own measurements.

**Native status.** This repository includes unverified Lens Studio JavaScript, an original print texture and a unit mesh. The required SPECS Base Template scene, official planning interview, CLAD/MCP build, LEAF run and native Preview recording are outstanding. This is not a completed Devpost entry. [Native integration and acceptance checks](devpost/native-workflow.md)

## Try a layout

1. Choose **Visitor view**, then compare 160 and 95 cm. Locate the canoe to see its anchor through the obstruction. The marker is an annotation. The printed canoe stays behind the plinth.
2. **Elevation** hatches the hidden surface. **Cutaway** traces twelve representative rays. **Plan** lets you drag the eye or move a plinth laterally. The two plan axes use different display scales.
3. Under **Adjust gallery dimensions**, measure from the wall below the centre of the print. Positive x points right when facing it. Enter the visitor's perpendicular wall distance, each plinth's centre offset, width, gap behind it, depth and height. All measurements use whole centimetres. A second plinth can overlap the first in projection.
4. Select any of the 15 positions in the comparison table to inspect that view. **Raise by** fixes only the selected eye. The two actions under **Keep every view clear** consider that eye and all 15 points. Undo compares alternatives. Reset returns to the reference gallery.
5. Save a local JSON study for a colleague. Reopening it validates dimensions and recomputes all results. No visitor identities or images are stored.

The default view is **53.6%** clear at 115 cm. Raising by 28 cm clears this eye but leaves the 95 cm centre at 66.1%. From the initial state either raise the print **49 cm** or translate the plinth **113 cm right** to clear the 15 samples and current eye. The alternative matters when the wall mount cannot move.

## Interaction

Tab moves focus. Enter activates buttons. Arrow keys adjust sliders. Numeric calibration duplicates the drag controls. A pointer or head mouse can activate the presets, viewpoint cells, view modes and adjustment buttons with a 1.2-second hover. Enable it under the matrix, leave to cancel and use Escape to stop. This browser feature has no eye tracking. Warm hatching, dash patterns, numbers and text complement color. The animated tour pauses in a hidden tab and starts in manual mode when reduced motion is requested.

## Engineering and evidence

- [Architecture, equations, independent checks and known limits](ARCHITECTURE.md)
- [Scene direction, references and 85-second demonstration](devpost/prototype-notes.md)
- [Official Round 3 rules](https://learn-specs.devpost.com/rules) and [setup](https://learn-specs.devpost.com/resources)

Run the suite with Node 22+ and Python 3.12 from the repository root. The app has no runtime dependencies. These commands install test tools only, in a separate working environment.

```sh
python -m pip install playwright==1.62.0
python -m playwright install chromium
npm install --prefix ../perspectives-tools --ignore-scripts axe-core@4.11.1
AXE_PATH=../perspectives-tools/node_modules/axe-core/axe.min.js SHOWCASE=../captures sh tests/run.sh
```

If Chromium is already available set CHROMIUM to its absolute executable path and skip the browser download. Windows users can run the shell script with Git Bash or run the listed Node and Python tests individually. Omitting AXE_PATH skips axe. The optional tests/artwork.py renderer regenerates Assets/Crossing.png from the original procedural drawing. Run that renderer only in a working copy if you want to replace the texture.

## Credits

Kun selected PersPecTives and provided the revised integrated wordmark. OpenAI Codex authored the implementation, generated the procedural landscape, scene and cube, and wrote the tests and working notes. No AI inference runs in the simulator. The public project contains no third-party design files or downloaded gallery images. See the design notes for inspiration and limits. The official skill pack reached its missing-project setup check. Its interview and approval are still pending.
