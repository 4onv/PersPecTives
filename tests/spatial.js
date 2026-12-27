const assert = require("node:assert/strict"),
  k = require("../Assets/PersPecTives");
let seed = 24891;
const rnd = (n) =>
  Math.floor(
    ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296) * n,
  );
// Independent finite-segment / solid box oracle using three slab intervals.
function hit(s, x, y) {
  return s.boxes.some((b) => {
    let t0 = 0,
      t1 = 1;
    for (const [v, w, lo, hi] of [
      [s.x, x, b.x - b.width / 2, b.x + b.width / 2],
      [s.eye, y, 0, b.top],
      [s.distance, 0, b.near, b.near + b.depth],
    ]) {
      if (v === w) {
        if (v < lo || v > hi) return false;
        continue;
      }
      let a = (lo - v) / (w - v),
        c = (hi - v) / (w - v);
      t0 = Math.max(t0, Math.min(a, c));
      t1 = Math.min(t1, Math.max(a, c));
    }
    return t0 <= t1 + 1e-12;
  });
}
let rays = 0,
  error = 0,
  partial = 0;
function scene() {
  const b = () => ({
    x: rnd(241) - 120,
    width: rnd(141) + 10,
    top: rnd(66) + 60,
    near: rnd(91) + 10,
    depth: rnd(56) + 10,
  });
  return {
    x: rnd(241) - 120,
    eye: rnd(111) + 80,
    base: rnd(80) + 70,
    distance: rnd(171) + 180,
    boxes: [b(), b()],
  };
}
for (let n = 0; n < 5000; n++) {
  const s = scene(),
    m = k.measure(s);
  const flip = {
    ...s,
    x: -s.x,
    boxes: s.boxes.map((b) => ({ ...b, x: -b.x })).reverse(),
  };
  assert(Math.abs(k.measure(flip).percent - m.percent) < 1e-7);
  assert(m.percent <= k.measure({ ...s, boxes: [s.boxes[0]] }).percent + 1e-7);
  for (let i = 0; i < 40; i++) {
    const x = rnd(8001) / 100 - 40,
      y = s.base + rnd(6001) / 100;
    assert.equal(m.blocked(x, y), hit(s, x, y), JSON.stringify({ s, x, y }));
    rays++;
  }
  if (partial < 100 && m.percent > 1 && m.percent < 99) {
    let hidden = 0;
    for (let i = 0; i < 320; i++)
      for (let j = 0; j < 240; j++)
        hidden += hit(s, (i + 0.5) / 4 - 40, s.base + (j + 0.5) / 4);
    error = Math.max(error, Math.abs(m.percent - (100 - hidden / 768)));
    partial++;
  }
  if (m.lift + s.base <= 180)
    assert.equal(k.measure({ ...s, base: s.base + m.lift }).lift, 0);
  if (m.lift && m.lift + s.base <= 181)
    assert.equal(k.measure({ ...s, base: s.base + m.lift - 1 }).lift, 1);
}
assert.equal(partial, 100);
assert(error < 0.55);
const s = k.gallery(),
  q = k.audit(s);
assert.equal(q.lift, 49);
assert.equal(q.active.visible, 53.6);
assert.equal(k.slide(s), 113);
assert.equal(
  k.measure({ ...s, boxes: s.boxes.concat(s.boxes) }).percent,
  k.measure(s).percent,
);
for (let bad of [
  null,
  {},
  { ...s, boxes: [] },
  { ...s, eye: NaN },
  { ...s, distance: 100 },
  { ...s, x: Infinity },
])
  assert.throws(() => k.measure(bad), RangeError);
console.log({
  scenes: 5000,
  rays,
  partial,
  areaRays: partial * 76800,
  maxPercentagePointDifference: error,
});
// Exhaustive discrete translation search, deliberately independent of forbidden intervals.
function brute(s) {
  for (let i = 0; i <= 260; i++)
    for (let dx of [i, -i]) {
      let boxes = s.boxes.map((b) => ({ ...b, x: b.x + dx }));
      if (
        boxes.every((b) => Math.abs(b.x) <= 130) &&
        !k.audit({ ...s, boxes }).lift
      )
        return dx;
    }
  return null;
}
for (let i = 0; i < 150; i++) {
  const t = scene();
  if (i % 2) t.boxes.pop();
  assert.equal(k.slide(t), brute(t), JSON.stringify(t));
}
const tangency = k.gallery();
tangency.boxes[0].x = 78;
assert.equal(k.measure(tangency).area, 0);
assert(k.measure(tangency).lift > 0);
assert(k.measure(tangency).blocked(40, 80));
console.log("150 exhaustive translation comparisons and tangency passed");
