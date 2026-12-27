"use strict";
const $ = (id) => document.getElementById(id);
const modes = ["room", "visitor", "section", "plan"];
const copy = (s) => JSON.parse(JSON.stringify(s));
const heights = [95, 115, 160];
let pin = false;
let s,
  mode = "room",
  historyStack = [],
  shift = null,
  previous = null;
const definitions = [
  ["eye", "Eye height", 80, 190],
  ["x", "Lateral position", -120, 120],
  ["base", "Artwork bottom", 70, 180],
  ["top", "Plinth A height", 60, 125],
];
const dims = [
  ["x", "Centre", -130, 130],
  ["width", "Width", 10, 150],
  ["near", "Wall gap", 10, 100],
  ["depth", "Depth", 10, 65],
  ["top", "Height", 60, 125],
];
function buildUI() {
  $("sliders").innerHTML = definitions
    .map(
      ([id, n, min, max]) =>
        `<label for="${id}">${n} <output for="${id}" id="o-${id}"></output></label><input id="${id}" type="range" min="${min}" max="${max}">`,
    )
    .join("");
  $("compare").innerHTML = heights
    .map(
      (e, r) =>
        '<tr><th scope="row">' +
        e +
        "</th>" +
        [-80, -40, 0, 40, 80]
          .map(
            (x, j) => '<td><button id="cell' + (r * 5 + j) + '"></button></td>',
          )
          .join("") +
        "</tr>",
    )
    .join("");
  const field = ([id, name, a, b], prefix = "") =>
    `<label>${name}<input id="${prefix + id}" type="number" required min="${a}" max="${b}" step="1"></label>`;
  $("details").innerHTML =
    "<fieldset><legend>Visitor</legend>" +
    field(["wallDistance", "Wall distance", 180, 350]) +
    "</fieldset><fieldset><legend>Plinth A</legend>" +
    dims.map((d) => field(d, "a-")).join("") +
    "</fieldset>";
  $("extra").insertAdjacentHTML(
    "beforeend",
    dims.map((d) => field(d, "b-")).join(""),
  );
}
function status(text) {
  $("report").textContent = text;
}
function record() {
  if (JSON.stringify(s) !== JSON.stringify(historyStack.at(-1)))
    historyStack.push(copy(s));
  if (historyStack.length > 60) historyStack.shift();
}
let previousMode = "room";
function reveal() {
  const direction = Math.sign(
    modes.indexOf(mode) - modes.indexOf(previousMode),
  );
  previousMode = mode;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const id of ["scene", "perspective"]) {
    const el = $(id);
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [
        {
          opacity: 0.65,
          transform: "translateX(" + direction * 18 + "px) scale(1.04)",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.19,1,.32,1)" },
    );
  }
}
function edit(fn) {
  record();
  fn();
  render();
  reveal();
}
let optics = null;
function perspective(state, mark) {
  const canvas = $("perspective");
  if (!canvas) return false;
  if (!optics) {
    canvas.addEventListener(
      "opticsready",
      () => {
        if (mode === "visitor") render();
      },
      { once: true },
    );
    canvas.addEventListener(
      "webglcontextlost",
      () => {
        // The SVG under the canvas may still show a prior study or mode.
        optics = () => false;
        if (mode !== "visitor") return;
        endComparison();
        render();
        $("legend").textContent =
          "Parallel image plane · WebGL interrupted. Reload to retry.";
      },
      { once: true },
    );
    try {
      optics = createOptics(canvas) || (() => false);
    } catch (e) {
      console.warn("Using diagram projection", e);
      optics = () => false;
    }
  }
  return optics(state, mark);
}
function drawGallery(state, model) {
  if (tour) {
    $("tourEye").textContent =
      "Eye " + Math.round(state.eye) + " cm   /   x " + Math.round(state.x);
    $("tourBase").textContent = "Base " + Math.round(state.base) + " cm";
    $("tourVisible").textContent = model.visible + "% visible";
  }
  const canvas = $("perspective");
  const use = mode === "visitor" && perspective(state, pin);
  canvas.hidden = !use;
  if (!use) galleryView($("scene"), state, model, mode, pin);
  else
    $("scene").setAttribute(
      "aria-label",
      "Perspective toward the print from " +
        state.eye +
        " cm high, " +
        state.x +
        " cm across. " +
        model.visible +
        "% in sight.",
    );
}

