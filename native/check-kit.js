"use strict";
// Offline consistency check for the source bundle. No Lens Studio APIs,
// account, network calls, token reads or changes to the target project.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(base, name));
const json = (name) => JSON.parse(read(name));
const near = (a, b) =>
  assert(Math.abs(a - b) < 1e-6, "Unexpected rig dimension");
function vector(actual, expected) {
  assert.equal(actual.length, expected.length);
  expected.forEach((v, i) => near(actual[i], v));
}

function checkRig(g, rig) {
  assert.equal(rig.asset.version, "2.0");
  assert.deepEqual(rig.scenes[rig.scene].nodes, [0]);
  const [root, model, readout, ...plates] = rig.nodes;
  assert.equal(root.name, g.root.name);
  assert.deepEqual(root.children, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(plates.length, 6);
  assert.equal(g.plates.length, 6);
  const center = (obj, entry) => {
    assert.equal(obj.name, entry.name);
    vector(
      obj.translation,
      entry.position.map((v) => v / 100),
    );
  };
  center(model, g.model);
  center(readout, g.readout);
  vector(model.scale, Array(3).fill(g.model.scale));
  const yaw = (g.model.yawDegrees * Math.PI) / 360;
  vector(model.rotation, [0, Math.sin(yaw), 0, Math.cos(yaw)]);
  const buf = rig.buffers[0];
  assert(buf.uri.startsWith("data:application/octet-stream;base64,"));
  const bytes = Buffer.from(buf.uri.split(",")[1], "base64");
  assert.equal(bytes.length, buf.byteLength);
  function access(index, indices = false) {
    const a = rig.accessors[index],
      v = rig.bufferViews[a.bufferView];
    assert.equal(v.buffer, 0);
    assert.equal(a.type, indices ? "SCALAR" : "VEC3");
    assert.equal(a.componentType, indices ? 5123 : 5126);
    assert.equal(v.byteLength, a.count * (indices ? 2 : 12));
    assert(v.byteOffset + v.byteLength <= bytes.length && a.count > 0);
    const rows = Array.from({ length: a.count }, (_, i) =>
      indices
        ? bytes.readUInt16LE(v.byteOffset + i * 2)
        : [0, 4, 8].map((d) => bytes.readFloatLE(v.byteOffset + i * 12 + d)),
    );
    if (!indices) {
      for (let axis = 0; axis < 3; axis++) {
        const vals = rows.map((p) => p[axis]);
        near(Math.min(...vals), a.min[axis]);
        near(Math.max(...vals), a.max[axis]);
      }
    }
    return rows;
  }
  const [w, h, d] = g.target.boxSize.map((v) => v / 200);
  plates.forEach((p, i) => {
    center(p, g.plates[i]);
    const mesh = rig.meshes[p.mesh];
    assert.equal(mesh.name, p.name);
    assert.equal(mesh.primitives.length, 2);
    mesh.primitives.forEach((part, j) => {
      const pos = access(part.attributes.POSITION);
      assert.equal(pos.length, access(part.attributes.NORMAL).length);
      const indices = access(part.indices, true);
      assert.equal(indices.length % 3, 0);
      assert(indices.every((k) => k < pos.length));
      assert(rig.materials[part.material].doubleSided);
      if (!j) {
        assert.equal(pos.length, 4);
        [
          [-w, -h, 0],
          [w, -h, 0],
          [w, h, 0],
          [-w, h, 0],
        ].forEach((v, k) => vector(pos[k], v));
      } else {
        assert(
          pos.every(
            ([x, y, z]) => Math.abs(x) < w && Math.abs(y) < h && z > 0 && z < d,
          ),
          "Lettering outside collider",
        );
      }
    });
  });
}
function checkKit(g = json("native/scene.json"), rig = json(g.rig)) {
  checkRig(g, rig);
  const declared = (entry) =>
    Array.from(
      read(entry.script)
        .toString()
        .matchAll(/^\/\/@input \S+ (\w+)/gm),
      (m) => m[1],
    ).sort();
  assert.deepEqual(declared(g.root), ["camera"]);
  assert.deepEqual(declared(g.target), ["controller", "interactable"]);
  assert.deepEqual(
    declared(g.model),
    Object.keys(g.model.inputs)
      .concat(g.plates.map((p) => p.input))
      .sort(),
  );
  assert.deepEqual(
    g.plates.map(({ name, input, action }) => [name, input, action]),
    [
      ["Eye", "eyeButton", "cycle"],
      ["Raise", "liftButton", "lift"],
      ["Reset", "resetButton", "reset"],
      ["Move", "moveButton", "move"],
      ["Path", "pathButton", "clearRail"],
      ["Slide", "slideButton", "slide"],
    ],
  );
  for (const [name, width, height] of [
    [g.art, 800, 600],
    [g.optionalIdentity, 2172, 724],
  ]) {
    const img = read(name);
    assert.equal(img.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.deepEqual(
      [img.readUInt32BE(16), img.readUInt32BE(20)],
      [width, height],
    );
  }
  const corners = read(g.model.inputs.cube)
    .toString()
    .split(/\r?\n/)
    .filter((l) => l.startsWith("v "))
    .map((l) => l.split(" ").slice(1).map(Number));
  assert.equal(new Set(corners.map(String)).size, 8);
  assert(
    corners.every((v) => v.length === 3 && v.every((x) => Math.abs(x) === 0.5)),
  );
  const k = require("../Assets/PersPecTives"),
    fixture = json(g.fixture);
  assert.equal(fixture.version, 1);
  const s = fixture.scene,
    q = k.audit(s);
  assert.equal(q.active.visible, 76.7);
  assert.equal(q.views.filter((v) => !v.lift).length, 15);
  assert.equal(k.audit({ ...s, x: 0 }).active.visible, 100);
  assert.equal(k.corridor(s), 15);
  assert.equal(k.corridor({ ...s, base: 131 }), 1);
  assert.equal(k.corridor({ ...s, base: 132 }), 0);
}
function checkFolder(folder) {
  const entries = fs.readdirSync(folder, { withFileTypes: true });
  const projects = entries.filter(
    (e) => e.isFile() && /\.esproj$/i.test(e.name),
  );
  assert.equal(
    projects.length,
    1,
    "Choose a folder containing one saved .esproj",
  );
  const present = (relative) =>
    fs
      .statSync(path.join(folder, relative), { throwIfNoEntry: false })
      ?.isFile() === true;
  return {
    config: present(".codex/config.toml"),
    brief: present("devpost/design-brief.md"),
  };
}
function main() {
  checkKit();
  console.log(
    "Source checks passed · embedded rig, six bindings, art, cube and divider geometry. No Lens Studio execution.",
  );
  const args = process.argv.slice(2);
  if (args.length) {
    assert(
      args.length === 2 && args[0] === "--project",
      "Usage: node native/check-kit.js [--project FOLDER]",
    );
    const state = checkFolder(args[1]);
    console.log(
      "One project file found. Codex config present:",
      state.config,
      "Design brief present:",
      state.brief,
    );
    console.log(
      "Presence only. Verify MCP connectivity and brief approval in the live project.",
    );
    if (!state.config) {
      console.error("Open the saved project and configure Lens Studio MCP for Codex.");
      process.exitCode = 2;
    }
  }
}
if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error("Preflight stopped. " + error.message);
    process.exitCode = 1;
  }
}
module.exports = { checkKit, checkFolder };
