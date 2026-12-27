# SPECS continuation • pending native build

**No native pass is claimed.** Lens Studio and its MCP server were unavailable on the Linux host. The Windows environment had insufficient working space. The official [plan-lens prerequisite check](https://github.com/challengepost/learn-specs/tree/5d8bc0800346d38e468c29b15afcb7ca92280005) stopped before interview because there was no .esproj. The notes here cannot replace the generated brief. No project manifest, Preview capture or LEAF log has been fabricated.

[Exact menu paths, plugin commands and submission gates](round-3.md)

## Official build order

1. Use a supported machine with sufficient working storage and [Lens Studio 5.26](https://ar.snap.com/download/v5-26-0). Create a fresh SPECS Base Template and save it **outside** this working tree. Keep it open. Follow the [official Codex CLAD setup](https://docs.lensstudio.com/build-with-ai/clad/set-up/codex) and [event instructions](https://learn-specs.devpost.com/resources). Start Codex from the saved project directory and confirm lens-studio in /mcp and ls-clad in /plugins.
2. Install the organizer's pack in that project with `npx skills add challengepost/learn-specs --all -y`. Run plan-lens there. Complete the interview, review the generated devpost/design-brief.md and approve only when it represents the intended experience.
3. In a fresh session there, ask CLAD through MCP to build the native scene from that brief and write/run LEAF checks. Disclose these AI-assisted reference sources and dates. Have CLAD integrate and verify them in the actual project. Keep this repository's browser study and working notes. When integrating the generated project, review changes in a separate branch, preserve its root devpost/ folder and actual .esproj, and exclude local credentials and machine configuration.

## Scene recipe for CLAD

Use the [glTF import kit and source audit](../native/README.md) first. The following notes also describe the manual fallback if a node is missing. The numbers below are proposed starting values for a tabletop model. Validate comfort and target separation in Preview. One Lens unit represents one centimetre before the uniform tabletop reduction.

- Create **GalleryOrigin** at scene root with unit scale. Attach GalleryAnchor.js and assign the tracked world camera. On start it snapshots yaw and places the origin 130 cm ahead at camera height. Do not parent it to the camera. Its place() recentres on demand and rejects near-vertical directions. No geospatial anchor or cross-session persistence is implied.
- Add child **Model** at local (0, −27, 0), yaw −53°, uniform scale 0.19. Attach PersPecTives.js here. Its local floor is y=0 and z spans −D/2 at wall to +D/2 at eye. The print faces local +z. Scale down for the longest studies. If the art appears edge-on, adjust model yaw and walk around it.
- Assign cube to the RenderMesh of UnitCube.obj at **one unit per side**, correcting the import scale if needed. Set unlit to a flat, white, untextured material exposing mainPass.baseColor. Use double-sided rendering so crossed ribbons remain visible. Assign artwork to a second unlit material with Crossing.png as the texture. Confirm UV orientation. Normals in the procedural ribbon layout are placeholders for unlit drawing.
- Add a world-space Text called **Readout** as a sibling of Model, above it, around (0, 13, 0). Assign status to this component. Allow four lines. Use bright text on the additive display. Assign camera to the same tracked camera SceneObject.
- As siblings, place six labeled control targets in two rows, centred near local x = −21, 0, +21 cm and y = −28 and −46 cm, z = +5 cm. Wire eyeButton, liftButton, resetButton, moveButton, pathButton and slideButton in that order. Labels are Eye, Raise, Reset, Move, Path and Slide. Adjust y and z until legible and inside view. The renderer uses a 0.065 radian head-direction cone, a progress readout, 1.2 s dwell and one trigger until exit. It does not require eye tracking.
- For mouse-driven Preview and LEAF use SIK interactables on the same targets. Place PressTarget.js alongside each Collider and Interactable. Wire the plate’s own Interactable and the shared Model controller, with a single trigger route. See [assembly and LEAF steps](../native/README.md). Verify the mixed SIK and dwell latch in both event orders. Native SIK bindings are pending CLAD. Use a separate deliberate place action to re-anchor the whole group.
- Leave studyJson blank for the reference gallery, or paste a browser export as a single JSON string. calibrate(json) resets the current session to that scene. readStudy() returns serialized dimensions and recomputed results. Confirm the input size limit before importing through Inspector. Use valid app exports. No filesystem access is required by the component.

[Snap MeshBuilder](https://docs.lensstudio.com/api/lens-scripting/MeshBuilder) describes the geometry upload. Each edit rebuilds the meshes while reusing scene nodes. Profile allocation, depth fighting, texture blending and narrow-field placement in the actual runtime. The desktop tests cannot establish any of these properties.

## Acceptance record to collect

Record Lens Studio version, selected SPECS target, source commit, test scene and raw LEAF outcomes. Save real Preview captures of the following actions.

1. Launch, verify 53.6%, 0/15 clear and the canoe hidden. Walk sideways. The origin stays fixed until Place.
2. Look away before 1.2 s to cancel. Dwell on Eye once to reach 160 cm and 85.7%. Keep holding to check it does not repeat. Exit and re-enter for 95 cm and 19.4%.
3. Reset and Raise. Verify 108 cm, 100% for the active eye and remaining blocked samples. Path should reach 129 cm and 15/15.
4. Reset and Slide. Verify a +113 cm move, base 80 cm and 15/15. Move across and reset.
5. Load a two-plinth export, compare numeric results to browser fixtures, inspect the mask from both sides, and test lost tracking, SceneObject transforms and target acquisition. Verify a 125 cm plinth at an 80 cm eye reports the 180 cm mount limit.
6. Repeat with narrow-divider.json. Run perspectives_divider in the LEAF panel and by hand. Record actual results before and after cold reopen.
7. Verify the complete native video separately against the [submission requirements](https://learn-specs.devpost.com/rules).
