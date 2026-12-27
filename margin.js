"use strict";
// A lateral viewing line sweeps the print bottom from -40-80t to 40+80t,
// with t=z/D. Use an integral numerator over 160D so half-cm box edges,
// ray tangencies and whole-mm targets are tested before display rounding.
const Mount = (() => {
  function limit(scene, points, base = scene.base) {
    let best = null;
    [scene, ...points].forEach((point, view) => {
      const { distance: D } = point;
      const eye = Math.min(95, point.eye);
      const den = 160 * D;
      scene.boxes.forEach((box, index) => {
        const first = Math.max(
          160 * box.near,
          (2 * Math.abs(box.x) - box.width - 80) * D,
        );
        const last = 160 * (box.near + box.depth);
        if (first > last) return;
        const z = eye < base ? last : first;
        const num = (den - z) * base + z * eye - den * box.top;
        if (best && best.num * den <= num * best.den) return;
        // A witness offset on this line. A saved eye specifies the distance
        // and low height, but its own x need not be the limiting position.
        const left = ((box.x - box.width / 2) * den - 40 * (den - z)) / z;
        const right = ((box.x + box.width / 2) * den + 40 * (den - z)) / z;
        const x = Math.min(right, Math.max(left, point.x));
        best = { num, den, view, index, depth: z / 160, eye, distance: D, x };
      });
    });
    return best;
  }
  function passes(p, mm) {
    return !p || (p.num > 0 && p.num * 10 >= mm * p.den);
  }
  function plan(scene, points, mm) {
    let minimum = null,
      target = null;
    const current = limit(scene, points);
    for (let base = scene.base; base <= 180; base++) {
      const p = base === scene.base ? current : limit(scene, points, base);
      if (!passes(p, 0)) continue;
      const option = { lift: base - scene.base, limit: p };
      if (!minimum) minimum = option;
      if (passes(p, mm)) {
        target = option;
        break;
      }
    }
    return { current, minimum, target, mm };
  }
  function describe(p) {
    if (!p) return null;
    const { num, den, ...out } = p;
    return { ...out, gap: num / den };
  }
  // Never display a rounded tie when the limiting ray just misses a target.
  function gapText(cm, mm) {
    const gap = 10 * cm;
    const rounded = gap.toFixed(2);
    if (gap !== 0 && Number(rounded) === 0)
      return gap < 0 ? "between −0.01 and 0 mm" : "<0.01 mm";
    if (mm && gap < mm && Number(rounded) === mm) return "<" + mm + " mm";
    return rounded + " mm";
  }
  function location(p) {
    if (!p) return "Plinths outside the viewing lines";
    return (
      (p.view ? "P" + p.view + " line" : "Active line") +
      " · x " +
      offset(p) +
      " · eye " +
      p.eye +
      " · back " +
      p.distance +
      " cm · plinth " +
      (p.index ? "B" : "A")
    );
  }
  function offset(p) {
    return (p.x > 0 ? "+" : "") + Number(p.x.toFixed(2));
  }
  function worstSurface(grid) {
    return surface(
      grid.worst,
      Math.max(grid.active.hiddenCm2, ...grid.views.map((v) => v.hiddenCm2)),
    );
  }
  function surface(percent, hidden) {
    return percent === 100 && hidden > 1e-7
      ? ">99.9%"
      : percent === 0 && hidden < 4800 - 1e-7
        ? "<0.1%"
        : percent + "%";
  }
  return {
    limit,
    passes,
    plan,
    describe,
    gapText,
    location,
    surface,
    worstSurface,
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Mount;
