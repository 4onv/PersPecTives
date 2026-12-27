# SPECS import kit · source audit

**Evidence boundary.** This kit is a glTF placement prefab source, JavaScript components and original assets. It requires Lens Studio to generate the actual scene, project identifiers, materials and SIK bindings. Structural validation cannot establish whether Lens Studio retains every node, applies scale correctly or runs these scripts. No Preview or device results have been recorded.

## Import order

1. Complete the [official project and CLAD workflow](../devpost/native-workflow.md) in a fresh SPECS Base Template. Use a saved project with Lens Studio open before starting Codex. Confirm the MCP server and plugin separately. Work from the approved learner brief.
2. Import GalleryRig.gltf into Scene Hierarchy. Enable metre-to-centimetre conversion once. Its data buffer is embedded. Keep named child nodes separate. Some importers discard empty nodes. If necessary restore Model and Readout using the transform table below. Verify GalleryOrigin's effective scale is unity in Lens units before attaching cm-based runtime geometry.
3. Import Assets/UnitCube.obj, Assets/Crossing.png, Assets/GalleryAnchor.js and Assets/PersPecTives.js. Create double-sided unlit materials with a flat white base, one plain and one textured with Crossing.png. Check the cube mesh bounds itself span one Lens unit before applying runtime scales. Material, depth, winding and UV orientation require visual checks.
4. Add the GalleryAnchor component on GalleryOrigin. Assign the tracked camera. Keep the root outside the camera hierarchy. Add the PersPecTives component on Model. Set the cube, artwork, unlit and camera inputs. Add a bright Text on Readout with space for four lines and assign it to status. Leave studyJson blank for the default study or paste narrow-divider.json.
5. Assign the six scene objects below to the corresponding component fields. Bind SIK targeting to their visible plates through CLAD. Call the component's press(index) from the trigger event. The gate latches until head direction changes or leaves the target. If a controller fires while the head points away, verify that the next frame rearms. Test both event orders. No custom gesture or on-device camera recognition is needed. The component delays dwell for 1.2 s and rejects hidden target hierarchies.
6. Expose clearRail() through a separate SIK target if the approved brief includes the continuous solution. readRail() returns JSON for verification. place() on GalleryAnchor explicitly recentres. The six standard targets remain usable without these extensions.

| Child | Centre in local cm | Binding |
|---|---|---|
| Model | 0, −27, 0 | yaw −53°, uniform 0.19 |
| Readout | 0, 13, 0 | Text → status |
| Eye | −21, −28, 5 | eyeButton · press(0) |
| Raise | 0, −28, 5 | liftButton · press(1) |
| Reset | 21, −28, 5 | resetButton · press(2) |
| Move | −21, −46, 5 | moveButton · press(3) |
| All | 0, −46, 5 | allButton · press(4) |
| Slide | 21, −46, 5 | slideButton · press(5) |

The control faces and lettering are original triangle meshes. Each plate is 17.4 × 8.6 cm. At the proposed starting pose the six centre directions are more than 0.13 radians apart. The 0.065 radian dwell cones can overlap after walking, where nearest direction wins. Check comfort and move targets if needed. The glTF does not contain a second, static copy of the exhibit. The component creates it from measurements.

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
