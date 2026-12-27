// Attach to a WORLD root, independent of the camera hierarchy. The gallery,
// labels and controls are children. Only placement snapshots the camera pose.
// @input SceneObject camera
(function () {
  var root = script.getSceneObject().getTransform();
  function place() {
    var t = script.camera.getTransform();
    var f = t.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    var norm = Math.sqrt(f.x * f.x + f.z * f.z);
    if (norm < 0.15) return false;
    var p = t.getWorldPosition();
    root.setWorldPosition(
      new vec3(p.x + (130 * f.x) / norm, p.y, p.z + (130 * f.z) / norm),
    );
    root.setWorldRotation(
      quat.angleAxis(Math.atan2(-f.x, -f.z), new vec3(0, 1, 0)),
    );
    return true;
  }
  script.place = place;
  if (script.api) script.api.place = place;
  script.createEvent("OnStartEvent").bind(place);
})();
