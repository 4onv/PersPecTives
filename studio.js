"use strict";
let proposal = null;
// The optional book supplies only working pins. A historical selection must
// never change the scene, the target or the preview until explicitly loaded.
let workingPins = () => [];
function workingPlan() {
  return Mount.plan(s, workingPins(), +$("gapTarget").value);
}
function updateBench() {
  if (!s || tour) return;
  const { minimum, target, mm, current } = workingPlan();
  const isMinimum = proposal?.kind === "minimum";
  const p = proposal ? (isMinimum ? minimum : target)?.limit : current;
  const good = Mount.passes(p, mm);
  const gap = p ? Mount.gapText(p.num / p.den, mm) : "No overlap";
  const state = !p
    ? ""
    : p.num < 0
      ? "overlap"
      : p.num === 0
        ? "contact"
        : !good
          ? "below " + mm + " mm"
          : mm
            ? "meets " + mm + " mm"
            : "nominal only";
  $("gapStatus").textContent = !p
    ? gap
    : (p.num < 0 ? Mount.gapText(-p.num / p.den, 0) : gap) + " · " + state;
  $("limitState").classList.toggle("short", !good);
  $("constraint").textContent = Mount.location(p);
  $("constraint").title = p
    ? "Tightest ray at x " +
      Number(p.x.toFixed(2)) +
      " cm, depth " +
      Number(p.depth.toFixed(2)) +
      " cm. Each line covers −120 to +120 cm."
    : "";
  const picker = $("quickEye");
  if (+picker.value !== s.eye) {
    picker.querySelector("[data-custom]")?.remove();
    if (!heights.includes(s.eye)) {
      const custom = new Option(s.eye + " cm", s.eye);
      custom.dataset.custom = "true";
      picker.add(custom);
    }
    picker.value = s.eye;
  }
  // The plot describes the working geometry even during a split preview.
  // Do not paint a nominally clear line green if any working line falls short.
  if (!sightBands(viewAt(s, s.x, Math.min(95, s.eye)), true).blocked.length) {
    const short = !Mount.passes(current, mm);
    $("pathAlert").classList.toggle("warning", short);
    $("exception").textContent = short
      ? minimum?.lift === 0
        ? "Nominal only. " + mm + " mm gap missed."
        : "A pinned line fails."
      : "Full 240 cm path clear at " + Math.min(s.eye, 95) + " cm and above.";
    $("extent").textContent = short
      ? target
        ? "Raise another " + target.lift + " cm across all working lines."
        : "The lift exceeds the 180 cm mount limit."
      : "At " + s.distance + " cm from the wall. Check physical clearances.";
  }
  const trial = $("tryChange");
  trial.disabled = !target?.lift;
  trial.textContent = !target
    ? "Mount limit"
    : target.lift
      ? "Preview +" + target.lift + " cm"
      : mm
        ? "Target met"
        : "Line clear";
  if (target?.lift) {
    const sub = document.createElement("span");
    sub.textContent = mm ? mm + " mm target" : "Nominal only";
    trial.append(sub);
  }
  trial.setAttribute(
    "aria-description",
    "Checks strict clearance and the selected vertical gap across all working lines.",
  );
  const other = $("alternate");
  const alt = isMinimum ? target : minimum;
  other.hidden = !alt?.lift || minimum?.lift === target?.lift;
  if (!other.hidden) {
    const title = isMinimum ? mm + " mm target" : "Nominal";
    const result = Mount.gapText(alt.limit.num / alt.limit.den, mm);
    other.textContent = title + " +" + alt.lift + " cm";
    other.title = "Preview " + other.textContent + " · " + result + " gap";
    other.setAttribute("aria-label", other.title);
  }
}

