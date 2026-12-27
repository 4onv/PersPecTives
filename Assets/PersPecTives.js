// Lens Studio JavaScript component and shared offline geometry model.
// @input Asset.RenderMesh cube
// @input Asset.Material unlit
// @input Component.Text status
// @input SceneObject camera
// @input SceneObject eyeButton
// @input SceneObject liftButton
// @input SceneObject resetButton

// Coordinates in cm. Floor at y=0, viewer at z=0, artwork at z=-200.
// The plinth spans the entire cone horizontally. Linear rays attain their
// minimum height over the plinth at one of its two depth boundaries.
function sightline(eye, base, top) {
  if (
    ![eye, base, top].every(function (n) {
      return typeof n === "number" && isFinite(n);
    }) ||
    eye < 80 ||
    eye > 190 ||
    base < 70 ||
    base > 180 ||
    top < 60 ||
    top > 125
  )
    throw new RangeError("Dimensions outside the model");
  var edge = Math.max(
    (200 * top - 110 * eye) / 90,
    (200 * top - 60 * eye) / 140,
  );
  var loss = Math.min(60, Math.max(0, edge - base));
  var rows = [];
  for (var i = 0; i < 12; i++) {
    var y = base + 2.5 + i * 5;
    rows.push({ y: y, blocked: y <= edge });
  }
  return {
    rows: rows,
    loss: loss,
    visible: Math.round(((60 - loss) * 1000) / 60) / 10,
    lift: Math.max(0, Math.floor(edge - base) + 1),
  };
}
if (typeof module !== "undefined") module.exports = sightline;
if (
  typeof script !== "undefined" &&
  typeof global !== "undefined" &&
  global.scene
) {
  (function () {
    var root = script.getSceneObject(),
      eye = 115,
      base = 80,
      top = 110;
    var colors = [
      [0.15, 0.62, 1, 1],
      [1, 0.31, 0.14, 1],
      [0.28, 0.32, 0.43, 1],
      [0.8, 0.96, 1, 1],
    ];
    var mats = colors.map(function (c) {
      var m = script.unlit.clone();
      m.mainPass.baseColor = new vec4(c[0], c[1], c[2], c[3]);
      return m;
    });
    var pool = [];
    function box(x, y, z, w, h, d, c) {
      var obj = global.scene.createSceneObject("Sightline " + pool.length);
      obj.setParent(root);
      var t = obj.getTransform(),
        v = obj.createComponent("Component.RenderMeshVisual");
      v.mesh = script.cube;
      v.mainMaterial = mats[c];
      t.setLocalPosition(new vec3(x, y, z));
      t.setLocalScale(new vec3(w, h, d));
      pool.push(obj);
      return t;
    }
    function draw() {
      while (pool.length) pool.pop().destroy();
      var m = sightline(eye, base, top);
      box(0, top / 2, -115, 100, top, 50, 2);
      box(0, eye, 0, 4, 4, 4, 3);
      box(0, eye / 2, 0, 0.8, eye, 0.8, 0);
      box(0, base + 30, -202, 85, 65, 3, 3);
      m.rows.forEach(function (r, i) {
        var c = r.blocked ? 1 : 0;
        box(0, r.y, -200, 80, 4.8, 0.5, c);
        if (r.blocked) box(-35, r.y, -199, 5, 1, 1, 3);
        if (i % 2 === 0 || i === 11) {
          var dy = r.y - eye;
          var ray = box(
            0,
            eye + dy / 2,
            -100,
            0.45,
            0.45,
            Math.sqrt(40000 + dy * dy),
            c,
          );
          ray.setLocalRotation(
            quat.angleAxis(Math.atan2(dy, 200), new vec3(1, 0, 0)),
          );
        }
      });
      script.status.text =
        eye + " cm eye   /   " + base + " cm base\n" + m.visible + "% visible";
    }
    var presets = [115, 160, 95],
      idx = 0;
    function cycle() {
      idx = (idx + 1) % 3;
      eye = presets[idx];
      draw();
    }
    function lift() {
      base = Math.min(180, base + sightline(eye, base, top).lift);
      draw();
    }
    function reset() {
      idx = 0;
      eye = 115;
      base = 80;
      draw();
    }
    script.api.cycle = cycle;
    script.api.lift = lift;
    script.api.reset = reset;
    draw();
    // Hands-free dwell once per entry. Look away to re-arm.
    var buttons = [script.eyeButton, script.liftButton, script.resetButton];
    var current = -1,
      elapsed = 0;
    script.createEvent("UpdateEvent").bind(function () {
      var t = script.camera.getTransform(),
        p = t.getWorldPosition();
      var forward = t.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
      var hit = -1,
        best = Math.cos(0.065);
      buttons.forEach(function (b, i) {
        var dir = b.getTransform().getWorldPosition().sub(p).normalize();
        var score = forward.dot(dir);
        if (score > best) {
          hit = i;
          best = score;
        }
      });
      if (current !== hit) {
        current = hit;
        elapsed = 0;
      }
      if (hit < 0 || elapsed < 0) return;
      elapsed += getDeltaTime();
      if (elapsed >= 1.2) {
        elapsed = -1;
        [cycle, lift, reset][hit]();
      }
    });
  })();
}