function render() {
  const m = measureScene(s),
    q = audit(s);
  const key = JSON.stringify(s);
  if (key !== previous) {
    shift = slidePlan(s);
    previous = key;
  }
  drawGallery(s, m);
  $("pin").hidden = mode === "plan";
  $("scene").classList.toggle("plan", mode === "plan");
  $("pin").textContent =
    (pin ? "Hide marker" : "Locate canoe") +
    " · " +
    (m.blocked(-4, s.base + 13) ? "hidden" : "in sight");
  $("pin").setAttribute("aria-pressed", pin);
  modes.forEach((id) => $(id).setAttribute("aria-pressed", id === mode));
  $("plate").textContent = [
    "01   /   Mask",
    "02   /   Eye",
    "03   /   Rays",
    "04   /   Plan",
  ][modes.indexOf(mode)];
  $("legend").textContent =
    mode === "plan"
      ? "Drag the eye or plinths. Horizontal and depth scales differ."
      : mode === "room"
        ? m.area > 0
          ? "Diagonal lines mark the part hidden by the plinth."
          : "No surface is hidden at this position."
        : mode === "visitor"
          ? "Looking toward the wall from " +
            s.distance +
            " cm away. " +
            ($("perspective").hidden
              ? "Parallel image plane."
              : "30° vertical field of view.")
          : "Solid rays pass over or beside the plinth. Dashed rays intersect it.";
  $("score").textContent = Mount.surface(m.visible, m.area);
  const limited = s.base + m.lift > 180;
  $("note").textContent = limited
    ? "The mount stops at 180 cm. Lower or shift the plinth."
    : m.lift
      ? (m.area > 0
          ? Math.ceil(m.area - 1e-9).toLocaleString("en-US") +
            " of 4,800 cm² hidden."
          : "The bottom edge touches a sightline.") +
        " Check the full path before moving the print."
      : "Clear at this eye. Check the gap across every line.";
  for (let [id] of definitions) {
    let val = id === "top" ? s.boxes[0].top : s[id];
    $(id).value = val;
    $("o-" + id).value = val + " cm";
    $(id).setAttribute("aria-valuetext", val + " centimetres");
  }
  document
    .querySelectorAll("[data-eye]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", +el.dataset.eye === s.eye),
    );
  $("fix").disabled = limited || !m.lift;
  $("fix").textContent = limited
    ? "Mount limit reached"
    : m.lift
      ? "This eye only · raise " + m.lift + " cm ↑"
      : "✓ Clear here";
  $("distance").textContent =
    "Lateral offset in cm · " + s.distance + " cm from wall";
  q.views.forEach(({ eye, x, visible, lift, hiddenCm2 }, i) => {
    const cell = $("cell" + i);
    cell.textContent = Mount.surface(visible, hiddenCm2).slice(0, -1);
    cell.style.background = lift
      ? "hsl(23, 58%, " + (79 + visible * 0.15) + "%)"
      : "#b8d8c7";
    cell.style.color = "#142626";
    cell.setAttribute("aria-pressed", s.eye === eye && s.x === x);
    cell.setAttribute(
      "aria-label",
      eye +
        " cm eye, " +
        x +
        " cm offset, " +
        cell.textContent +
        " percent visible" +
        (lift ? ", raise " + lift + " cm" : ", clear"),
    );
    cell.onclick = () => {
      edit(() => {
        s.x = x;
        s.eye = eye;
        mode = "visitor";
      });
      $("visitor").focus({ preventScroll: true });
      $("scene").scrollIntoView({ block: "center" });
    };
  });
  const clear = q.views.filter((v) => !v.lift).length;
  $("summary").textContent =
    clear +
    " of 15 positions fully clear. " +
    (clear === 15 && q.active.lift
      ? "The current position fails outside the grid checks. "
      : "") +
    "Lowest visibility including the current viewpoint is " +
    Mount.worstSurface(q) +
    ".";
  $("decision").textContent = q.lift
    ? "Compare the smallest whole-centimetre lift with a horizontal move of the entire plinth arrangement."
    : "All sampled positions have a clear line of sight to the entire print.";
  $("all").disabled = !q.lift || s.base + q.lift > 180;
  $("all").textContent = !q.lift
    ? "✓ All clear"
    : $("all").disabled
      ? "Lift exceeds mount limit"
      : "Raise artwork by " + q.lift + " cm ↑";
  $("shift").disabled = !shift;
  $("shift").textContent =
    shift === null
      ? "No shift within range"
      : !shift
        ? "No shift needed"
        : "Move " +
          (s.boxes.length === 1 ? "plinth" : "both plinths") +
          " " +
          Math.abs(shift) +
          " cm " +
          (shift < 0 ? "left ←" : "right →");
  $("undo").disabled = !historyStack.length;
  paintPath();
  studioReadout(m, q, clear);
}
function setExtra() {
  $("extra").hidden = $("extra").disabled = !$("second").checked;
}
function calibrate() {
  $("calibration").querySelector("input").value = s.distance;
  [
    s.boxes[0],
    s.boxes[1] || { x: 60, width: 35, near: 15, depth: 25, top: 118 },
  ].forEach((b, i) => {
    for (let [id] of dims) $(["a-", "b-"][i] + id).value = b[id];
  });
  $("second").checked = s.boxes.length === 2;
  setExtra();
  $("settings").showModal();
}
function wirePlan() {
  const svg = $("scene");
  let drag = null;
  function location(e) {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
    return [(pt.x - 480) / 1.73, (pt.y - 108) / 1.25];
  }
  svg.onpointerdown = (e) => {
    if (mode !== "plan" || tour || !e.isPrimary || e.button !== 0) return;
    let [x, z] = location(e),
      idx = -1;
    if (Math.abs(x - s.x) > 30 || Math.abs(z - s.distance) > 35) {
      idx = s.boxes.findLastIndex(
        (b) =>
          Math.abs(x - b.x) <= Math.max(b.width / 2, 18) &&
          Math.abs(z - b.near - b.depth / 2) <= Math.max(b.depth / 2, 24),
      );
      if (idx < 0) return;
    }
    drag = { idx, x, z, start: copy(s), changed: false };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = (e) => {
    if (!drag || !e.isPrimary || mode !== "plan") return;
    let [x, z] = location(e);
    const { idx, start } = drag,
      delta = Math.round(x - drag.x),
      dz = Math.round(z - drag.z);
    if (!drag.changed) {
      if (!delta && !dz) return;
      record();
      drag.changed = true;
    }
    if (idx < 0) {
      s.x = Math.max(-120, Math.min(120, start.x + delta));
      s.distance = Math.max(180, Math.min(350, start.distance + dz));
    } else
      s.boxes[idx].x = Math.max(
        -130,
        Math.min(130, start.boxes[idx].x + delta),
      );
    render();
  };
  svg.onlostpointercapture =
    svg.onpointercancel =
    svg.onpointerup =
      () => (drag = null);
}
function wire() {
  $("pin").onclick = () => {
    pin = !pin;
    render();
  };
  for (const id of modes)
    $(id).onclick = () => {
      mode = id;
      render();
      reveal();
    };
  for (const [id] of definitions) {
    let start = null;
    $(id).oninput = () => {
      if (!start) {
        record();
        start = true;
      }
      (id === "top" ? s.boxes[0] : s)[id] = +$(id).value;
      render();
    };
    $(id).onchange = $(id).onblur = () => (start = null);
  }
  document
    .querySelectorAll("[data-eye]")
    .forEach(
      (btn) => (btn.onclick = () => edit(() => (s.eye = +btn.dataset.eye))),
    );
  $("fix").onclick = () => edit(() => (s.base += measureScene(s).lift));
  $("all").onclick = () => edit(() => (s.base += audit(s).lift));
  $("shift").onclick = () => edit(() => s.boxes.forEach((b) => (b.x += shift)));
  $("undo").onclick = () => {
    s = historyStack.pop();
    render();
    reveal();
  };
  $("reset").onclick = () => {
    stopDwell();
    edit(() => {
      s = gallery();
      mode = "room";
      pin = false;
    });
    status("Default gallery restored.");
  };
  $("help").onclick = () => $("guide").showModal();
  $("calibrate").onclick = calibrate;
  $("second").onchange = setExtra;
  $("cancel").onclick = () => $("settings").close();
  $("settings").onclose = render;
  $("calibration").onsubmit = (e) => {
    e.preventDefault();
    let boxes = ($("second").checked ? ["a-", "b-"] : ["a-"]).map((prefix) =>
      Object.fromEntries(dims.map(([id]) => [id, +$(prefix + id).value])),
    );
    edit(() => {
      s.boxes = boxes;
      s.distance = +$("wallDistance").value;
    });
    $("settings").close();
  };
  $("save").onclick = () => {
    const a = document.createElement("a"),
      url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              { version: 1, scene: s, results: audit(s) },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
    a.href = url;
    a.download = "PersPecTives-study.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    status("Study exported with 15 measurements.");
  };
  $("open").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (f.size > 16384) throw Error();
      const data = JSON.parse(await f.text());
      if (data.version !== 1) throw Error();
      const { eye, x, distance, base, boxes } = checkScene(data.scene);
      const clean = {
        eye,
        x,
        distance,
        base,
        boxes: boxes.map(({ x, width, near, depth, top }) => ({
          x,
          width,
          near,
          depth,
          top,
        })),
      };
      if (
        ![
          eye,
          x,
          distance,
          base,
          ...clean.boxes.flatMap((b) => Object.values(b)),
        ].every(Number.isInteger)
      )
        throw Error();
      edit(() => (s = clean));
      status("Study loaded. Results recalculated.");
    } catch {
      status(
        "Could not open study. Choose a valid PersPecTives JSON file under 16 KB.",
      );
    } finally {
      e.target.value = "";
    }
  };
}
let timer = null,
  target = null;
