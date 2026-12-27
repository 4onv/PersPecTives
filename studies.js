"use strict";
// Node uses the same measurement logic and printable layout as the browser.
if (typeof module !== "undefined" && module.exports) {
  const kernel = require("./Assets/PersPecTives");
  var reportMount = require("./margin");
  var gallery = kernel.gallery,
    audit = kernel.audit,
    sightBands = kernel.bands,
    slidePlan = kernel.slide,
    corridorLift = kernel.corridor,
    viewAt = kernel.viewAt;
}
const installations = [
  ["Single plinth", gallery()],
  [
    "Two display cases",
    {
      x: -52,
      eye: 115,
      base: 90,
      distance: 235,
      boxes: [
        { x: -42, width: 47, near: 68, depth: 37, top: 121 },
        { x: 29, width: 44, near: 29, depth: 24, top: 117 },
      ],
    },
  ],
  [
    "Narrow divider",
    {
      x: 20,
      eye: 95,
      base: 117,
      distance: 180,
      boxes: [{ x: 18, width: 10, near: 100, depth: 65, top: 98 }],
    },
  ],
];
function recordLayout(scene) {
  const result = audit(scene);
  const rows = [95, 115, 160].map((eye) => {
    const h = viewAt(scene, scene.x, eye);
    return { eye, print: sightBands(h, true), canoe: sightBands(h, false) };
  });
  return { scene, results: result, rows };
}
function compareLayouts(scene) {
  const original = recordLayout(scene),
    lift = original.results.lift,
    dx = slidePlan(scene);
  const options = [["Measured", original]];
  if (lift && scene.base + lift <= 180)
    options.push([
      "Raise " + lift + " cm",
      recordLayout({ ...scene, base: scene.base + lift }),
    ]);
  if (dx)
    options.push([
      "Shift " + Math.abs(dx) + " cm " + (dx < 0 ? "left" : "right"),
      recordLayout({
        ...scene,
        boxes: scene.boxes.map((b) => ({ ...b, x: b.x + dx })),
      }),
    ]);
  const by = corridorLift(scene);
  if (by && by !== lift)
    options.push([
      "Rail +" + by + " cm",
      recordLayout({ ...scene, base: scene.base + by }),
    ]);
  return options;
}
const cm = (n) => Math.round(n * 10) / 10;
function strip(scene, whole) {
  const band = sightBands(scene, whole);
  return (
    '<div class="track">' +
    band.blocked
      .map(
        ([l, h]) =>
          '<span style="left:' +
          (l + 120) / 2.4 +
          "%;width:" +
          (h - l) / 2.4 +
          '%"></span>',
      )
      .join("") +
    '<i style="left:' +
    (scene.x + 120) / 2.4 +
    '%"></i></div>'
  );
}
function paintPath() {
  const by = corridorLift(s);
  $("rail").disabled = !by;
  $("rail").textContent =
    by === null
      ? "Full line exceeds mount limit"
      : by
        ? "Nominal line · raise " + by + " cm"
        : "Nominal line clear";
  $("minimum").textContent =
    "From " +
    Math.min(95, s.eye) +
    " cm upward at this distance only. Ignores the gap target and pins.";
  const select = $("case");
  const index = installations.findIndex(
    ([, c]) =>
      c.distance === s.distance &&
      c.base === s.base &&
      JSON.stringify(c.boxes) === JSON.stringify(s.boxes),
  );
  select.value = index === -1 ? "custom" : String(index);
  $("routeIntro").textContent =
    "At " +
    s.eye +
    " cm eye height, " +
    s.distance +
    " cm from the wall. Hatched sections mark blocked positions. The line marks your eye.";
  $("route").innerHTML = [true, false]
    .map((whole) => {
      const band = sightBands(s, whole);
      const desc =
        band.blocked
          .map(([a, b]) => cm(a) + " to " + cm(b) + " cm")
          .join(", ") || "none";
      return (
        '<div class="pathrow"><b>' +
        (whole ? "Full print" : "Canoe") +
        "</b>" +
        strip(s, whole) +
        "<span>" +
        cm(band.clearCm) +
        ' cm clear</span><span class="sr">Blocked offsets ' +
        desc +
        "</span></div>"
      );
    })
    .join("");
  $("walk").value = s.x;
  $("walk").setAttribute("aria-valuetext", s.x + " centimetres from centre");
}
function table(label, head, rows) {
  return (
    '<table aria-label="' +
    label +
    '"><thead><tr>' +
    head.map((n) => '<th scope="col">' + n + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (row) =>
          '<tr><th scope="row">' +
          row[0] +
          "</th>" +
          row
            .slice(1)
            .map((v) => "<td>" + v + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}
function workingSummary() {
  const { current, minimum, target, mm } = Mount.plan(
    s,
    [],
    +$("gapTarget").value,
  );
  return (
    "Vertical target " +
    mm +
    " mm. " +
    (current
      ? Mount.gapText(current.num / current.den, mm) +
        " signed clearance at " +
        Mount.location(current) +
        ". "
      : "No overlap. ") +
    "Nominal lift " +
    (minimum ? minimum.lift + " cm" : "beyond mount") +
    ". Target lift " +
    (target ? target.lift + " cm" : "beyond mount") +
    ". This local export excludes pinned lines and saved revisions."
  );
}
function reportBody(s, mm) {
  const calc = reportMount || Mount;
  const surface = (v) =>
    calc.surface(v.visible, v.hiddenCm2).replace("<", "&lt;");
  const layouts = compareLayouts(s),
    first = layouts[0][1];
  const { target, minimum } = calc.plan(s, [], mm);
  if (
    target?.lift &&
    !layouts.some(([, l]) => l.scene.base === s.base + target.lift)
  ) {
    layouts.push([
      mm + " mm target",
      recordLayout({ ...s, base: s.base + target.lift }),
    ]);
  }
  const samples = first.results.views.filter((v) => !v.lift).length;
  let body =
    "<small>PersPecTives &nbsp; / &nbsp; Installation record 01</small><h1>The Last Crossing</h1><p>Wall study · 80 × 60 cm print · bottom " +
    s.base +
    " cm · viewing distance " +
    s.distance +
    " cm · active eye " +
    s.eye +
    " cm at offset " +
    s.x +
    " cm.</p>";
  body +=
    "<h2>Measured objects · cm</h2>" +
    table(
      "Plinth dimensions in centimetres",
      ["Plinth", "Centre x", "Width", "Wall gap", "Depth", "Height"],
      s.boxes.map((b, i) => [
        i ? "B" : "A",
        b.x,
        b.width,
        b.near,
        b.depth,
        b.top,
      ]),
    );
  body +=
    "<h2>Active distance · " +
    mm +
    " mm gap target</h2>" +
    (samples === 15 && minimum?.lift !== 0
      ? "<p><b>All 15 samples pass. The path fails.</b></p>"
      : "") +
    table(
      "Layout comparison at the active distance",
      ["Layout", "Active", "Worst¹", "Clear²", "Base cm", "Gap³"],
      layouts.map(([title, l]) => [
        title,
        surface(l.results.active),
        calc.worstSurface(l.results).replace("<", "&lt;"),
        l.results.views.filter((v) => !v.lift).length + " / 15",
        l.scene.base,
        ((p) =>
          p ? calc.gapText(p.num / p.den, mm).replace("<", "&lt;") : "Outside")(
          calc.limit(l.scene, []),
        ),
      ]),
    );
  body +=
    "<p>¹ Lowest surface visibility across the active eye and grid. ² Clear grid positions. ³ Minimum signed gap along the full line. Target covers vertical clearance only.</p>";
  body +=
    "<h2>Measured print visibility · %</h2>" +
    table(
      "Print visibility by eye height and offset",
      ["Eye / x", "−80", "−40", "0", "+40", "+80"],
      first.rows.map(({ eye }) => [
        eye + " cm",
        ...first.results.views
          .filter((v) => v.eye === eye)
          .map((v) => surface(v).slice(0, -1) + (v.lift ? "*" : "")),
      ]),
    );
  body +=
    "<p>* Obstructed or grazing. Surface percentages round to one decimal place.</p><h2>Unobstructed span · cm out of 240</h2>";
  body += table(
    "Clear print and canoe distances in centimetres",
    ["Layout", "95 cm", "115 cm", "160 cm"],
    layouts.map(([title, l]) => [
      title,
      ...l.rows.map(
        (row) => cm(row.print.clearCm) + " / " + cm(row.canoe.clearCm),
      ),
    ]),
  );
  body +=
    "<p>Each pair gives the clear distance for the whole print / canoe point. Eye offsets range from −120 to +120 cm. Positive x is right facing the wall. The canoe is at x = −4 cm, 13 cm above the print bottom.</p><p>Assumes level floor, opaque rectangular solids and one eye. Verify circulation, mounting limits, glare and the actual installation with visitors. This is a geometry study only.</p>";
  const gaps = sightBands(s, false)
    .blocked.map(([a, b]) => cm(a) + " to " + cm(b) + " cm")
    .join(", ");
  const lift = corridorLift(s);
  body +=
    "<p><b>Active eye height.</b> Canoe hidden at offsets " +
    (gaps || "none") +
    ". " +
    (lift === null
      ? "The mount cannot clear the full line."
      : "Nominal line lift from " +
        Math.min(95, s.eye) +
        " cm eye height upward at this distance is " +
        lift +
        " cm.") +
    "</p>";
  return body;
}
const reportCss = `
*{box-sizing:border-box}body{max-width:800px;background:white;color:#172d2b;margin:30px auto;padding:0 1em;font:15px/1.4 system-ui}
small{letter-spacing:.13em;text-transform:uppercase;color:#873416}h1,h2{font-family:Georgia,serif;font-weight:400;margin:.63em 0 .28em;line-height:1.1}
h1{font-size:2.4em}h2{font-size:1.42em}p{margin:.48em 0;color:#384942;font-size:.92em}
table{width:100%;border-collapse:collapse;border-top:1px solid;break-inside:avoid}
td,th{padding:.4em .3em;border-bottom:1px solid #aab7ad;text-align:right;font-variant-numeric:tabular-nums;font-size:.9em}
th:first-child{text-align:left}thead{background:#eff1eb}
@media(max-width:540px){body{font-size:12px;padding:0 .45em}td,th{padding:.35em .12em;overflow-wrap:anywhere}}
@page{size:A4;margin:14mm}
@media print{body{font-size:10pt;padding:0;margin:0}h2{break-after:avoid}}
`;
function bindStudies() {
  $("rail").onclick = () => edit(() => (s.base += corridorLift(s)));
  const select = $("case");
  select.innerHTML =
    installations
      .map(([name], i) => '<option value="' + i + '">' + name + "</option>")
      .join("") + '<option value="custom" disabled>Custom layout</option>';
  select.onchange = () => {
    if (select.value !== "custom")
      edit(() => {
        s = copy(installations[+select.value][1]);
        mode = "visitor";
        pin = true;
      });
  };
  const walk = $("walk");
  let start = false;
  walk.oninput = () => {
    if (!start) {
      record();
      start = true;
    }
    mode = "visitor";
    pin = true;
    s.x = +walk.value;
    render();
  };
  walk.onchange = walk.onblur = () => (start = false);
  $("sheet").onclick = () => {
    const html =
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PersPecTives · Installation record</title><style>' +
      reportCss +
      "</style><body><main>" +
      "<small>Working layout · active distance only · local export</small>" +
      "<p>" +
      workingSummary() +
      "</p>" +
      reportBody(s, +$("gapTarget").value) +
      "</main></body></html>";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([html], { type: "text/html;charset=utf-8" }),
    );
    link.download = "PersPecTives-working.html";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    status("Saved a printable report. Save study keeps an editable copy.");
  };
}

if (typeof module !== "undefined" && module.exports)
  module.exports = { reportBody, reportCss, table };
