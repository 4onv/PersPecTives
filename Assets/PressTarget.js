// Attach once per plate, alongside its Collider and Interaction Kit Interactable.
// The controller resolves this SceneObject against its six Inspector inputs.
//@input Component.ScriptComponent interactable
//@input Component.ScriptComponent controller
(function () {
  script.createEvent("OnStartEvent").bind(function () {
    var controller = script.controller;
    var interaction = script.interactable;
    var target = script.getSceneObject();
    if (
      !controller ||
      typeof controller.pressTarget !== "function" ||
      !interaction ||
      !interaction.onTriggerEnd ||
      !interaction.getSceneObject().isSame(target)
    ) {
      throw Error(
        "PressTarget requires Model and the plate's own Interactable",
      );
    }
    interaction.onTriggerEnd.add(function () {
      if (
        script.enabled &&
        controller.enabled &&
        interaction.enabled &&
        controller.getSceneObject().isEnabledInHierarchy
      )
        controller.pressTarget(target);
    });
  });
})();