function cancelDwell() {
  clearTimeout(timer);
  target?.classList.remove("dwelling");
  target = null;
}
function stopDwell() {
  cancelDwell();
  $("dwell").checked = false;
}
function wireDwell() {
  for (const button of document.querySelectorAll(
    "nav button,[data-eye],td button,#fix,#all,#shift,#undo,#rail,#alternate,#tryChange,#adopt,#dismiss",
  )) {
    button.onpointerenter = (e) => {
      if (
        !$("dwell").checked ||
        button.disabled ||
        e.pointerType === "touch" ||
        document.hidden
      )
        return;
      cancelDwell();
      target = button;
      button.classList.add("dwelling");
      timer = setTimeout(() => {
        if (
          target === button &&
          !document.hidden &&
          document.hasFocus() &&
          !document.querySelector("dialog[open]")
        )
          button.click();
        cancelDwell();
      }, 1200);
    };
    button.onpointerleave =
      button.onpointerdown =
      button.onpointercancel =
        cancelDwell;
  }
  window.addEventListener("blur", cancelDwell);
  window.addEventListener("scroll", cancelDwell, { passive: true });
  document.addEventListener("visibilitychange", cancelDwell);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") stopDwell();
    else cancelDwell();
  });
  $("dwell").onchange = cancelDwell;
}
// Guided study operates on a temporary scene. Exiting restores the user's work.
const sequence = [
  [
    "visitor",
    160,
    80,
    0,
    "Hanging a print? At 160 cm eye height, the canoe is visible.",
  ],
  ["visitor", 95, 80, 0, "Lower the eye to 95 cm. The canoe disappears."],
  ["room", 95, 80, 0, "The stripes mark the hidden 80.6% of the print."],
  [
    "section",
    95,
    80,
    0,
    "Dashed sightlines hit the plinth. Solid ones pass above it.",
  ],
  [
    "visitor",
    95,
    129,
    0,
    "Raise the print by 49 cm. The canoe comes back into view.",
  ],
  [
    "section",
    95,
    80,
    113,
    "Or keep the original height and slide the plinth right by 113 cm.",
  ],
  [
    "visitor",
    95,
    80,
    113,
    "Both layouts clear the 15 sampled views. Check the room before moving anything.",
  ],
  [
    "visitor",
    95,
    117,
    18,
    "New layout. All 15 checks pass. Can you still lose the canoe?",
  ],
  [
    "visitor",
    95,
    117,
    18,
    "Step 20 cm right. The divider hides the canoe for an 11 cm stretch.",
  ],
  [
    "visitor",
    95,
    132,
    18,
    "Raise the print 15 cm. The entire viewing line clears at 95 cm, all 2.4 m.",
  ],
];
let tour = null,
  step = 0,
  playing = false,
  autoplay = 0,
  animation = 0;
