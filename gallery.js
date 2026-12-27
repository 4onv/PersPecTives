"use strict";
// The Last Crossing. Deterministic contour lines, ridges, reflected light and a canoe.
function printArtwork() {
  let seed = 732;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  let ink =
    '<rect width="800" height="600" fill="url(#sky)"/><circle cx="499" cy="179" r="110" fill="#df491e"/>';
  for (let n = 0; n < 30; n++) {
    let x = random() * 800,
      y = random() * 245;
    ink +=
      '<path d="M' +
      x +
      " " +
      y +
      "l" +
      (12 + random() * 134) +
      ' -1" stroke="#fff6dd" stroke-opacity=".36" stroke-width="' +
      random() * 4 +
      '"/>';
  }
  for (let [j, color] of [
    "#ceaa85",
    "#948f77",
    "#4c746b",
    "#245259",
    "#13383e",
  ].entries()) {
    let offset = random() * 100,
      data = "M-2 420";
    for (let x = -2; x <= 802; x += 2) {
      let y =
        186 +
        j * 41 +
        Math.sin(x / 117 + offset) * 40 +
        Math.sin(x / 51 + offset) * 13 +
        Math.sin(x / 15 + offset) * 6 +
        Math.sin(x / 8) * 3 +
        random() * 5;
      if (j > 2) y -= Math.pow(Math.abs(x - 420) / 410, 3) * 130;
      data += "L" + x + " " + y.toFixed(1);
    }
    ink += '<path d="' + data + 'V420Z" fill="' + color + '"/>';
  }
  ink += '<path d="M0 375H800V600H0Z" fill="url(#lake)"/>';
  for (let i = 0; i < 270; i++) {
    let y = random() * 225,
      w = 1 + random() * 90,
      x = random() * 800;
    ink +=
      '<path d="M' +
      (x | 0) +
      " " +
      (375 + (y | 0)) +
      "h" +
      (w | 0) +
      '" stroke="' +
      (Math.abs(x - 460) < 55 + random() * 48 ? "#ffc46f" : "#d7e2bf") +
      '" opacity="' +
      (0.18 + random() * 0.49).toFixed(2) +
      '" stroke-width="' +
      (1 + ((random() * 3) | 0)) +
      '"/>';
  }
  ink +=
    '<path d="M0 220Q31 310 170 395L310 418H0ZM800 300L653 386L592 390H800Z" fill="#082d31"/>';
  for (let n = 0; n < 75; n++) {
    let x = n < 50 ? random() * 215 : 660 + random() * 140,
      y = x < 300 ? 405 : 384,
      h = (x < 300 ? 220 - x : x - 630) * (0.2 + random() * 0.64);
    ink +=
      '<path d="M' +
      x +
      " " +
      y +
      "l" +
      h * 0.12 +
      " 0 -" +
      h * 0.12 +
      " -" +
      h +
      " -" +
      h * 0.13 +
      " " +
      h +
      'Z" fill="#092e30"/>';
  }
  return (
    ink +
    '<path d="M299 463Q366 474 432 462L411 477H319Z" fill="#ff7132"/><path d="M354 466l6-21h9l7 21M365 454l-29 27" stroke="#102727" stroke-width="5" fill="#102727"/><circle cx="364" cy="437" r="7" fill="#102727"/><path d="M200 107q10 -2 17 6q4 -9 15 -10m-55 17q7 -1 13 5q5 -8 11 -8m48 -25q7 0 13 5q5 -8 12 -8" stroke="#143739" stroke-width="3" fill="none"/>'
  );
}
const artwork = printArtwork();
const defs = `<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#e89359"/><stop offset=".74" stop-color="#fbe5aa"/></linearGradient>
<linearGradient id="lake" x2="0" y2="1"><stop stop-color="#88a992"/><stop offset="1" stop-color="#0b4146"/></linearGradient>
<linearGradient id="wall" x2=".9" y2=".5"><stop stop-color="#9b998d"/><stop offset=".3" stop-color="#e5dfcd"/><stop offset=".69" stop-color="#f6efe0"/><stop offset="1" stop-color="#c7c1af"/></linearGradient>
<linearGradient id="stone" x2=".7" y2=".8"><stop stop-color="#c0bdad"/><stop offset="1" stop-color="#817e74"/></linearGradient>
<linearGradient id="floor" x2="0" y2="1"><stop stop-color="#8c877c"/><stop offset="1" stop-color="#d6ccbb"/></linearGradient>
<pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><rect width="12" height="12" fill="#39160e" opacity=".42"/><path d="M0 0V12" stroke="#ffdfb9" stroke-width="3"/></pattern>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".59" numOctaves="2" stitchTiles="stitch"/></filter>
<clipPath id="paper"><rect width="800" height="600"/></clipPath><g id="art" clip-path="url(#paper)">${artwork}</g></defs>`;
const polygon = (a, color, attr = "") =>
  '<polygon points="' + a.join(" ") + '" fill="' + color + '" ' + attr + "/>";
const stroke = (a, b, c, w, pattern = "") =>
  '<path d="M' +
  a +
  " L" +
  b +
  '" fill="none" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '" stroke-dasharray="' +
  pattern +
  '"/>';
