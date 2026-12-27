// Optional syntax + control-flow rehearsal only. These doubles do not model
// Lens compilation, plugin compatibility, tracking or real Interaction Kit.
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const ts = require(process.env.TYPESCRIPT_PATH);

module.exports = async function rehearse({ buttons, status, frame, restart }) {
  let dropped = false;
  class Scenario {
    static getTypeName() {
      return this.name;
    }
  }
  class DefaultLeafInteractor {
    async trigger(plate) {
      if (!dropped || plate !== buttons.Path) plate();
    }
  }
  const modules = {
    "Leaf.lspkg/Scenarios/scenario/Scenario": { Scenario },
    "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor": {
      DefaultLeafInteractor,
    },
    "Leaf.lspkg/Interactors/InteractableUtils": {
      findInteractableByName: (name) => buttons[name],
    },
    "Leaf.lspkg/Utils/common/Utils": {
      findSceneObjectByName(name) {
        assert.equal(name, "Readout");
        return {
          getComponent(type) {
            assert.equal(type, "Text");
            return status;
          },
        };
      },
      nextFrame: async () => frame(),
    },
    "Leaf.lspkg/Utils/common/Expect": {
      expect: (value) => ({ toBeTruthy: () => assert(value) }),
    },
    "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator": {
      scenariosIndex: () => {},
    },
  };
  function load(name) {
    const src = fs.readFileSync("native/leaf/" + name + ".ts", "utf8");
    const result = ts.transpileModule(src, {
      reportDiagnostics: true,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        experimentalDecorators: true,
      },
    });
    assert.deepEqual(result.diagnostics, []);
    const exports = {};
    vm.runInNewContext(result.outputText, {
      exports,
      require: (id) => {
        assert(Object.hasOwn(modules, id), id);
        return modules[id];
      },
      component: (c) => c,
      BaseScriptComponent: class {},
    });
    return exports;
  }
  modules["./DividerScenario"] = load("DividerScenario");
  const [entry] = load("PerspectivesIndex").PerspectivesIndex.scenariosIndex;
  assert.equal(entry.id, "perspectives_divider");
  const Case = modules["./DividerScenario"][entry.typename];
  restart();
  await new Case().run();
  dropped = true;
  restart();
  await assert.rejects(new Case().run(), /Expected 132 cm base/);
  console.log(
    "Scenario syntax and readout rehearsal passed, including dropped Path event. Test doubles only.",
  );
};