function stopAnimation() {
  clearTimeout(autoplay);
  cancelAnimationFrame(animation);
  $("perspective")
    .getAnimations()
    .forEach((a) => a.cancel());
  $("scene")
    .getAnimations()
    .forEach((a) => a.cancel());
}
function tourControls() {
  $("play").textContent = playing
    ? "Pause"
    : step === sequence.length - 1
      ? "Replay"
      : "Play";
  $("prev").disabled = step === 0;
  $("next").textContent = step === sequence.length - 1 ? "Finish" : "Next";
}
function present(i) {
  if (i < 0 || i >= sequence.length) return;
  stopAnimation();
  let before = copy(s);
  step = i;
  let [kind, h, b, dx, narrative] = sequence[i];
  const after = i >= 7 ? copy(installations[2][1]) : gallery();
  if (i >= 7) after.x = i === 7 ? 0 : 20;
  after.eye = h;
  after.base = b;
  after.boxes[0].x = dx;
  $("story").textContent =
    step + 1 + " / " + sequence.length + "   —   " + narrative;
  $("tour").style.setProperty(
    "--progress",
    (100 * (step + 1)) / sequence.length + "%",
  );
  tourControls();
  const morph =
    mode === kind &&
    i > 0 &&
    before.distance === after.distance &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  mode = kind;
  s = after;
  render();
  if (morph) {
    const start = performance.now();
    function frame(now) {
      const u = Math.min(1, Math.max(0, (now - start) / 900)),
        v = (1 - Math.cos(Math.PI * u)) / 2;
      let intermediate = copy(after);
      for (let k of ["eye", "base", "x"])
        intermediate[k] = before[k] + (after[k] - before[k]) * v;
      intermediate.boxes[0].x =
        before.boxes[0].x + (dx - before.boxes[0].x) * v;
      drawGallery(intermediate, measureScene(intermediate));
      if (u < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  } else reveal();
  if (playing)
    autoplay = setTimeout(() => {
      if (step + 1 < sequence.length) present(step + 1);
      else {
        playing = false;
        tourControls();
      }
    }, 5200);
}
function exitTour() {
  if (!tour) return;
  stopAnimation();
  playing = false;
  ({ s, mode, pin } = tour);
  tour = null;
  document.querySelectorAll("[data-locked]").forEach((el) => {
    el.inert = false;
    el.removeAttribute("data-locked");
  });
  $("tour").hidden = true;
  document.body.classList.remove("presenting");
  render();
  $("watch").focus();
}
function wireTour() {
  $("watch").onclick = () => {
    stopDwell();
    endComparison();
    tour = { s, mode, pin };
    pin = true;
    playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .querySelectorAll("header,.intro,nav,aside,.audit,.decide,footer,#pin")
      .forEach((el) => {
        el.inert = true;
        el.dataset.locked = "";
      });
    document.body.classList.add("presenting");
    $("tour").hidden = false;
    present(0);
    $("play").focus({ preventScroll: true });
    $("tour").scrollIntoView({ block: "start" });
  };
  $("leave").onclick = exitTour;
  $("next").onclick = () => {
    playing = false;
    if (step === sequence.length - 1) exitTour();
    else present(step + 1);
  };
  $("prev").onclick = () => {
    playing = false;
    present(step - 1);
  };
  $("play").onclick = () => {
    playing = !playing;
    if (playing) present(step === sequence.length - 1 ? 0 : step);
    else {
      stopAnimation();
      render();
      tourControls();
    }
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") exitTour();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && tour && playing) $("play").click();
  });
}

buildUI();
if (
  typeof measureScene !== "function" ||
  typeof galleryView !== "function" ||
  typeof Mount === "undefined" ||
  typeof wireStudio !== "function"
) {
  $("note").textContent =
    "Geometry unavailable. Extract the entire ZIP and reopen index.html.";
  document
    .querySelectorAll("button,input")
    .forEach((el) => (el.disabled = true));
} else {
  s = gallery();
  wireStudio();
  wire();
  wirePlan();
  wireDwell();
  wireTour();
  bindStudies();
  render();
}
