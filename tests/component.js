// Exercise the JS component using API doubles. This cannot validate Snap APIs.
const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
let forward,
  frame,
  live = 0;
class Vector {
  constructor(x, y, z) {
    Object.assign(this, { x, y, z });
  }
  sub(v) {
    return new Vector(this.x - v.x, this.y - v.y, this.z - v.z);
  }
  normalize() {
    let n = Math.hypot(this.x, this.y, this.z);
    return new Vector(this.x / n, this.y / n, this.z / n);
  }
  dot(v) {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }
}
function marker(x) {
  return {
    getTransform: () => ({ getWorldPosition: () => new Vector(x, 0, -1) }),
  };
}
const script = {
  api: {},
  cube: {},
  status: {},
  eyeButton: marker(-1),
  liftButton: marker(0),
  resetButton: marker(1),
  camera: {
    getTransform: () => ({
      getWorldRotation: () => ({ multiplyVec3: () => forward }),
      getWorldPosition: () => new Vector(0, 0, 0),
    }),
  },
  unlit: { clone: () => ({ mainPass: {} }) },
  getSceneObject: () => ({}),
  createEvent: () => ({ bind: (f) => (frame = f) }),
};
const scene = {
  createSceneObject() {
    live++;
    return {
      setParent() {},
      createComponent: () => ({}),
      destroy() {
        live--;
      },
      getTransform: () => ({
        setLocalPosition() {},
        setLocalScale() {},
        setLocalRotation() {},
      }),
    };
  },
};
vm.runInNewContext(
  fs.readFileSync(require.resolve("../Assets/PersPecTives"), "utf8"),
  {
    script,
    global: { scene },
    vec3: Vector,
    vec4: Vector,
    quat: { angleAxis: () => 0 },
    getDeltaTime: () => 0.1,
  },
);
function dwell(x, n) {
  forward = new Vector(x, 0, -1).normalize();
  while (n--) frame();
}
const start = script.status.text,
  count = live;
assert.match(start, /53.6%/);
dwell(0, 5);
assert.equal(script.status.text, start);
dwell(0, 15);
assert.match(script.status.text, /100%/);
dwell(-1, 40);
assert.match(script.status.text, /160 cm/);
dwell(1, 15);
assert.equal(script.status.text, start);
assert.equal(live, count);
console.log(
  "Mocked component passed dwell, lift, latch, cycle, reset and object count",
);
