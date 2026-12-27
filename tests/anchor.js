const assert = require("node:assert/strict"),
  vm = require("node:vm"),
  fs = require("node:fs");
let aim = { x: 0.6, y: 0, z: -0.8 },
  where,
  yaw,
  start;
const script = {
  api: {},
  camera: {
    getTransform: () => ({
      getWorldPosition: () => ({ x: 2, y: 8, z: -3 }),
      getWorldRotation: () => ({ multiplyVec3: () => aim }),
    }),
  },
  getSceneObject: () => ({
    getTransform: () => ({
      setWorldPosition: (p) => (where = p),
      setWorldRotation: (a) => (yaw = a),
    }),
  }),
  createEvent: (name) => {
    assert.equal(name, "OnStartEvent");
    return { bind: (f) => (start = f) };
  },
};
vm.runInNewContext(
  fs.readFileSync(require.resolve("../Assets/GalleryAnchor"), "utf8"),
  {
    script,
    vec3: class {
      constructor(x, y, z) {
        Object.assign(this, { x, y, z });
      }
    },
    quat: { angleAxis: (a) => a },
  },
);
start();
assert.equal(where.x, 80);
assert.equal(where.y, 8);
assert.equal(where.z, -107);
assert(Math.abs(Math.sin(yaw) + 0.6) < 1e-8);
aim = { x: 0, y: 1, z: 0 };
assert(!script.api.place());
assert.equal(where.x, 80);
aim = { x: 0, y: 0, z: -1 };
assert.equal(where.x, 80);
assert(script.api.place());
assert.equal(where.x, 2);
assert.equal(where.z, -133);
console.log(
  "Mocked startup, world lock, yaw, vertical rejection and explicit recenter passed",
);
