# Round 3 · readiness record

**Working notes only. Native work is pending.** Keep this file separate from the learner's design brief. The [official pack](https://github.com/challengepost/learn-specs/tree/5d8bc0800346d38e468c29b15afcb7ca92280005) stops if the current directory lacks a saved Lens project. No learner interview, approval, CLAD build, MCP session, LEAF run or native capture is recorded here.

The [rules](https://learn-specs.devpost.com/rules) give the submission window as December 22, 2026 at 10 am through **January 25, 2027 at 5 pm Waterloo time**. Keep the project freely testable through February 2 at 5 pm. Confirm these dates on Devpost before entry. [Round 3](https://learn-specs.devpost.com/) requires no glasses. Do the following on a supported machine with room for Lens Studio and its caches.

## Shortest path to real evidence

1. Follow the [event Quick Start](https://learn-specs.devpost.com/resources) on Windows 11 or macOS 12+. Target [Lens Studio 5.26](https://ar.snap.com/download/v5-26-0). The event recommends 5.25 or later. Devpost lists 5.23.2 only for a blocked sign-in. The [current Codex setup](https://docs.lensstudio.com/build-with-ai/clad/set-up/codex) specifies 5.25+, so compatibility with that fallback is unverified.
2. In Lens Studio select **I'm Building For → SPECS → Base Template → File → Save As** in a new folder. Keep the project open. Under **AI Assistant → AI Model Context Protocol (MCP) → Configure Server** confirm **Server running** or select **Start Server**. Use **File → Show Project in Terminal**. Keep the generated project and this reference kit separate until the brief is approved.
3. In that terminal verify Codex is installed. For a missing plugin, follow Snap's installation instructions below. Skip both plugin commands if already configured. Install the event pack in this saved project folder.

```sh
codex --version
codex plugin marketplace add https://github.com/lens-studio-devs/ls-extensions.git
codex plugin add ls-clad@ls-extensions
npx skills add challengepost/learn-specs --all -y
codex
```

4. In Codex verify the saved .esproj is in the working directory, /plugins shows ls-clad and /mcp shows lens-studio connected to this project. [Snap's connection guide](https://docs.lensstudio.com/build-with-ai/clad/set-up/mcp-server) identifies .codex/config.toml as the Codex connection file. The pack also mentions .mcp.json, used by Claude Code. These generated files contain local tokens. Do not print or commit them. Preserve the generated ignores for all editors.
5. Say `plan-lens`. Allow 20–30 minutes for the real interview. The learner decides the spatial moment, need for glasses, stand-ins, physical layout, inputs, feedback, success criteria, exclusions and risks. Review the generated **devpost/design-brief.md** before approving it. Do not prefill the interview with these notes or substitute a renamed file.
6. Start a fresh Codex session in the same folder with Lens Studio open. Name **SPECS Experience Builder** and ask CLAD to read the approved brief, build it through Lens Studio MCP, implement the basic flow first, then write and run LEAF scenarios for every done criterion and report gaps. Allow 30 minutes or more for the build alone. Share the [import notes](../native/README.md) as references. Let the approved brief govern which source and fixtures to use. Retain SIK and UI Kit activation, visible targeting feedback and mouse pinch equivalents for every action. Head dwell is an optional parallel path.
7. Run the [acceptance sequence](native-workflow.md#acceptance-record-to-collect) and the divider check below. In Interactive Preview use WASD, Q/E and right-drag to inspect from other angles. Click for pinch. Repeat from a cold reopen. Inspect the Logger and record errors, frame timing, untested criteria and changes made after review. LEAF evidence supports the build and does not replace a human walkthrough.
8. Integrate on a separate Git branch. Preserve the browser work, the actual saved project, scene, assets, metadata and dependencies. Resolve any duplicate asset names intentionally. Retain the entire generated **devpost/** at the repository root. Confirm a clean clone can open and run without local caches or tokens. Keep only safe evidence. Review ownership, new-work dates and attribution, including the supplied wordmark, AI assistance and any pre-existing work.

## Divider bench check

Load native/narrow-divider.json through studyJson. At x=20 the canoe should be hidden, the score 76.7% and all 15 grid checks clear. The divider spans x=13…23 and z=100…165 cm. At its near face a ray from the bottom of a print mounted at 131 cm reaches exactly 98 cm, touching the top. At 132 cm it passes by only 0.083 cm. This is a mathematical minimum with no installation safety margin.

Use **Move** to compare centre with the imported +20 cm offset. At centre, **Raise** should leave the bottom at 117 cm. **Move** back, then use **Path** for the nominal 132 cm mount and **Reset** to restore 117 cm. The [proposed LEAF scenario](../native/README.md#preview-test) exercises this distinction. For the actual interval inspect readRail() before the lift. At a 95 cm eye and fixed 180 cm wall distance the canoe is blocked from 160/11 to 817/32 cm inclusive. Compare again from +20 after the 15 cm lift. Confirm the printed canoe, mask, tabletop orientation, button targeting and text visually. The tabletop models measured dimensions. It cannot scan the room or guarantee physical accessibility.

## Evidence to collect · all pending

| Evidence | Record in the native session |
|---|---|
| Setup | Lens Studio version, SPECS target, project revision, date, MCP and CLAD status with secrets removed |
| Plan | Learner-approved generated brief and any other pack output |
| Runtime | For each criterion, fixture, action, expected and observed result, LEAF outcome, manual Preview timestamp and open issue |
| Entry | Accessible repository URL, English description, public YouTube link and original Preview recording |

The [submission page guidance](https://learn-specs.devpost.com/) asks who it serves, what it does and what the learner learned. A possible opening for revision after real testing follows.

> Exhibition installers can miss an obstruction even when every measured position looks clear. PersPecTives models the artwork, visitor and plinth together. In one study, all 15 positions passed while a canoe disappeared between two of them.

Finish in the learner's words with the actual native interaction, one observed design change and its measured effect. Disclose that Codex developed the browser study, procedural art, geometry and reference scripts, and specify what CLAD actually built. Distinguish prior material from work created in the submission period.

**Video gate.** Use a public YouTube video under two minutes with real Lens Studio Preview screen recording, English or an English translation, and rights to everything shown. Start with the installer and missing canoe. Walk around the anchored model, demonstrate a reliable input, show the before and after, then give one limitation. The simulator MP4 is rehearsal material. Do not use it as proof of native operation. After the requirements gate, design, innovation and presentation have equal weight. The story should make sense even if judges never open the repo.
