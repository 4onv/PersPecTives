// Proposed LEAF 4 test. Requires the narrow-divider fixture at Preview reset.
// Check rendered status text through Interaction Kit, never call Model actions.
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { findInteractableByName } from "Leaf.lspkg/Interactors/InteractableUtils";
import {
  findSceneObjectByName,
  nextFrame,
} from "Leaf.lspkg/Utils/common/Utils";
import { expect } from "Leaf.lspkg/Utils/common/Expect";

@component
export class DividerScenario extends Scenario {
  async run(): Promise<void> {
    const user = new DefaultLeafInteractor();
    const status = findSceneObjectByName("Readout").getComponent("Text");
    const pinch = async (name: string) => {
      const plate = findInteractableByName(name);
      expect(plate).toBeTruthy();
      await user.trigger(plate);
      await nextFrame();
    };
    const check = (...values: string[]) => {
      for (const value of values) {
        if (!status.text.includes(value))
          throw Error(
            "Expected " + value + " in readout. Observed " + status.text,
          );
      }
    };
    const initial = () =>
      check(
        "95 cm eye",
        "/   20 cm across",
        "117 cm base",
        "76.7% visible",
        "15/15 clear",
        "Canoe hidden",
        "Path +15 cm",
      );
    initial();
    await pinch("Move");
    check("/   0 cm across", "100% visible", "Canoe visible", "Path +15 cm");
    // The centre eye needs no lift. The path still does.
    await pinch("Raise");
    check("117 cm base", "Path +15 cm");
    await pinch("Move");
    initial();
    await pinch("Path");
    check(
      "132 cm base",
      "100% visible",
      "Canoe visible",
      "Path nominally clear",
    );
    await pinch("Reset");
    initial();
    await pinch("Eye");
    check("115 cm eye", "100% visible", "Path +15 cm");
    await pinch("Reset");
    initial();
  }
}
