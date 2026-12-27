// Lens Studio JavaScript component and shared offline geometry model.
//@input Asset.RenderMesh cube
//@input Asset.Material artwork
//@input string studyJson = "" {"label":"Study JSON", "hint":"Paste one exported version 1 scene. Leave blank for the reference gallery."}
//@input SceneObject moveButton
//@input SceneObject pathButton
//@input SceneObject slideButton
//@input Asset.Material unlit
//@input Component.Text status
//@input SceneObject camera
//@input SceneObject eyeButton
//@input SceneObject liftButton
//@input SceneObject resetButton

// Coordinates in centimetres. Wall at z=0. Positive z points towards the visitor.
// Closed, floor-standing boxes project down past the print's bottom edge.
function gallery() {
  return {
    eye: 115,
    x: 0,
    distance: 200,
    base: 80,
    boxes: [{ x: 0, width: 100, near: 60, depth: 50, top: 110 }],
  };
}
function checkScene(s) {
  function inRange(v, a, b) {
    return typeof v === "number" && isFinite(v) && v >= a && v <= b;
  }
  if (
    !s ||
    !inRange(s.eye, 80, 190) ||
    !inRange(s.x, -120, 120) ||
    !inRange(s.distance, 180, 350) ||
    !inRange(s.base, 70, 180) ||
    !Array.isArray(s.boxes) ||
    !s.boxes.length ||
    s.boxes.length > 2 ||
    !s.boxes.every(function (b) {
      return (
        b &&
        inRange(b.x, -130, 130) &&
        inRange(b.top, 60, 125) &&
        inRange(b.width, 10, 150) &&
        inRange(b.near, 10, 100) &&
        inRange(b.depth, 10, 65)
      );
    })
  )
    throw new RangeError("Scene outside calibration range");
  return s;
}
function viewAt(s, x, eye) {
  return { x: x, eye: eye, distance: s.distance, base: s.base, boxes: s.boxes };
}
// Project all four top edges. On each interval between crossings the upper
// envelope is affine, so trapezoidal integration there is exact in real arithmetic.
function measureScene(s) {
  checkScene(s);
  var edges = [],
    cuts = [-40, 40],
    peak = -Infinity;
  function cut(x) {
    if (x > -40 && x < 40) cuts.push(x);
  }
  function at(l, x) {
    return l.m * x + l.c;
  }
  function add(a, b) {
    if (a[0] > b[0]) {
      var tmp = a;
      a = b;
      b = tmp;
    }
    var lo = Math.max(-40, a[0]),
      hi = Math.min(40, b[0]);
    if (lo > hi && lo - hi < 1e-9) {
      lo = hi = Math.min(40, Math.max(-40, lo));
    }
    if (lo > hi) return;
    if (b[0] === a[0]) {
      peak = Math.max(peak, a[1], b[1]);
      return;
    }
    var slope = (b[1] - a[1]) / (b[0] - a[0]),
      l = { lo: lo, hi: hi, m: slope, c: a[1] - slope * a[0] };
    peak = Math.max(peak, at(l, lo), at(l, hi));
    cut(lo);
    cut(hi);
    if (slope) {
      cut((s.base - l.c) / slope);
      cut((s.base + 60 - l.c) / slope);
    }
    edges.forEach(function (q) {
      if (l.m !== q.m) {
        var x = (q.c - l.c) / (l.m - q.m);
        if (x > Math.max(lo, q.lo) && x < Math.min(hi, q.hi)) cut(x);
      }
    });
    edges.push(l);
  }
  s.boxes.forEach(function (b) {
    function corner(x, z) {
      var f = s.distance / (s.distance - z);
      return [s.x + (x - s.x) * f, s.eye + (b.top - s.eye) * f];
    }
    var left = b.x - b.width / 2,
      right = b.x + b.width / 2,
      rear = b.near,
      front = rear + b.depth;
    var a = corner(left, rear),
      c = corner(right, rear),
      d = corner(right, front),
      e = corner(left, front);
    add(a, c);
    add(c, d);
    add(d, e);
    add(e, a);
  });
  function winner(x) {
    var best = null;
    edges.forEach(function (l) {
      if (x >= l.lo && x <= l.hi && (!best || at(l, x) > at(best, x))) best = l;
    });
    return best;
  }
  function height(l, x) {
    return l ? Math.max(0, Math.min(60, at(l, x) - s.base)) : 0;
  }
  cuts.sort(function (a, b) {
    return a - b;
  });
  var area = 0,
    mask = [];
  for (var i = 1; i < cuts.length; i++) {
    var x0 = cuts[i - 1],
      x1 = cuts[i];
    if (x1 <= x0) continue;
    var line = winner((x0 + x1) / 2),
      h0 = height(line, x0),
      h1 = height(line, x1);
    area += ((h0 + h1) * (x1 - x0)) / 2;
    if (h0 + h1 > 0) mask.push([x0, h0, x1, h1]);
  }
  var ratio = Math.max(0, Math.min(100, 100 - area / 48));
  return {
    area: area,
    percent: ratio,
    visible: Math.round(ratio * 10) / 10,
    mask: mask,
    lift: Math.max(0, Math.floor(peak - s.base + 1e-9) + 1),
    blocked: function (x, y) {
      // Projected endpoints can drift a few ulps past a touching ray.
      // Clamp at contact only. Never expand the integrated surface.
      return edges.some(function (l) {
        return (
          x >= l.lo - 1e-9 &&
          x <= l.hi + 1e-9 &&
          at(l, Math.max(l.lo, Math.min(x, l.hi))) >= y - 1e-9
        );
      });
    },
  };
}
function audit(s) {
  var views = [],
    lift = 0,
    worst = 100;
  function sample(x, e) {
    var m = measureScene(viewAt(s, x, e));
    lift = Math.max(lift, m.lift);
    worst = Math.min(worst, m.percent);
    return {
      x: x,
      eye: e,
      visible: m.visible,
      lift: m.lift,
      hiddenCm2: m.area,
    };
  }
  [95, 115, 160].forEach(function (e) {
    [-80, -40, 0, 40, 80].forEach(function (x) {
      views.push(sample(x, e));
    });
  });
  var active = sample(s.x, s.eye);
  return {
    views: views,
    active: active,
    lift: lift,
    worst: Math.round(worst * 10) / 10,
  };
}
// For each viewpoint, take the cone to the print's bottom edge. Clip its
// depth interval at the box top. The x extrema of this trapezoid, expanded
// by half the width, forbid one closed interval of common horizontal shifts.
function slidePlan(s) {
  checkScene(s);
  var forbidden = [],
    lo = -260,
    hi = 260;
  s.boxes.forEach(function (b) {
    lo = Math.max(lo, -130 - b.x);
    hi = Math.min(hi, 130 - b.x);
    function block(x, e) {
      var a = b.near,
        c = a + b.depth,
        dy = e - s.base;
      if (dy === 0 && s.base > b.top) return;
      var limit = dy ? ((b.top - s.base) * s.distance) / dy : 0;
      if (dy > 0) c = Math.min(c, limit);
      if (dy < 0) a = Math.max(a, limit);
      if (c < a) return;
      function edge(u, z) {
        return u + (z * (x - u)) / s.distance;
      }
      forbidden.push([
        Math.min(edge(-40, a), edge(-40, c)) - b.width / 2 - b.x,
        Math.max(edge(40, a), edge(40, c)) + b.width / 2 - b.x,
      ]);
    }
    [95, 115, 160].forEach(function (e) {
      [-80, -40, 0, 40, 80].forEach(function (x) {
        block(x, e);
      });
    });
    block(s.x, s.eye);
  });
  for (var i = 0; i <= 260; i++)
    for (var j = 0; j < (i ? 2 : 1); j++) {
      var shift = j ? -i : i;
      if (
        shift >= lo &&
        shift <= hi &&
        !forbidden.some(function (a) {
          return shift >= a[0] - 1e-9 && shift <= a[1] + 1e-9;
        })
      )
        return shift;
    }
  return null;
}
// Inverse projection. Find all eye offsets whose line to the canoe (or
// a point on the lower print edge) enters one of the solids.
function sightBands(s, whole) {
  checkScene(s);
  var target = whole ? s.base : s.base + 13;
  var left = whole ? -40 : -4,
    right = whole ? 40 : -4,
    parts = [];
  s.boxes.forEach(function (b) {
    var lo = b.near,
      hi = lo + b.depth,
      d = s.eye - target;
    if (!d && target > b.top) return;
    if (d > 0) hi = Math.min(hi, ((b.top - target) * s.distance) / d);
    if (d < 0) lo = Math.max(lo, ((b.top - target) * s.distance) / d);
    if (lo > hi + 1e-9) return;
    function back(z, x, u) {
      return u + ((x - u) * s.distance) / z;
    }
    var a = Math.max(
      -120,
      Math.min(
        back(lo, b.x - b.width / 2, right),
        back(hi, b.x - b.width / 2, right),
      ),
    );
    var c = Math.min(
      120,
      Math.max(
        back(lo, b.x + b.width / 2, left),
        back(hi, b.x + b.width / 2, left),
      ),
    );
    if (a <= c + 1e-9) parts.push([a, Math.max(a, c)]);
  });
  parts.sort(function (a, b) {
    return a[0] - b[0];
  });
  var merged = [];
  parts.forEach(function (pair) {
    var last = merged[merged.length - 1];
    if (last && last[1] >= pair[0]) last[1] = Math.max(last[1], pair[1]);
    else merged.push(pair);
  });
  var clear = 240;
  merged.forEach(function (pair) {
    clear -= pair[1] - pair[0];
  });
  return { blocked: merged, clearCm: Math.max(0, clear) };
}
sightline.bands = sightBands;

