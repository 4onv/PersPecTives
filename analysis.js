"use strict";
const Mount = require("./margin");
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
function clearance(s) {
  const p = Mount.describe(Mount.limit(s, []));
  return p && { index: p.index, depth: p.depth, gap: p.gap };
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
function analyse({ scene, views, allowanceMm }) {
  const grid = k.audit(scene);
  const samples = views.map((v) => inspect({ ...scene, ...v }));
  const active = inspect(scene);
  const needed = Math.max(grid.lift, ...samples.map((v) => v.lift));
  const lines = [active, ...samples].map((v) => v.lineLift);
  const lift = lines.includes(null) ? null : Math.max(...lines);
  const plan = Mount.plan(scene, views, allowanceMm);
  const allowanceLift = plan.target?.lift ?? null;
  const critical = Mount.describe(plan.current);
  // Cross-check inverse projection of the corridor against the ray-fan minimum.
  if ((plan.minimum?.lift ?? null) !== lift)
    throw new Error("Inconsistent line clearance");
  return {
    active,
    grid,
    samples,
    allowanceLift,
    critical,
    nominalGap: Mount.describe(plan.minimum?.limit),
    targetGap: Mount.describe(plan.target?.limit),
    shift: k.slide(scene),
    pointLift: needed + scene.base <= 180 ? needed : null,
    lineLift: lift,
  };
}
function report(book, revision) {
  const { scene, views, allowanceMm } = revision.data;
  const {
    active,
    samples,
    lineLift,
    allowanceLift,
    critical,
    nominalGap,
    targetGap,
  } = analyse(revision.data);
  const schedule = (title, lift, p) => {
    const bottom = lift === null ? "Over limit" : scene.base + lift + " cm";
    const gap =
      lift === null
        ? "Above 180 cm"
        : p
          ? Mount.gapText(p.gap, allowanceMm).replace("<", "&lt;") + " gap"
          : "No overlap";
    return (
      "<div><dt>" +
      title +
      "</dt><dd>" +
      bottom +
      "</dd><dd>" +
      gap +
      "</dd></div>"
    );
  };
  const list = [{ ...scene }, ...views].map((p, i) => {
    const v = i ? samples[i - 1] : active;
    return [
      i ? "P" + i : "Active",
      p.x,
      p.eye,
      p.distance,
      Mount.surface(v.visible, v.hiddenCm2).replace("<", "&lt;"),
      v.blocked ? "Hidden" : "Clear",
      v.lineLift === null ? "Limit" : v.lineLift,
    ];
  });
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Installation book · R' +
    revision.n +
    "</title><style>" +
    reportCss +
    "dl{display:grid;grid-template-columns:repeat(3,1fr);padding:.8em 0;border-block:1px solid #758278;break-inside:avoid}dl div+div{border-left:1px solid #b3b8aa;padding-left:1em}dt{color:#7c3717;font-weight:600}dd{margin:0}dd:first-of-type{font:1.75em Georgia,serif;margin:.2em 0}dd+dd{font-variant-numeric:tabular-nums}@media(max-width:540px){dl div+div{padding-left:.4em}dd:first-of-type{font-size:1.4em}}" +
    "svg{display:block;margin:0 auto;width:100%;max-height:82mm;font:16px monospace;background:#efeee5}figure{margin:1.2em 0;break-inside:avoid}figcaption{font-size:.9em;margin:.5em 0}</style><body><main><small>" +
    book.wing +
    " gallery · Bay " +
    book.bay +
    " · R" +
    revision.n +
    " · " +
    revision.at.slice(0, 16).replace("T", " ") +
    " UTC" +
    "</small><h1>Viewpoint register</h1><dl>" +
    schedule("Saved · R" + revision.n, 0, critical) +
    schedule("Nominal", lineLift, nominalGap) +
    schedule(allowanceMm + " mm target", allowanceLift, targetGap) +
    "</dl><figure>" +
    sectionPlate(scene, active) +
    "<figcaption>Section through active eye and canoe · " +
    (active.blocked ? "Dashed ray meets a plinth." : "The target is visible.") +
    " Only plinths intersecting this section are drawn. The clearance check below tests the entire viewing line.</figcaption></figure>" +
    table(
      "Saved viewpoints and nominal lifts in centimetres",
      ["Point", "x", "Eye", "Wall", "Visible", "Canoe", "Line lift"],
      list,
    ) +
    "<p>Lengths in cm. Line lift is nominal over 240 cm from the lower of 95 cm and each listed eye height. A negative gap means overlap. Contact fails even at 100% visible area.</p>" +
    "<p><b>Saved R" +
    revision.n +
    "</b> · " +
    (critical
      ? "The tightest signed gap is " +
        Mount.gapText(critical.gap, allowanceMm).replace("<", "&lt;") +
        " at " +
        Mount.location(critical) +
        ", depth " +
        Number(critical.depth.toFixed(2)) +
        " cm. "
      : "No lateral overlap. ") +
    (allowanceLift === null
      ? "This target exceeds the mount limit."
      : "Required lift " +
        allowanceLift +
        " cm." +
        (targetGap
          ? " Limiting line after adjustment · " +
            Mount.location(targetGap) +
            "."
          : "")) +
    "</p><p>Vertical clearance only. Confirm measurements on site. The next sheet tests the active distance alone.</p><div style='break-before:page'>" +
    reportBody(scene, allowanceMm).replace(
      "Installation record 01",
      "Active distance · R" + revision.n,
    ) +
    "</div></main></body></html>"
  );
}
module.exports = { study, Invalid, analyse, clearance, report, shape };
