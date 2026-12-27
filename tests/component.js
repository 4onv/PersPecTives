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
    enabled: true,
    isEnabledInHierarchy: true,
    isSame(other) {
      return other === this;
    },
    getTransform: () => ({ getWorldPosition: () => new Vector(x, 0, -1) }),
  };
}
const script = {
  api: {},
  enabled: true,
  moveButton: marker(-2),
  pathButton: marker(2),
  slideButton: marker(3),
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
  getSceneObject: () => ({ isEnabledInHierarchy: true }),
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
let meshCount = 0;
class Builder {
  appendVerticesInterleaved(a) {
    assert(a.every(Number.isFinite));
    this.length = a.length / 8;
  }
  appendIndices(a) {
    assert(a.every((i) => i >= 0 && i < this.length));
    this.count = a.length;
  }
  isValid() {
    return this.count % 3 === 0;
  }
  getMesh() {
    return {};
  }
  updateMesh() {
    meshCount++;
  }
}
vm.runInNewContext(
  fs.readFileSync(require.resolve("../Assets/PersPecTives"), "utf8"),
  {
    script,
    MeshBuilder: Builder,
    MeshTopology: { Triangles: 1 },
    MeshIndexType: { UInt16: 1 },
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
assert.match(script.status.text, /53.6%/);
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
assert(meshCount > 4);
const api = script.api,
  get = () => JSON.parse(api.readStudy());
api.move();
assert.equal(get().scene.x, 40);
api.all();
assert.equal(get().results.worst, 100);
api.reset();
api.slide();
assert.equal(get().results.worst, 100);
api.reset();
let newScene = get();
newScene.scene.boxes.push({ ...newScene.scene.boxes[0], x: 50, top: 120 });
api.calibrate(JSON.stringify(newScene));
api.cycle();
api.reset();
assert.equal(get().scene.boxes.length, 2);
assert.throws(() => api.calibrate('{"eye":null}'));
assert.equal(get().scene.boxes.length, 2);
for (let i = 0; i < 120; i++) {
  api.move();
  api.cycle();
  api.reset();
}
assert(live <= 10);
console.log(
  "Calibration, mesh indices, 120 interaction loops and node reuse passed",
);
script.calibrate(
  JSON.stringify({
    x: 20,
    eye: 95,
    base: 117,
    distance: 180,
    boxes: [{ x: 18, width: 10, near: 100, depth: 65, top: 98 }],
  }),
);
assert.equal(JSON.parse(script.readRail()).lift, 15);
script.clearRail();
assert.equal(get().scene.base, 132);
dwell(-1, 3);
assert(script.press(0));
assert(!script.press(0));
const selectedEye = get().scene.eye;
dwell(-1, 30);
assert.equal(get().scene.eye, selectedEye);
console.log("Continuous solution and mixed press/dwell latch passed");
const packed = JSON.parse(fs.readFileSync("native/narrow-divider.json"));
script.calibrate(
  JSON.stringify({
    ...packed,
    results: { visible: 100 },
    scene: { ...packed.scene, extra: "discard" },
  }),
);
assert.deepEqual(get().scene, packed.scene);
for (const invalid of [
  { version: 2, scene: packed.scene },
  { ...packed.scene, distance: 180.2 },
  { ...packed.scene, boxes: [{ ...packed.scene.boxes[0], top: 99.5 }] },
]) {
  assert.throws(() => script.calibrate(JSON.stringify(invalid)));
  assert.deepEqual(get().scene, packed.scene);
}
assert.throws(() => script.calibrate(" ".repeat(16385)));
assert.equal(get().results.active.visible, 76.7);
console.log(
  "Versioned scene handoff, numeric fields only and failed calibration rollback passed",
);

// Exercise the release bridge using the same names as the assembly guide.
const guide = require("../native/scene.json");
function wire(plate, collider = plate) {
  let start, release;
  const bridge = {
    enabled: true,
    interactable: {
      enabled: true,
      getSceneObject: () => collider,
      onTriggerEnd: { add: (f) => (release = f) },
    },
    controller: script,
    getSceneObject: () => plate,
    createEvent(name) {
      assert.equal(name, "OnStartEvent");
      return { bind: (f) => (start = f) };
    },
  };
  vm.runInNewContext(
    fs.readFileSync(require.resolve("../Assets/PressTarget"), "utf8"),
    { script: bridge },
  );
  start();
  return release;
}
const [eye, raise, reset, move, path, slide] = guide.plates.map((p) =>
  wire(script[p.input]),
);
assert.throws(() => wire(script.eyeButton, script.pathButton), /Interactable/);
assert(!script.pressTarget(marker(-1)));
for (const bad of [-1, undefined, "0", NaN, 0.5, 6, "map"])
  assert(!script.press(bad));
dwell(-1, 1);
script.pathButton.isEnabledInHierarchy = false;
path();
dwell(2, 20);
script.pathButton.isEnabledInHierarchy = true;
assert.equal(get().scene.base, 117);
move();
assert.equal(get().scene.x, 0);
assert.equal(get().results.active.visible, 100);
assert.equal(get().results.lift, 0);
assert.match(script.status.text, /15\/15 clear\nCanoe visible.*Path \+15 cm/);
move(); // same frame
assert.equal(get().scene.x, 0);
dwell(-1, 1);
move(); // rearmed even though the head hasn't moved
assert.equal(get().scene.x, 20);
assert.match(script.status.text, /76.7%.*\nCanoe hidden/);
path();
assert.equal(get().scene.base, 132);
assert.match(script.status.text, /Path nominally clear/);
reset();
assert.deepEqual(get().scene, packed.scene);
dwell(-1, 16);
assert.equal(get().scene.eye, 115);
move();
eye(); // looking at Eye, pressing another target cannot rearm Eye
assert.equal(get().scene.eye, 115);
dwell(2, 15);
assert.equal(get().scene.base, 132);
reset();
raise();
assert.equal(get().scene.base, 132);
dwell(4, 1);
reset();
slide();
assert.equal(get().scene.base, 117);
assert.equal(get().results.lift, 0);
console.log(
  "Mocked six-plate release bridge, disable, duplicate, mixed input and divider sequence passed",
);

if (process.env.TYPESCRIPT_PATH) {
  require("./leaf-double")({
    buttons: {
      Eye: eye,
      Raise: raise,
      Reset: reset,
      Move: move,
      Path: path,
      Slide: slide,
    },
    status: script.status,
    frame: () => dwell(4, 1),
    restart: () => {
      dwell(4, 1);
      script.calibrate(JSON.stringify(packed));
    },
  }).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
