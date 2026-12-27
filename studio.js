"use strict";
let proposal = null;
function endComparison() {
  proposal = null;
  document.body.classList.remove("reviewing");
  $("result").hidden = false;
  $("reviewStats").hidden = true;
  $("review").hidden = $("comparison").hidden = true;
  $("tryChange").hidden = false;
}
function studioReadout(m, grid, count) {
  if (tour) return;
  if (proposal && (mode !== "visitor" || proposal.source !== JSON.stringify(s)))
    endComparison();
  const low = Math.min(95, s.eye),
    lowest = viewAt(s, s.x, low);
  const lift = corridorLift(s);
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
  $("pathAlert").classList.toggle("warning", gaps.length > 0);
  $("exception").textContent = conflict
    ? "All 15 samples pass. The path fails."
    : gaps.length
      ? count + "/15 samples clear. The path fails."
      : "Full 240 cm path clear at " + low + " cm and above.";
  $("extent").textContent = point.blocked.length
    ? "Canoe hidden from " +
      intervals(point.blocked) +
      " cm at this eye height."
    : gaps.length
      ? "Print obstructed from " +
        intervals(gaps) +
        " cm at " +
        low +
        " cm eye height."
      : "At " + s.distance + " cm from the wall. Check physical clearances.";
  $("matrixNote").hidden = !conflict;
  $("matrixNote").textContent = conflict
    ? "The path fails between checks. At " +
      low +
      " cm, the print is obstructed from " +
      intervals(gaps) +
      " cm."
    : "";
  document.querySelector(".matrix").classList.toggle("exception", conflict);
  const trial = $("tryChange");
  trial.disabled = lift === 0 || lift === null;
  trial.textContent =
    lift === null
      ? "Mount limit"
      : lift === 0
        ? "Line clear"
        : "Preview +" + lift + " cm";
  if (!proposal)
    trial.setAttribute(
      "aria-label",
      lift
        ? "Preview a " + lift + " centimetre lift across the full viewing line"
        : trial.textContent,
    );
  document.dispatchEvent(new Event("studychange"));
}
function setSplit() {
  const value = +$("reveal").value;
  $("comparison").style.setProperty("--split", 100 - value + "%");
  $("reveal").setAttribute("aria-valuetext", value + " percent proposed view");
}
function previewChange(requested, mm) {
  const lift = Number.isInteger(requested) ? requested : corridorLift(s);
  if (!lift) return;
  stopDwell();
  mode = "visitor";
  render();
  const next = { ...copy(s), base: s.base + lift },
    m = measureScene(next);
  proposal = { source: JSON.stringify(s), next };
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
  $("reviewStats").textContent = mm
    ? mm + " mm target"
    : $("score").textContent + " → " + m.visible + "%";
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
      m.visible +
      " percent. Use arrow keys to compare.",
  );
  document.body.classList.add("reviewing");
  $("reveal").focus({ preventScroll: true });
}
function wireStudio() {
  $("reveal").oninput = setSplit;
  $("tryChange").onclick = previewChange;
  $("dismiss").onclick = () => {
    endComparison();
    $("tryChange").focus({ preventScroll: true });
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
