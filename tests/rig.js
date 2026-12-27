const fs = require("node:fs"),
  assert = require("node:assert/strict");
const data = fs.readFileSync("native/GalleryRig.gltf"),
  rig = JSON.parse(data);
assert.equal(rig.nodes.length, 9);
assert.deepEqual(
  rig.nodes.slice(3).map((n) => n.name),
  ["Eye", "Raise", "Reset", "Move", "Path", "Slide"],
);
const rays = rig.nodes.slice(3).map((n) => {
  const [x, y, z] = n.translation;
  const v = [x, y, z - 1.3];
  return v.map((t) => t / Math.hypot(...v));
});
for (let a = 0; a < 6; a++)
  for (let b = a + 1; b < 6; b++) {
    const sep = Math.acos(
      rays[a].reduce((sum, v, i) => sum + v * rays[b][i], 0),
    );
    assert(sep > 2 * 0.065, "Initial dwell cones overlap");
  }
if (process.env.GLTF_VALIDATOR)
  require(process.env.GLTF_VALIDATOR)
    .validateBytes(new Uint8Array(data), { uri: "GalleryRig.gltf" })
    .then((r) => {
      console.log(
        "Khronos validation",
        r.issues.numErrors,
        "errors",
        r.issues.numWarnings,
        "warnings",
      );
      if (r.issues.numErrors || r.issues.numWarnings)
        throw Error(JSON.stringify(r.issues.messages.slice(0, 2)));
    });

const { checkKit, checkFolder } = require("../native/check-kit");
const guide = require("../native/scene.json");
for (const corrupt of [
  (g, r) => (g.plates[4].input = "allButton"),
  (g) => {
    g.plates[3].input = "pathButton";
    g.plates[4].input = "moveButton";
  },
  (g, r) => (g.target.boxSize[1] = 3),
  (g, r) => (r.nodes[1].scale[0] = 19),
  (g, r) => (r.nodes[7].mesh = 3),
  (g, r) => (r.buffers[0].uri = "external.bin"),
  (g, r) => (r.accessors[0].count = 1000),
]) {
  const g = structuredClone(guide),
    r = structuredClone(rig);
  corrupt(g, r);
  assert.throws(() => checkKit(g, r));
}
assert.throws(() => checkFolder("native"), /one saved/);
console.log("Malformed rig, missing binding and missing project gates passed");