// At fixed z the ray height is monotone in both eye height and print base.
// Binary search therefore covers every eye >= min(95,active) over the rail.
function corridorLift(s) {
  checkScene(s);
  if (s.base % 1 !== 0) throw new RangeError("Use an integer base");
  var study = viewAt(s, s.x, Math.min(s.eye, 95)),
    lo = s.base,
    hi = 180;
  function clear(h) {
    study.base = h;
    return !sightBands(study, true).blocked.length;
  }
  if (!clear(hi)) return null;
  while (lo < hi) {
    var mid = Math.floor((lo + hi) / 2);
    if (clear(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo - s.base;
}
sightline.corridor = corridorLift;

// Legacy centered fast path retained for regression and external callers.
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
sightline.viewAt = viewAt;
sightline.gallery = gallery;
sightline.measure = measureScene;
sightline.audit = audit;
sightline.slide = slidePlan;
if (typeof module !== "undefined") module.exports = sightline;
if (
  typeof script !== "undefined" &&
  typeof global !== "undefined" &&
  global.scene
) {
  (function () {
    var root = script.getSceneObject(),
      s = gallery(),
      initial = gallery();
    var mats = [
      [0.2, 0.88, 1, 1],
      [1, 0.35, 0.14, 1],
      [0.44, 0.49, 0.56, 1],
      [0.95, 0.89, 0.75, 1],
    ].map(function (c) {
      var m = script.unlit.clone();
      m.mainPass.baseColor = new vec4(c[0], c[1], c[2], c[3]);
      return m;
    });
    var labels = [
      "Next eye",
      "Raise",
      "Reset",
      "Move sideways",
      "Clear path",
      "Slide",
    ];
    var buttons = [
      script.eyeButton,
      script.liftButton,
      script.resetButton,
      script.moveButton,
      script.pathButton,
      script.slideButton,
    ];
    var message = "",
      nodes = [],
      mark = 0,
      summary = "",
      current = -1,
      elapsed = 0;
    function duplicate(data) {
      return JSON.parse(JSON.stringify(data));
    }
    function allocate() {
      if (mark === nodes.length) {
        var obj = global.scene.createSceneObject("Study " + mark);
        obj.setParent(root);
        nodes.push({
          obj: obj,
          t: obj.getTransform(),
          v: obj.createComponent("Component.RenderMeshVisual"),
        });
      }
      var node = nodes[mark++];
      node.obj.enabled = true;
      return node;
    }
    function box(x, y, z, w, h, d, c) {
      var n = allocate();
      n.v.mesh = script.cube;
      n.v.mainMaterial = mats[c];
      n.t.setLocalPosition(new vec3(x, y, z - s.distance / 2));
      n.t.setLocalScale(new vec3(w, h, d));
      return n;
    }
    // One mesh per layer. Clip stripes to the exact trapezoid heights.
    function layer() {
      return { vertices: [], indices: [] };
    }
    function quad(g, a, b, c, d) {
      var offset = g.vertices.length / 8;
      [a, b, c, d].forEach(function (p, i) {
        g.vertices.push(
          p[0],
          p[1],
          p[2] - s.distance / 2,
          0,
          0,
          1,
          i >= 2 ? 1 : 0,
          i === 0 || i === 3 ? 1 : 0,
        );
      });
      g.indices.push(
        offset,
        offset + 1,
        offset + 2,
        offset + 2,
        offset + 3,
        offset,
      );
    }
    function commit(g, mat) {
      if (!g.indices.length) return;
      var builder = new MeshBuilder([
        { name: "position", components: 3 },
        { name: "normal", components: 3 },
        { name: "texture0", components: 2 },
      ]);
      builder.topology = MeshTopology.Triangles;
      builder.indexType = MeshIndexType.UInt16;
      builder.appendVerticesInterleaved(g.vertices);
      builder.appendIndices(g.indices);
      if (!builder.isValid()) throw Error("Invalid gallery mesh");
      var n = allocate();
      n.v.mesh = builder.getMesh();
      n.v.mainMaterial = mat;
      n.t.setLocalPosition(new vec3(0, 0, 0));
      n.t.setLocalScale(new vec3(1, 1, 1));
      builder.updateMesh();
    }
    function draw() {
      var m = measureScene(s),
        q = audit(s);
      var print = layer(),
        stripes = layer(),
        solid = layer(),
        dashed = layer();
      mark = 0;
      s.boxes.forEach(function (b) {
        box(b.x, b.top / 2, b.near + b.depth / 2, b.width, b.top, b.depth, 2);
      });
      box(s.x, s.eye, s.distance, 4, 4, 4, 3);
      box(s.x, s.eye / 2, s.distance, 0.9, s.eye, 0.9, 0);
      box(0, s.base + 30, -2, 85, 65, 3, 3);
      quad(
        print,
        [-40, s.base + 60, 0],
        [-40, s.base, 0],
        [40, s.base, 0],
        [40, s.base + 60, 0],
      );
      commit(print, script.artwork || mats[0]);
      m.mask.forEach(function (t) {
        var span = t[2] - t[0];
        if (span < 0.00001) return;
        function height(x) {
          return s.base + t[1] + ((x - t[0]) * (t[3] - t[1])) / span;
        }
        for (var x = Math.floor(t[0] / 4) * 4; x < t[2]; x += 4) {
          var l = Math.max(x, t[0]),
            r = Math.min(x + 1.6, t[2]);
          if (l < r)
            quad(
              stripes,
              [l, height(l), 0.25],
              [l, s.base, 0.25],
              [r, s.base, 0.25],
              [r, height(r), 0.25],
            );
        }
      });
      commit(stripes, mats[1]);
      [-36, 0, 36].forEach(function (x) {
        [4, 21, 39, 56].forEach(function (h) {
          var y = s.base + h,
            block = m.blocked(x, y);
          function pos(t, dx, dy) {
            return [
              s.x + (x - s.x) * t + dx,
              s.eye + (y - s.eye) * t + dy,
              s.distance * (1 - t),
            ];
          }
          var g = block ? dashed : solid;
          for (var i = 0; i < (block ? 20 : 1); i++) {
            var t = block ? i / 20 : 0,
              u = block ? (i + 0.6) / 20 : 1;
            quad(
              g,
              pos(t, 0, 0.29),
              pos(t, 0, -0.29),
              pos(u, 0, -0.29),
              pos(u, 0, 0.29),
            );
            quad(
              g,
              pos(t, 0.29, 0),
              pos(t, -0.29, 0),
              pos(u, -0.29, 0),
              pos(u, 0.29, 0),
            );
          }
        });
      });
      commit(solid, mats[0]);
      commit(dashed, mats[1]);
      for (var k = mark; k < nodes.length; k++) nodes[k].obj.enabled = false;
      var clear = q.views.filter(function (v) {
        return !v.lift;
      }).length;
      var path = corridorLift(s);
      summary =
        s.eye +
        " cm eye   /   " +
        s.x +
        " cm across   /   " +
        s.base +
        " cm base\n" +
        m.visible +
        "% visible   ·   " +
        clear +
        "/15 clear" +
        "\nCanoe " +
        (m.blocked(-4, s.base + 13) ? "hidden" : "visible") +
        "   ·   Path " +
        (path === null
          ? "mount limit"
          : path
            ? "+" + path + " cm"
            : "nominally clear");
      script.status.text = summary + (message ? "\n" + message : "");
    }
    function cycle() {
      var heights = [115, 160, 95];
      s.eye = heights[(heights.indexOf(s.eye) + 1) % 3];
      message = "";
      draw();
    }
    function raise(by) {
      if (s.base + by > 180) message = "Mount limit. Try Slide.";
      else {
        message = by ? "Raised " + by + " cm" : "Already clear";
        s.base += by;
      }
      draw();
    }
    function lift() {
      raise(measureScene(s).lift);
    }
    function reset() {
      s = duplicate(initial);
      message = "";
      draw();
    }
    function move() {
      // An imported off-axis viewpoint is a paired comparison with centre.
      if (initial.x !== 0) s.x = s.x === 0 ? initial.x : 0;
      else s.x = s.x >= 80 ? -80 : Math.min(80, s.x + 40);
      message = "";
      draw();
    }
    function all() {
      raise(audit(s).lift);
    }
    function slide() {
      var dx = slidePlan(s);
      if (dx === null) message = "No shift in range";
      else {
        s.boxes.forEach(function (b) {
          b.x += dx;
        });
        message = dx ? "Shifted " + dx + " cm" : "Already clear";
      }
      draw();
    }
    var methods = [cycle, lift, reset, move, all, slide];
    ["cycle", "lift", "reset", "move", "all", "slide"].forEach(
      function (name, i) {
        script[name] = methods[i];
        if (script.api) script.api[name] = methods[i];
      },
    );
    script.calibrate = function (json) {
      if (typeof json !== "string" || json.length > 16384)
        throw new RangeError("Choose a compact scene");
      var parsed = JSON.parse(json);
      if (!parsed || (parsed.version !== undefined && parsed.version !== 1))
        throw new RangeError("Unsupported scene version");
      var next = checkScene(parsed.version === 1 ? parsed.scene : parsed);
      var values = [next.x, next.eye, next.base, next.distance];
      var solids = next.boxes.map(function (b) {
        values.push(b.x, b.width, b.near, b.depth, b.top);
        return {
          x: b.x,
          width: b.width,
          near: b.near,
          depth: b.depth,
          top: b.top,
        };
      });
      if (
        values.some(function (v) {
          return v % 1 !== 0;
        })
      )
        throw new RangeError("Use whole centimetres");
      initial = {
        x: next.x,
        eye: next.eye,
        base: next.base,
        distance: next.distance,
        boxes: solids,
      };
      reset();
    };
    script.readStudy = function () {
      return JSON.stringify({ version: 1, scene: s, results: audit(s) });
    };
    script.clearRail = function () {
      var by = corridorLift(s);
      if (by === null) {
        message = "Rail lift exceeds mount";
        draw();
      } else raise(by);
    };
    script.readRail = function () {
      return JSON.stringify({
        canoe: sightBands(s, false),
        print: sightBands(s, true),
        lift: corridorLift(s),
      });
    };
    if (script.api) {
      script.api.calibrate = script.calibrate;
      script.api.readStudy = script.readStudy;
    }
    if (script.studyJson) {
      try {
        script.calibrate(script.studyJson);
      } catch (error) {
        if (!(error instanceof RangeError || error instanceof SyntaxError))
          throw error;
        message = "Invalid study. Reference shown.";
        draw();
      }
    } else draw();
    // all() remains available for sample-only studies. Path tests the whole rail.
    var actions = [cycle, lift, reset, move, script.clearRail, slide];
    // Pinch and dwell share a latch per plate. A second pinch elsewhere must
    // never rearm the plate that is still under the head pointer.
    var held = [];
    function available(b) {
      return b && b.enabled !== false && b.isEnabledInHierarchy !== false;
    }
    script.pressTarget = function (target) {
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i] && buttons[i].isSame(target)) return script.press(i);
      }
      return false;
    };
    script.press = function (i) {
      if (
        typeof i !== "number" ||
        i % 1 !== 0 ||
        i < 0 ||
        i >= buttons.length ||
        !available(buttons[i]) ||
        held[i]
      )
        return false;
      actions[i]();
      held[i] = true;
      if (i === current) elapsed = -1;
      return true;
    };
    script.createEvent("UpdateEvent").bind(function () {
      var t = script.camera.getTransform(),
        p = t.getWorldPosition();
      var forward = t.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
      var hit = -1,
        best = Math.cos(0.065);
      buttons.forEach(function (b, i) {
        if (!available(b)) return;
        var dir = b.getTransform().getWorldPosition().sub(p).normalize(),
          score = forward.dot(dir);
        if (score > best) {
          hit = i;
          best = score;
        }
      });
      for (var i = 0; i < buttons.length; i++) if (i !== hit) held[i] = false;
      if (current !== hit) {
        current = hit;
        elapsed = held[hit] ? -1 : 0;
        script.status.text = summary + (message ? "\n" + message : "");
      }
      if (hit < 0 || elapsed < 0) return;
      elapsed += Math.min(0.1, getDeltaTime());
      if (elapsed >= 1.2) {
        elapsed = -1;
        script.press(hit);
      } else
        script.status.text =
          summary +
          "\n" +
          labels[hit] +
          "   " +
          Math.floor((100 * elapsed) / 1.2) +
          "%";
    });
  })();
}
