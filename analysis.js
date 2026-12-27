"use strict";
const sectionPlate = require("./section");
const k = require("./Assets/PersPecTives");
const { reportBody, reportCss, table } = require("./studies");
class Invalid extends Error {}
const ensure = (ok) => {
  if (!ok) throw new Invalid("Check the study dimensions and fields.");
};
function shape(o, fields) {
  ensure(
    o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.keys(o).length === fields.length &&
      fields.every((f) => Object.hasOwn(o, f)),
  );
}
function point(v) {
  shape(v, ["x", "eye", "distance"]);
  ensure(Object.values(v).every(Number.isInteger));
  const { x, eye, distance } = v;
  ensure(
    x >= -120 &&
      x <= 120 &&
      eye >= 80 &&
      eye <= 190 &&
      distance >= 180 &&
      distance <= 350,
  );
  return { x, eye, distance };
}
function study(input) {
  shape(input, ["scene", "views", "allowanceMm"]);
  const { allowanceMm } = input;
  ensure(
    Number.isInteger(allowanceMm) && allowanceMm >= 0 && allowanceMm <= 20,
  );
  const { scene, views } = input;
  shape(scene, ["x", "eye", "distance", "base", "boxes"]);
  const { x, eye, distance, base, boxes } = scene;
  const active = point({ x, eye, distance });
  ensure(Number.isInteger(base) && base >= 70 && base <= 180);
  ensure(Array.isArray(boxes) && boxes.length >= 1 && boxes.length <= 2);
  const canonical = boxes.map((b) => {
    shape(b, ["near", "top", "x", "width", "depth"]);
    ensure(Object.values(b).every(Number.isInteger));
    const { x, width, near, depth, top } = b;
    return { x, width, near, depth, top };
  });
  ensure(Array.isArray(views) && views.length <= 8);
  const pins = views.map(point);
  ensure(new Set(pins.map((p) => JSON.stringify(p))).size === pins.length);
  const result = {
    scene: { ...active, base, boxes: canonical },
    views: pins,
    allowanceMm,
  };
  try {
    k.measure(result.scene);
  } catch {
    throw new Invalid("Check plinth dimensions.");
  }
  return result;
}
// Minimum vertical separation from the top of any plinth, measured at the plinth.
// The horizontal sweep covers the entire lower edge and every x on the 240 cm line.
// At depth z their convex combinations cover [−40−80z/D,40+80z/D].
// Clip against the solid, then minimize a linear function at the depth endpoints.
function clearance(s) {
  const e = Math.min(95, s.eye),
    D = s.distance;
  let tight = null;
  s.boxes.forEach((b, i) => {
    const lo = Math.max(b.near, ((Math.abs(b.x) - b.width / 2 - 40) * D) / 80),
      hi = b.near + b.depth;
    if (lo > hi) return;
    const z = e < s.base ? hi : lo;
    const gap = ((D - z) * s.base + z * e) / D - b.top;
    if (!tight || gap < tight.gap) tight = { index: i, depth: z, gap };
  });
  return tight;
}
function inspect(scene) {
  const m = k.measure(scene);
  return {
    visible: m.visible,
    hiddenCm2: m.area,
    blocked: m.blocked(-4, scene.base + 13),
    lift: m.lift,
    route: k.bands(scene, true),
    canoe: k.bands(scene, false),
    lineLift: k.corridor(scene),
    clearance: clearance(scene),
  };
}
// Required vertical clearance at the solid. This does not change the
// measured boxes or nominal strict-contact semantics used by the Lens.
function reserveLift(scene, views, mm) {
  const lines = [scene, ...views.map((point) => ({ ...scene, ...point }))];
  function enough(base) {
    return lines.every((line) => {
      const obstacle = clearance({ ...line, base });
      return (
        !obstacle || (obstacle.gap > 1e-9 && obstacle.gap * 10 >= mm - 1e-9)
      );
    });
  }
  // Exhaust the finite integer mount range independently of corridorLift.
  for (let h = scene.base; h <= 180; h++) if (enough(h)) return h - scene.base;
  return null;
}
function analyse({ scene, views, allowanceMm }) {
  const grid = k.audit(scene);
  const samples = views.map((v) => inspect({ ...scene, ...v }));
  const active = inspect(scene);
  const needed = Math.max(grid.lift, ...samples.map((v) => v.lift));
  const lines = [active, ...samples].map((v) => v.lineLift);
  const lift = lines.includes(null) ? null : Math.max(...lines);
  const allowanceLift = reserveLift(scene, views, allowanceMm);
  const critical =
    [active, ...samples]
      .map((p, i) => p.clearance && { ...p.clearance, view: i })
      .filter(Boolean)
      .sort((a, b) => a.gap - b.gap)[0] || null;
  return {
    active,
    grid,
    samples,
    allowanceLift,
    critical,
    shift: k.slide(scene),
    pointLift: needed + scene.base <= 180 ? needed : null,
    lineLift: lift,
  };
}
function report(book, revision) {
  const { scene, views, allowanceMm } = revision.data;
  const { active, samples, lineLift, allowanceLift, critical } = analyse(
    revision.data,
  );
  const gap = active.clearance;
  const list = [{ ...scene }, ...views].map((p, i) => {
    const v = i ? samples[i - 1] : active;
    return [
      i ? "P" + i : "Active",
      p.x,
      p.eye,
      p.distance,
      v.visible + "%",
      v.blocked ? "Hidden" : "Clear",
      v.lineLift === null ? "Limit" : v.lineLift,
    ];
  });
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Installation book · R' +
    revision.n +
    "</title><style>" +
    reportCss +
    "svg{display:block;margin:0 auto;width:100%;max-height:82mm;font:16px monospace;background:#efeee5}figure{margin:1.2em 0;break-inside:avoid}figcaption{font-size:.9em;margin:.5em 0}</style><body><small>" +
    book.wing +
    " gallery · Bay " +
    book.bay +
    " · R" +
    revision.n +
    " · " +
    revision.at.slice(0, 16).replace("T", " ") +
    " UTC" +
    "</small><h1>Viewpoint register</h1>" +
    "<figure>" +
    sectionPlate(scene, active) +
    "<figcaption>Section through active eye and canoe · " +
    (active.blocked ? "Dashed ray meets a plinth." : "The target is visible.") +
    " Only plinths intersecting this section are drawn. The clearance check below tests the entire viewing line.</figcaption></figure>" +
    table(
      ["Point", "x", "Eye", "Wall", "Visible", "Canoe", "Line lift"],
      list,
    ) +
    "<p>Lengths in cm. The line lift tests a 240 cm span from the lower of 95 cm and each saved eye height at that point’s wall distance.</p><p><b>Lift covering every listed line</b> · " +
    (lineLift === null ? "Exceeds mount limit" : lineLift + " cm") +
    ".</p><p>At the active distance the lowest modelled ray " +
    (gap === null
      ? "misses the plinths laterally."
      : (Math.abs(gap.gap) < 1e-9
          ? "touches"
          : gap.gap > 0
            ? "passes " + gap.gap.toFixed(3) + " cm above"
            : "falls " + (-gap.gap).toFixed(3) + " cm below") +
        " plinth " +
        (gap.index ? "B" : "A") +
        " at depth " +
        gap.depth.toFixed(2) +
        " cm.") +
    "</p><p><b>Installation allowance</b> · " +
    allowanceMm +
    " mm at the top of the plinth, across all listed distances. " +
    (critical
      ? "The tightest signed gap is " +
        (10 * critical.gap).toFixed(2) +
        " mm at " +
        (critical.view ? "P" + critical.view : "the active line") +
        ". "
      : "") +
    (allowanceLift === null
      ? "Exceeds the mount limit."
      : "Required lift " + allowanceLift + " cm.") +
    " This allowance covers vertical clearance only. Check measurement tolerances in person. The next sheet applies only to the active distance.</p><div style='break-before:page'>" +
    reportBody(scene).replace(
      "Installation record 01",
      "Active distance · R" + revision.n,
    ) +
    "</div></body></html>"
  );
}
module.exports = { study, Invalid, analyse, clearance, report, shape };
