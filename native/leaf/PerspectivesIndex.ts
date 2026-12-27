// Register this component once. LEAF instantiates the scenario itself.
import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { DividerScenario } from "./DividerScenario";

@component
export class PerspectivesIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    { id: "perspectives_divider", typename: DividerScenario.getTypeName() },
  ];
}
