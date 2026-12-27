"use strict";
// Vertical plane through the selected visitor and the canoe point, true scale.
// Clip each box with x(z) = -4 + (xEye+4) z/D before placing it in section.
function sectionPlate(t, model) {
  const W = 622,
    H = 360,
    D = t.distance,
    dy = t.base + 13,
    d = t.x + 4;
  const len = Math.hypot(D, d),
    scale = Math.min(493 / len, 260 / Math.max(t.eye, t.base + 60));
  const left = (W - len * scale) / 2,
    x = (z) => left + (len * z * scale) / D,
    y = (h) => 302 - scale * h;
  const ink = "#1b3937",
    oxide = "#a33b1e",
    light = "#7c8b81";
  const line = (ax, ay, bx, by, color = light, w = 1, extra = "") =>
    '<path d="M' +
    ax +
    "," +
    ay +
    " L" +
    bx +
    "," +
    by +
    '" stroke="' +
    color +
    '" stroke-width="' +
    w +
    '" ' +
    extra +
    "/>";
  const word = (a, b, v, align = "middle", fill = ink) =>
    '<text paint-order="stroke" stroke="#efeee5" stroke-width="4" x="' +
    a +
    '" y="' +
    b +
    '" text-anchor="' +
    align +
    '" fill="' +
    fill +
    '">' +
    v +
    "</text>";
  const parts = [];
  let image = "",
    labels = "";
  for (let h = 0; h <= 240; h += 20)
    if (y(h) > 20)
      image += line(
        24,
        y(h),
        W - 24,
        y(h),
        "#d9dad0",
        1,
        'stroke-dasharray="2 6"',
      );
  for (let dz = 0; dz <= len; dz += 10)
    image += line(
      left + dz * scale,
      302,
      left + dz * scale,
      dz % 50 ? 307 : 312,
    );
  t.boxes.forEach((b, i) => {
    let lo = b.near,
      hi = lo + b.depth;
    const l = b.x - b.width / 2 + 4,
      r = l + b.width;
    if (d === 0) {
      if (l > 0 || r < 0) return;
    } else {
      lo = Math.max(lo, Math.min((l * D) / d, (r * D) / d));
      hi = Math.min(hi, Math.max((l * D) / d, (r * D) / d));
    }
    if (lo > hi) return;
    parts.push({ lo, hi, top: b.top });
    image +=
      '<rect x="' +
      x(lo) +
      '" y="' +
      y(b.top) +
      '" width="' +
      Math.max(0.5, x(hi) - x(lo)) +
      '" height="' +
      scale * b.top +
      '" fill="url(#sectionStone)" stroke="' +
      ink +
      '"/>';
    labels += word(
      (x(lo) + x(hi)) / 2,
      284 - i * 22,
      (i ? "B" : "A") + " · " + b.top,
    );
  });
  image += labels;
  image +=
    line(24, 302, W - 24, 302, ink, 1.5) +
    line(left, 24, left, 302, ink, 1.3) +
    line(left, y(t.base), left, y(t.base + 60), oxide, 9);
  image += line(x(D), y(t.eye), x(D), 302, light, 1, 'stroke-dasharray="4 4"');
  image += line(
    left,
    y(dy),
    x(D),
    y(t.eye),
    model.blocked ? oxide : ink,
    2.4,
    model.blocked ? 'stroke-dasharray="6 4"' : "",
  );
  image +=
    word(left - 9, y(t.base) + 5, t.base, "end", oxide) +
    word(x(D) + 9, y(t.eye) + 5, t.eye, "start");
  image += word(W / 2, 338, len.toFixed(1) + " cm · section length");
  image +=
    '<circle cx="' +
    left +
    '" cy="' +
    y(dy) +
    '" r="5" fill="#ffdf93" stroke="' +
    ink +
    '"/><circle cx="' +
    x(D) +
    '" cy="' +
    y(t.eye) +
    '" r="6" fill="' +
    ink +
    '" stroke="#fff" stroke-width="2"/>';
  return (
    '<svg role="img" aria-label="Vertical section to the canoe. ' +
    "Eye " +
    t.eye +
    " cm high, " +
    D +
    " cm from wall, offset " +
    t.x +
    " cm. Canoe " +
    dy +
    " cm high. " +
    parts.length +
    (parts.length === 1 ? " plinth intersects" : " plinths intersect") +
    " the plane. Canoe " +
    (model.blocked ? "hidden" : "visible") +
    '." viewBox="0 0 ' +
    W +
    " " +
    H +
    '"><defs><pattern id="sectionStone" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="7" height="7" fill="#c4c7b6"/><path d="M0 0 V7" stroke="#8b998c" stroke-width="1.6"/></pattern></defs>' +
    image +
    "</svg>"
  );
}

if (typeof module !== "undefined" && module.exports)
  module.exports = sectionPlate;
