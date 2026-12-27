const assert = require("node:assert/strict");
const measure = require("../Assets/PersPecTives");
assert.equal(measure(115, 80, 110).visible, 53.6);
assert.equal(measure(115, 80, 110).lift, 28);
assert.equal(measure(95, 108, 110).visible, 66.1);
for (const bad of [NaN, Infinity, 0, "115", 191])
  assert.throws(() => measure(bad, 80, 110), RangeError);
let cases = 0;
for (let e = 80; e <= 190; e += 2)
  for (let b = 70; b <= 180; b += 2)
    for (let t = 60; t <= 125; t++) {
      const m = measure(e, b, t);
      const projected = measure.measure({
        ...measure.gallery(),
        eye: e,
        base: b,
        boxes: [{ ...measure.gallery().boxes[0], top: t }],
      });
      assert.equal(projected.visible, m.visible);
      assert.equal(projected.lift, m.lift);
      const clears = (y) =>
        [90, 140].every((d) => e * 200 + (y - e) * d > t * 200);
      assert(clears(b + m.lift));
      if (m.lift) assert(!clears(b + m.lift - 1));
      assert(m.visible >= 0 && m.visible <= 100);
      for (let row of m.rows) assert.equal(row.blocked, !clears(row.y));
      cases++;
    }
console.log(cases, "configurations passed");
