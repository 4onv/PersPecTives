"use strict";
const $ = (id) => document.getElementById(id);
const [eye, base, plinth] = ["eye", "base", "top"].map($);
const heights = [95, 115, 160];
let front = false;
const blue = "#1649ec",
  red = "#c63920";
const line = (a, b, color, width = 1, dash = "") =>
  `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
const poly = (points, fill) =>
  `<polygon points="${points.join(" ")}" fill="${fill}"/>`;
const label = (x, y, text) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="system-ui" font-size="18" font-weight="650" fill="#122f60">${text}</text>`;
function scene(e, b, t, m) {
  // Axonometric overview and rectilinear projection from the visitor.
  const p = (x, y, d) => [
    100 + 2.35 * d + x * 1.65,
    458 - 0.32 * d - y * 1.48 + x * 0.56,
  ];
  const scale = Math.min(4.9, 200 / Math.max(31, Math.abs(e - b - 30)));
  const horizon = 245 + (b + 30 - e) * scale;
  const f = (x, y, d) => [
    380 + (x * scale * 200) / d,
    horizon + ((e - y) * scale * 200) / d,
  ];
  const project = front ? f : p;
  const to = project(-40, b + 60, 200),
    right = project(40, b + 60, 200),
    bottom = project(-40, b, 200);
  const matrix = [
    (right[0] - to[0]) / 80,
    (right[1] - to[1]) / 80,
    (bottom[0] - to[0]) / 60,
    (bottom[1] - to[1]) / 60,
    ...to,
  ];
  let s = `<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#fff" stroke-width="1"/></pattern></defs>`;
  if (!front) {
    for (let i = -60; i <= 60; i += 20)
      s += line(p(i, 0, 0), p(i, 0, 220), "#c6d3ed");
    for (let i = 0; i <= 220; i += 20)
      s += line(p(-60, 0, i), p(60, 0, i), "#c6d3ed");
    for (let x of [-36, 36])
      s += line(p(x, 0, 200), p(x, b, 200), "#8294af", 5);
  }
  s += `<g transform="matrix(${matrix.join(" ")})">
    <rect x="-2" y="-2" width="84" height="64" fill="white" stroke="#607696" stroke-width=".6"/>
    <rect width="80" height="60" fill="#ffcf88"/>
    <circle cx="53" cy="20" r="13" fill="#fff8d9"/>
    <path d="M0 40L30 9L64 45L80 17V60H0Z" fill="#f37849"/>
    <path d="M0 23Q30 50 80 27V60H0Z" fill="#4567f3"/>
    <path d="M0 49Q34 31 80 47V60H0Z" fill="#132f75"/>
    <path d="M0 54Q34 36 80 52" stroke="#adc5ff" fill="none"/>`;
  if (!front)
    for (let color of ["#ea3415bb", "url(#hatch)"])
      s += `<rect y="${60 - m.loss}" width="80" height="${m.loss}" fill="${color}"/>`;
  s += "</g>";
  const face = (a, b, c, d, color) =>
    poly(
      [a, b, c, d].map((q) => project(...q)),
      color,
    );
  if (!front)
    s += face([50, 0, 90], [50, 0, 140], [50, t, 140], [50, t, 90], "#7188b2");
  if (!front || e > t)
    s += face(
      [-50, t, 90],
      [50, t, 90],
      [50, t, 140],
      [-50, t, 140],
      "#cddbf3",
    );
  s += face([-50, 0, 90], [50, 0, 90], [50, t, 90], [-50, t, 90], "#9aafd1");
  if (front) {
    s += label(380, 32, "Eye height · " + e + " cm");
    if (m.loss > 0) s += label(380, 455, "Plinth");
  } else {
    const origin = p(0, e, 0);
    s += line(p(0, 0, 0), origin, "#6783b2", 2, "5 4");
    s += poly([origin, p(0, b + 60, 200), p(0, b + m.loss, 200)], "#214cf11c");
    for (let r of m.rows)
      s += line(
        origin,
        p(0, r.y, 200),
        r.blocked ? red : blue,
        1.8,
        r.blocked ? "6 5" : "",
      );
    s += `<g transform="translate(${origin})"><path d="M-26 0Q0 -32 26 0Q0 32 -26 0" fill="white" stroke="#183a83" stroke-width="3"/><circle r="9" fill="#1743e3"/></g>`;
    s += label(100, origin[1] - 30, e + " cm");
    s += label(294, 461, "Plinth · " + t + " cm");
    s += label(578, Math.max(24, to[1] - 13), "Artwork");
  }
  $("scene").innerHTML = s;
}
function update() {
  const [e, b, t] = [eye, base, plinth].map((el) => {
    el.previousElementSibling.value = el.value + " cm";
    return Number(el.value);
  });
  const m = sightline(e, b, t);
  scene(e, b, t, m);
  $("room").setAttribute("aria-pressed", !front);
  $("visitor").setAttribute("aria-pressed", front);
  document
    .querySelectorAll("[data-eye]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", Number(el.dataset.eye) === e),
    );
  $("score").textContent = m.visible + "%";
  $("measure").textContent = front
    ? "2 m from artwork"
    : "Side cutaway · 2 m span";
  const limited = b + m.lift > 180;
  $("note").textContent = limited
    ? "The lift exceeds the mount range. Lower the plinth."
    : m.lift
      ? (m.loss
          ? m.loss.toFixed(1) + " cm hidden. "
          : "The bottom edge grazes the plinth. ") +
        "Raise the artwork to clear this view."
      : "Clear at this eye height. Check the other viewpoints below.";
  $("fix").disabled = !m.lift || limited;
  $("fix").textContent = limited
    ? "Mount limit reached"
    : m.lift
      ? "Raise artwork by " + m.lift + " cm ↑"
      : "✓  Sightline clear";
  $("compare").innerHTML = heights
    .map((h) => {
      const v = sightline(h, b, t).visible;
      return `<div>${h} cm <b>${v}%</b><progress max="100" value="${v}" aria-label="Visible at ${h} cm"></progress></div>`;
    })
    .join("");
}
$("help").onclick = () => document.querySelector("dialog").showModal();
if (typeof sightline !== "function") {
  $("note").textContent =
    "Geometry unavailable. Extract the entire ZIP and reopen index.html.";
  document
    .querySelectorAll("main button,input")
    .forEach((el) => (el.disabled = true));
} else {
  document.querySelectorAll("input").forEach((el) => (el.oninput = update));
  document.querySelectorAll("[data-eye]").forEach(
    (el) =>
      (el.onclick = () => {
        eye.value = el.dataset.eye;
        update();
      }),
  );
  $("fix").onclick = () => {
    base.value =
      +base.value + sightline(+eye.value, +base.value, +plinth.value).lift;
    update();
  };
  $("visitor").onclick = () => {
    front = true;
    update();
  };
  $("room").onclick = () => {
    front = false;
    update();
  };
  $("reset").onclick = () => {
    eye.value = 115;
    base.value = 80;
    plinth.value = 110;
    front = false;
    update();
  };
  update();
}
