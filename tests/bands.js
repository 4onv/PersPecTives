const k = require("../Assets/PersPecTives"),
  assert = require("node:assert/strict"),
  { performance } = require("node:perf_hooks");
let seed = 8119,
  checks = 0;
function random(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((n * seed) / 4294967296);
}
// Independently intersect the triangular fan from the eye to the lower edge
// using segment clipping in depth. For a fixed point the fan collapses to a ray.
function oracle(s, x, whole) {
  const z = s.distance,
    y = whole ? s.base : s.base + 13;
  const left = whole ? -40 : -4,
    right = whole ? 40 : -4;
  return s.boxes.some((b) => {
    let start = b.near,
      end = b.near + b.depth;
    const inequalities = [
      [x - left, (b.x + b.width / 2 - left) * z],
      [right - x, (right - b.x + b.width / 2) * z],
      [s.eye - y, (b.top - y) * z],
    ];
    for (const [a, c] of inequalities) {
      if (!a && c < 0) return false;
      if (a > 0) end = Math.min(end, c / a);
      if (a < 0) start = Math.max(start, c / a);
    }
    return end >= start - 1e-10;
  });
}
let fixtures = [];
for (let i = 0; i < 2400; i++) {
  const box = () => ({
    x: random(261) - 130,
    width: 10 + random(141),
    near: 10 + random(91),
    depth: 10 + random(56),
    top: 60 + random(66),
  });
  const s = {
    eye: 80 + random(111),
    x: 0,
    base: 70 + random(111),
    distance: 180 + random(171),
    boxes: [box(), box()],
  };
  fixtures.push(s);
  for (const full of [true, false]) {
    const band = k.bands(s, full);
    for (let x = -120; x <= 120; x++) {
      const hit = band.blocked.some(([a, b]) => a <= x + 1e-9 && b >= x - 1e-9);
      assert.equal(hit, oracle(s, x, full));
      checks++;
    }
  }
}
const special = {
  x: 20,
  eye: 95,
  base: 117,
  distance: 180,
  boxes: [{ x: 18, width: 10, near: 100, depth: 65, top: 98 }],
};
assert(k.audit(special).views.every((v) => !v.lift));
assert(k.measure(special).blocked(-4, 130));
console.log(
  "Blind spot fixture",
  k.bands(special, false),
  k.bands(special, true),
);
const start = performance.now();
for (let i = 0; i < 20; i++)
  for (const scene of fixtures) {
    k.bands(scene, true);
    k.bands(scene, false);
  }
console.log(
  checks,
  "membership checks passed. 96,000 interval unions in",
  Math.round(performance.now() - start),
  "ms",
);
assert.equal(k.corridor(special), 15);
for (const s of fixtures) {
  const by = k.corridor(s),
    edge = { ...s, eye: Math.min(95, s.eye) };
  if (by === null) assert(k.bands({ ...edge, base: 180 }, true).blocked.length);
  else {
    assert(!k.bands({ ...edge, base: s.base + by }, true).blocked.length);
    if (by)
      assert(k.bands({ ...edge, base: s.base + by - 1 }, true).blocked.length);
  }
}
console.log("2400 continuous lift feasibility and minimality checks passed");