function endComparison() {
  proposal = null;
  document.body.classList.remove("reviewing");
  $("result").hidden = false;
  $("reviewStats").hidden = true;
  $("review").hidden = $("comparison").hidden = true;
  $("tryChange").hidden = false;
  updateBench();
}
function studioReadout(m, grid, count) {
  if (tour) return;
  if (proposal && (mode !== "visitor" || proposal.source !== JSON.stringify(s)))
    endComparison();
  const low = Math.min(95, s.eye),
    lowest = viewAt(s, s.x, low);
  const gaps = sightBands(lowest, true).blocked;
  const point = sightBands(s, false);
  const blocked = m.blocked(-4, s.base + 13);
  const conflict = count === 15 && gaps.length > 0;
  const fmt = (n) => (n > 0 ? "+" : "") + Number(n.toFixed(2));
  const intervals = (p) =>
    p.map(([a, b]) => fmt(a) + " to " + fmt(b)).join(" and ");
  for (const [id] of definitions) {
    const el = $(id);
    el.style.setProperty(
      "--read",
      (100 * (+el.value - el.min)) / (el.max - el.min) + "%",
    );
  }
  $("detailState").textContent = blocked ? "Canoe hidden" : "Canoe visible";
  if (gaps.length) {
    $("pathAlert").classList.add("warning");
    $("exception").textContent = conflict
      ? "All 15 samples pass. The path fails."
      : count + "/15 samples clear. The path fails.";
    $("extent").textContent = point.blocked.length
      ? "Canoe hidden from " +
        intervals(point.blocked) +
        " cm at this eye height."
      : "Print obstructed from " +
        intervals(gaps) +
        " cm at " +
        low +
        " cm eye height.";
  }
  $("matrixNote").hidden = !conflict;
  $("matrixNote").textContent = conflict
    ? "The path fails between checks. At " +
      low +
      " cm, the print is obstructed from " +
      intervals(gaps) +
      " cm."
    : "";
  document.querySelector(".matrix").classList.toggle("exception", conflict);
  updateBench();
  document.dispatchEvent(new Event("studychange"));
}
function setSplit() {
  const value = +$("reveal").value;
  $("comparison").style.setProperty("--split", 100 - value + "%");
  $("reveal").setAttribute("aria-valuetext", value + " percent proposed view");
}
function previewChange(kind = "target") {
  const option = workingPlan()[kind];
  if (!option?.lift) return;
  const lift = option.lift;
  stopDwell();
  mode = "visitor";
  render();
  const next = { ...copy(s), base: s.base + lift },
    m = measureScene(next);
  proposal = { source: JSON.stringify(s), next, kind };
  let gpu = false;
  const out = $("proposal"),
    fallback = $("proposalSvg");
  if (!$("perspective").hidden && perspective(next, pin)) {
    try {
      out.getContext("2d").drawImage($("perspective"), 0, 0);
      gpu = true;
    } finally {
      perspective(s, pin);
    }
  }
  out.hidden = !gpu;
  fallback.toggleAttribute("hidden", gpu);
  if (!gpu) {
    // The current SVG already owns the shared art definitions and texture IDs.
    const temp = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    galleryView(temp, next, m, mode, pin);
    fallback.innerHTML = temp.querySelector("#drawing").innerHTML;
  }
  $("original").textContent = "Now · " + s.base + " cm";
  $("proposed").textContent = "Lift · " + next.base + " cm";
  $("tryChange").hidden = true;
  $("result").hidden = true;
  $("reviewStats").hidden = false;
  $("reviewStats").innerHTML =
    "<span>" +
    (kind === "minimum" || !$("gapTarget").selectedIndex
      ? "Nominal · area"
      : "With gap · area") +
    "</span>";
  $("reviewStats").append(
    $("score").textContent + " → " + Mount.surface(m.visible, m.area),
  );
  updateBench();
  $("comparison").hidden = $("review").hidden = false;
  $("adopt").textContent = "Apply +" + lift + " cm";
  $("reveal").value = 64;
  setSplit();
  $("reveal").setAttribute(
    "aria-description",
    "Mounted at " +
      s.base +
      " cm versus " +
      next.base +
      " cm. Proposed visibility " +
      Mount.surface(m.visible, m.area) +
      ". " +
      $("gapStatus").textContent +
      ". Use arrow keys to compare.",
  );
  document.body.classList.add("reviewing");
  $("reveal").focus({ preventScroll: true });
}
function wireStudio() {
  $("reveal").oninput = setSplit;
  $("tryChange").onclick = () => previewChange();
  $("alternate").onclick = () =>
    previewChange(proposal?.kind === "minimum" ? "target" : "minimum");
  for (const h of heights) $("quickEye").add(new Option(h + " cm", h));
  for (let gap = 0; gap <= 20; gap++)
    $("gapTarget").add(new Option(gap + " mm", gap));
  $("gapTarget").value = "5";
  $("quickEye").onchange = () => {
    const h = +$("quickEye").value;
    if (h !== s.eye)
      edit(() => {
        s.eye = h;
        mode = "visitor";
      });
  };
  $("gapTarget").onchange = () => {
    endComparison();
    document.dispatchEvent(new Event("gapchange"));
  };
  $("dismiss").onclick = () => {
    endComparison();
    ($("tryChange").disabled ? $("alternate") : $("tryChange")).focus({
      preventScroll: true,
    });
  };
  $("adopt").onclick = () => {
    if (!proposal || JSON.stringify(s) !== proposal.source) return;
    const after = proposal.next;
    endComparison();
    edit(() => {
      s = after;
    });
    $("visitor").focus({ preventScroll: true });
  };
  document.addEventListener("keydown", (e) => {
    if (
      proposal &&
      e.key === "Escape" &&
      !document.querySelector("dialog[open]")
    )
      $("dismiss").click();
  });
  $("pin").addEventListener("click", () => endComparison());
  $("perspective").addEventListener(
    "opticsready",
    () => {
      if (proposal) endComparison();
    },
    { once: true },
  );
}