function galleryView(svg, s, m, mode, pin) {
  const side = mode === "section",
    visitor = mode === "visitor";
  // Cutaway uses a fixed oblique projection with scene-dependent framing.
  const p = (x, y, z) => [x * 1.98 - z * 2.35, -1.84 * y + x * 0.56 + z * 0.36];
  let bounds = [
    p(s.x, s.eye, s.distance),
    p(s.x, 0, s.distance),
    p(40, s.base + 60, 0),
    p(-40, s.base + 60, 0),
    p(40, 0, 0),
  ];
  for (let b of s.boxes)
    for (let x of [b.x - b.width / 2, b.x + b.width / 2])
      for (let z of [b.near, b.near + b.depth])
        bounds.push(p(x, b.top, z), p(x, 0, z));
  const xs = bounds.map((a) => a[0]),
    ys = bounds.map((a) => a[1]),
    cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const scale = Math.min(
    843 / (Math.max(...xs) - Math.min(...xs)),
    456 / (Math.max(...ys) - Math.min(...ys)),
  );
  function project(x, y, z = 0) {
    if (side) {
      let a = p(x, y, z);
      return [480 + (a[0] - cx) * scale, 312 + (a[1] - cy) * scale];
    }
    let f = s.distance / (s.distance - z);
    return [
      480 + 5.95 * (s.x + (x - s.x) * f),
      309 - 5.95 * (s.eye + (y - s.eye) * f - s.base - 30),
    ];
  }
  let v = '<rect width="960" height="600" fill="url(#wall)"/>';
  if (!side) {
    v +=
      '<path d="M0 0H380L130 600H0ZM410 0H495L245 600H160Z" fill="#fffdee" opacity=".36"/><path d="M0 0H80V600H0ZM836 0H960V600H836Z" fill="#362e24" opacity=".08"/><path d="M80 0V600M836 0V600M142 0V600" stroke="#2c2e28" opacity=".17"/><path d="M0 594H960" stroke="#42372f" stroke-width="12" opacity=".3"/><path d="M0 590H960" stroke="#e2daca" stroke-width="6"/>';
  } else {
    v += polygon(
      [
        project(-1500, 0),
        project(1500, 0),
        project(1500, 0, 1200),
        project(-1500, 0, 1200),
      ],
      "url(#floor)",
    );
    for (let i = -500; i <= 500; i += 50)
      v +=
        stroke(project(i, 0), project(i, 0, 600), "#252b2136", 1) +
        stroke(project(i, 0), project(i, 350), "#38312627", 1);
    for (let z = 0; z <= 600; z += 50)
      v += stroke(project(-500, 0, z), project(500, 0, z), "#252b2136", 1);
    v += stroke(project(-500, 0), project(500, 0), "#453d36", 4);
  }
  const a = project(-40, s.base + 60),
    b = project(40, s.base + 60),
    c = project(-40, s.base);
  const transform = [
    (b[0] - a[0]) / 800,
    (b[1] - a[1]) / 800,
    (c[0] - a[0]) / 600,
    (c[1] - a[1]) / 600,
    ...a,
  ];
  v +=
    '<g transform="matrix(' +
    transform.join(" ") +
    ')"><rect x="-14" y="-14" width="866" height="666" fill="#32231e" opacity=".22"/><rect x="-25" y="-25" width="850" height="650" fill="#272420"/><rect x="-18" y="-18" width="836" height="636" fill="#f8f0d9"/><use href="#art"/><rect x="475" y="626" width="230" height="8" fill="#514538" opacity=".4"/></g>';
  if (!side)
    v +=
      '<g transform="translate(762 394)"><rect width="58" height="35" fill="#fffaf0"/><path d="M6 8h35m-35 6h23m-23 7h44m-44 4h43m-43 4h31" stroke="#2f2e22" stroke-width="1.4"/></g>';
  if (mode !== "room") {
    const boxes = [...s.boxes].sort(
      (u, v) => u.near + u.depth - (v.near + v.depth),
    );
    for (let o of boxes) {
      let l = o.x - o.width / 2,
        r = o.x + o.width / 2,
        n = o.near,
        f = n + o.depth,
        h = o.top;
      let front = [
        project(l, 0, f),
        project(r, 0, f),
        project(r, h, f),
        project(l, h, f),
      ];
      if (side)
        v += polygon(
          [
            project(l, 0, n),
            project(r + 40, 0, n),
            project(r + 40, 0, f + 13),
            project(l, 0, f),
          ],
          "#29251e44",
        );
      if (side || s.eye > h)
        v += polygon(
          [
            project(l, h, n),
            project(r, h, n),
            project(r, h, f),
            project(l, h, f),
          ],
          "#ede6d6",
        );
      if (side || s.x > r || s.x < l) {
        let x = side || s.x > r ? r : l;
        v += polygon(
          [
            project(x, 0, n),
            project(x, 0, f),
            project(x, h, f),
            project(x, h, n),
          ],
          "#67675c",
        );
      }
      v += polygon(front, "url(#stone)");
      v += stroke(front[2], front[3], "#fff8e4", 1);
    }
  }
  if (!visitor) {
    for (let [l, h, r, k] of m.mask)
      v += polygon(
        [
          project(l, s.base),
          project(l, s.base + h),
          project(r, s.base + k),
          project(r, s.base),
        ],
        "url(#hatch)",
      );
  }
  if (side) {
    const point = project(s.x, s.eye, s.distance);
    v += stroke(point, project(s.x, 0, s.distance), "#172f30", 2, "5 6");
    for (let x of [-38, 0, 38])
      for (let y of [3, 21, 39, 57]) {
        let blocked = m.blocked(x, s.base + y);
        v += stroke(
          point,
          project(x, s.base + y),
          blocked ? "#ab3015" : "#064f53",
          2,
          blocked ? "8 6" : "",
        );
      }
    v +=
      '<circle cx="' +
      point[0] +
      '" cy="' +
      point[1] +
      '" r="13" fill="#fffcef" stroke="#113938" stroke-width="3"/><circle cx="' +
      point[0] +
      '" cy="' +
      point[1] +
      '" r="6" fill="#113938"/><text x="' +
      point[0] +
      '" y="' +
      (point[1] - 23) +
      '" text-anchor="middle" fill="#142b2d" font-size="22">' +
      s.eye +
      " cm</text>";
  }
  if (pin) {
    const [px, py] = project(-4, s.base + 13);
    v +=
      '<g transform="translate(' +
      px +
      " " +
      py +
      ')"><circle r="20" fill="none" stroke="#142a26" stroke-width="7"/><circle r="20" fill="none" stroke="#fffce8" stroke-width="4"/><circle r="4" fill="#fffce8" stroke="#142a26" stroke-width="2"/></g>';
  }
  // Reuse the texture and artwork definitions when moving through viewpoints.
  if (!svg.firstChild)
    svg.innerHTML =
      defs +
      '<g id="drawing"></g><rect width="960" height="600" filter="url(#grain)" opacity=".105" pointer-events="none"/>';
  svg.querySelector("#drawing").innerHTML = mode === "plan" ? floorPlan(s) : v;
  svg.setAttribute(
    "aria-label",
    mode +
      " • " +
      m.visible +
      "% visible from " +
      s.eye +
      " cm high at " +
      s.x +
      " cm lateral offset",
  );
}
// Independent axis scales leave room for the full calibrated bounds and a label margin.
function floorPlan(s) {
  const point = (x, z) => [480 + 1.73 * x, 108 + 1.25 * z];
  const label = (x, y, t, c = "#253b38", size = 19) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-family="system-ui" font-size="' +
    size +
    '" text-anchor="middle" fill="' +
    c +
    '">' +
    t +
    "</text>";
  let v = '<rect width="960" height="600" fill="#eeeade"/>';
  for (let x = -250; x <= 250; x += 25)
    v += stroke(point(x, 0), point(x, 365), "#c5c2b4", 0.8);
  for (let z = 0; z <= 350; z += 25)
    v += stroke(point(-250, z), point(250, z), "#c5c2b4", 0.8);
  v +=
    stroke(point(-250, 0), point(250, 0), "#514d42", 9) +
    stroke(point(-40, 0), point(40, 0), "#db551d", 14);
  v += label(480, 91, "Print · 80 cm");
  v += polygon(
    [point(-40, 0), point(s.x, s.distance), point(40, 0)],
    "#20625927",
  );
  for (let x of [-40, 40])
    v += stroke(point(x, 0), point(s.x, s.distance), "#1c5251", 2);
  for (let [i, b] of s.boxes.entries()) {
    let [x, y] = point(b.x - b.width / 2, b.near);
    v +=
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      1.73 * b.width +
      '" height="' +
      1.25 * b.depth +
      '" fill="' +
      (i ? "#784028" : "#263d3c") +
      '" fill-opacity=".88" stroke="#f7f4eb" stroke-width="2"/>';
    const [cx, cy] = point(b.x, b.near + b.depth / 2);
    v +=
      '<circle cx="' +
      cx +
      '" cy="' +
      cy +
      '" r="15" fill="#fff9ed"/>' +
      label(cx, cy + 6, i ? "B" : "A");
  }
  let [ex, ey] = point(s.x, s.distance);
  v += stroke(
    point(-120, s.distance),
    point(120, s.distance),
    "#043f40",
    2,
    "6 6",
  );
  for (let x of [-80, -40, 0, 40, 80])
    v +=
      '<circle cx="' +
      point(x, s.distance)[0] +
      '" cy="' +
      ey +
      '" r="7" fill="#f7f6ef" stroke="#053536" stroke-width="2"/>';
  v +=
    '<circle cx="' +
    ex +
    '" cy="' +
    ey +
    '" r="14" fill="#dc5018" stroke="white" stroke-width="3"/>' +
    label(ex, ey + 40, "Eye · " + s.distance + " cm from wall");
  v +=
    stroke(point(-230, 320), point(-180, 320), "#142d2c", 4) +
    label(point(-205, 320)[0], point(-205, 320)[1] - 12, "50 cm");
  return v;
}
