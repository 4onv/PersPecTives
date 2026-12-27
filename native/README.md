# PersPecTives · SPECS source kit for Lens Studio 5.26

**Evidence boundary.** This kit is a glTF placement prefab source, JavaScript components and original assets. It requires Lens Studio to generate the actual scene, project identifiers, materials and SIK bindings. Structural validation cannot establish whether Lens Studio retains every node, applies scale correctly or runs these scripts. No Preview or device results have been recorded.

## Start outside the editor

Extract the full bundle, including Assets, native and devpost. From its root run `node native/check-kit.js` with Node 24. This reads the embedded glTF geometry, checks dimensions, indices, artwork and input names, and recomputes the divider fixture. [scene.json](scene.json) is an assembly guide for the builder. Lens Studio does not consume it. The original transparent PersPecTives.png is optional identity artwork. Keep it outside the measured print.

After creating the real project, run `node native/check-kit.js --project "PATH_TO_SAVED_PROJECT"` from the kit. It looks for one .esproj and checks file presence for the Codex configuration and learner brief. Missing config returns exit code 2. The brief is expected to be absent before the interview. It never reads credentials, checks plugin operation or approves the brief. Confirm connectivity and approvals in the editor and Codex.

## Import order

1. Complete the [official project and CLAD workflow](../devpost/native-workflow.md) in a fresh SPECS Base Template. Use a saved project with Lens Studio open before starting Codex. Confirm the MCP server and plugin separately. Work from the approved learner brief.
2. Import GalleryRig.gltf into Scene Hierarchy. Enable metre-to-centimetre conversion once. Its data buffer is embedded. Keep named child nodes separate. Some importers discard empty nodes. If necessary restore Model and Readout using the transform table below. Verify GalleryOrigin's effective scale is unity in Lens units before attaching cm-based runtime geometry.
3. Import Assets/UnitCube.obj, Assets/Crossing.png, Assets/GalleryAnchor.js, Assets/PressTarget.js and Assets/PersPecTives.js. Create double-sided unlit materials with a flat white base, one plain and one textured with Crossing.png. Check the cube mesh bounds itself span one Lens unit before applying runtime scales. Material, depth, winding and UV orientation require visual checks.
4. Add the GalleryAnchor component on GalleryOrigin. Assign the tracked camera. Keep the root outside the camera hierarchy. Add the PersPecTives component on Model. Set the cube, artwork, unlit and camera inputs. Add a bright Text on Readout with space for four lines and assign it to status. Leave studyJson blank for the default study or paste narrow-divider.json.
5. Assign each control SceneObject to the Model field below. Use [Interaction Kit 4](https://docs.lensstudio.com/develop/frameworks/interaction-kit/get-started) from the SPECS Base Template. On each plate add one Box Collider of size 17.4 × 8.6 × 0.4 cm, centred locally, and one Interactable. Attach PressTarget.js to that same object. Set **interactable** to its Interactable and **controller** to Model’s PersPecTives script. Retain targeting feedback and MouseInteractor. Do not bind a second trigger callback. If a mesh imports as separate surfaces, put the components on the common named parent at the plate centre. Check hit volumes visually.
6. The [Snap JavaScript interaction example](https://docs.lensstudio.com/get-started/coming-from-another-tool/lens-studio-for-unity) uses OnStartEvent and onTriggerEnd. Here the bridge maps the plate by SceneObject identity. Each target stays latched while the head points at it, rearms after one frame away and ignores hidden hierarchies. Dwell is 1.2 seconds. Try early cancellation, hold after activation, pinch during dwell, and pinch elsewhere while holding. Confirm only one edit per entry.

| Child | Centre in local cm | Binding |
|---|---|---|
| Model | 0, −27, 0 | yaw −53°, uniform 0.19 |
| Readout | 0, 13, 0 | Text → status |
| Eye | −21, −28, 5 | eyeButton · press(0) |
| Raise | 0, −28, 5 | liftButton · press(1) |
| Reset | 21, −28, 5 | resetButton · press(2) |
| Move | −21, −46, 5 | moveButton · press(3) |
| Path | 0, −46, 5 | pathButton · press(4) |
| Slide | 21, −46, 5 | slideButton · press(5) |

The control faces and lettering are original triangle meshes. Each plate is 17.4 × 8.6 cm. At the proposed starting pose the six centre directions are more than 0.13 radians apart. The 0.065 radian dwell cones can overlap after walking, where nearest direction wins. Check comfort and move targets if needed. The glTF does not contain a second, static copy of the exhibit. The component creates it from measurements.

**Actions.** Eye cycles 115, 160 and 95 cm. Raise clears the active eye. Reset restores the imported scene. Move toggles between centre and a nonzero imported viewpoint, otherwise it advances in 40 cm steps. Path runs clearRail() on the entire 240 cm line at the lower of the active and 95 cm eye heights. This is nominal geometry at the active distance only. Slide shifts the plinths for the samples and current eye. Inspect the path readout again after Slide. all() remains a sample-only script method. GalleryAnchor.place() recentres the group when called explicitly.

## Preview test

1. After learner approval, ask CLAD to adapt these reference scripts in the saved project. Follow [Snap’s LEAF setup](https://docs.lensstudio.com/build-with-ai/clad/tools/test-your-lens-with-leaf). Check Interaction Kit and Leaf are both 4.0.0 or newer. For Leaf, use Asset Library or the CLAD skill `/specs-leaf-install-packages`. Review the official plugin permission prompt with the owner. It requests filesystem, Asset Library and push-to-device access. Stop if approval is unavailable.
2. Ask `/specs-leaf-write-scenarios` to integrate [DividerScenario.ts](leaf/DividerScenario.ts) and [PerspectivesIndex.ts](leaf/PerspectivesIndex.ts) into Assets/Tests and cover remaining approved criteria. The supplied files follow Snap’s documented API, with compilation pending. Add **only the index** to an enabled scene object. If an index already exists, merge the scenario entry there instead. Keep target names unique and place the Text directly on Readout.
3. Paste [narrow-divider.json](narrow-divider.json) in Study JSON. Aim between plates to avoid accidental dwell. Select the SPECS device, reset [Interactive Preview](https://docs.lensstudio.com/get-started/connect-and-test/preview-lenses-for-specs), then use LEAF → New Session → + → **perspectives_divider** → Run, or `/specs-leaf-run-in-preview`. Filter Logger by that ID. A missing trigger, wrong fixture or incorrect readout must fail. Record the actual output. For a negative control in a disposable test copy change the expected 132 to 133, verify failure, restore and repeat.
4. Repeat by hand with mouse hover and click for pinch, then by dwell. Check the printed canoe and occlusion geometry visually at each step. A text assertion cannot check UVs, depth, world locking or comfort. Close and reopen the saved project and repeat before recording real Preview.

| Action after reset | Expected readout |
|---|---|
| Start at +20 cm | 76.7%, canoe hidden, 15/15 clear, Path +15 cm |
| Move to centre, then Raise | 100%, canoe visible, still 117 cm, Path +15 cm |
| Move back | 76.7%, canoe hidden |
| Path | 132 cm, 100%, nominally clear, only 0.83 mm gap |
| Reset, Eye | 115 cm eye, 100%, Path +15 cm for the lower eye |
| Reset | Original 95 cm eye and 117 cm bottom |

## Documentation review

| Official reference | Source decision | Still requires Preview |
|---|---|---|
| [Snap glTF import](https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/gltf-import) and [3D formats](https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/assets-pipeline/3d-object-import) | Embedded glTF 2.0 buffers in metres and separate OBJ primitive | Node retention, scale, face visibility and material overrides |
| [Transform](https://docs.lensstudio.com/api/lens-scripting/Transform), [quat](https://docs.lensstudio.com/api/lens-scripting/quat) and [vec3](https://docs.lensstudio.com/api/lens-scripting/vec3) | Snapshot translation and yaw once using world setters | World tracking and recenter after tracking loss |
| [MeshBuilder](https://docs.lensstudio.com/api/lens-scripting/MeshBuilder), [RenderMeshVisual](https://docs.lensstudio.com/api/lens-scripting/RenderMeshVisual) and [procedural mesh](https://docs.lensstudio.com/develop/foundation/lens-studio-workflow/scene-set-up/procedural-mesh) | Position, normal and texture0 interleaving, UInt16 triangles, validity check before upload | Performance, occlusion, z-fighting and texture orientation |
| [ScriptComponent](https://docs.lensstudio.com/api/lens-scripting/ScriptComponent) and [SceneObject](https://docs.lensstudio.com/api/lens-scripting/SceneObject) | Direct indexed methods including press, calibrate and readStudy. Use the boolean isEnabledInHierarchy for dwell. Compatibility aliases are conditional. | Script lifecycle, Inspector fields and SIK delivery |
| [Codex setup](https://docs.lensstudio.com/build-with-ai/clad/set-up/codex) | Generated project, active MCP and CLAD remain required | Actual plugin build, LEAF and recording |

## Reproduce and verify

Run python native/build_rig.py to regenerate GalleryRig.gltf. The optional Khronos validator path is documented in the root README. tests/rig.js checks names and angular separation. tests/component.js and tests/anchor.js use runtime doubles. Browser Open study accepts narrow-divider.json.

**Pending acceptance fixture.** At x=20, eye=95, D=180, baseline=117, the divider should reduce visible area to 76.7% even though all 15 grid checks pass. readRail() should show the canoe obstructed at x ≈ 14.55…25.53 cm. clearRail() should yield a 132 cm bottom. Reset must restore the imported 117 cm case. Compare rendered results at centre and +20 cm. Record actual observed values, application version, commit, MCP and LEAF output, framing, frame time and unedited Preview evidence. Stop before submission if any required run is missing.

## Manual installation-book handoff

Choose a specific saved revision and use **Lens study**. Open that JSON in a text editor and paste the entire single-line document into **Study JSON** on the component before restarting Preview. Snap documents [string input fields in the Inspector](https://docs.lensstudio.com/develop/foundation/scripting/custom-script-ui). Version 1 is this project's own numeric interchange format. The declaration and parsing logic require confirmation inside Lens Studio. Keep this file separate from the larger revision archive and from server access keys.

The file contains a version number and one scene. No viewer list, keys, results, network address, tolerance or history is transmitted. All distances are integer centimetres. The component validates and recomputes from these dimensions. An invalid startup input should show the reference gallery with a warning. A rejected later calibration must preserve the previous scene. Check both paths in Preview. The Lens source has no fetch, storage bridge or remote authorization. It cannot retrieve server revisions directly.

For the worked example, compare the server's R1 JSON with native/narrow-divider.json as data. Expect a 117 cm base and 76.7% visible. R2 is 132 cm with nominal clearance. R3 is 137 cm for the example 5 mm allowance. The server alone computes this engineering allowance. The Lens displays the selected resulting measurement.
