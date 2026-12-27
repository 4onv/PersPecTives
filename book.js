"use strict";
(() => {
  // The loopback server injects this file. Opening index.html directly stays offline.
  if (!document.documentElement.dataset.book) return;
  const main = document.querySelector("main");
  main.insertAdjacentHTML(
    "afterbegin",
    `
    <div id="bookbar">
      <button id="bookOpen"><span class="binding" aria-hidden="true"></span> Installation book</button>
      <span id="bookState" role="status" aria-atomic="true"></span>
      <button id="pinView">+ Pin view</button><button id="saveRevision">Save revision</button>
    </div>`,
  );
  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <dialog id="book" aria-labelledby="bookTitle">
      <div class="spine"><small>PersPecTives &nbsp;/&nbsp; Installation book</small><button id="bookClose">Close ×</button></div>
      <p id="bookMessage" role="status" hidden></p>
      <div class="spread">
        <div class="drawing">
          <h3 id="bookTitle">Room section</h3>
          <div id="sectionTitle"></div>
          <div id="plateDrawing"></div>
          <div id="plateLegend"></div>
          <div id="signature"></div>
          <div id="printouts" hidden>
            <strong id="exportScope"></strong><button id="printPage">Print report ↓</button>
            <button id="exportPage">Revision JSON ↓</button>
            <button id="nativePage">Lens study ↓</button>
            <p>Downloads exclude your working changes. Lens study contains one scene for manual import.</p>
          </div>
        </div>
        <div class="sheets">
          <div id="newPage">
            <small>New installation</small>
            <p>Save this layout, measurements and pinned viewpoints on this computer. Use a private book key to return.</p>
            <form id="createForm"><div class="bayRow">
              <label>Gallery<select id="wing"><option>North</option><option>East</option><option>South</option><option>West</option></select></label>
              <label>Bay<input type="number" id="bay" value="1" min="1" max="99" step="1" required></label>
            </div><button class="primary" id="createBook">Bind first revision</button></form>
            <form id="keyForm">
              <label>Open a saved book<input id="entryKey" type="password" placeholder="Paste book key" maxlength="80" autocomplete="off" spellcheck="false" required></label>
              <button class="outline" id="unlock">Open with key</button>
              <p>Opening replaces this working layout. Export any changes you want to keep first.</p>
            </form>
          </div>
          <div id="bound" hidden>
            <div class="sheetLabel"><label for="sheets">Saved revision for export</label><button id="refresh">Check latest ↻</button></div>
            <select id="sheets"></select>
            <div id="comparisonFacts"></div>
            <button class="outline" id="loadPage"></button>
            <div id="collision" hidden>
              <p>The book changed. Your working layout is still here. Compare it to the new revision before saving.</p>
              <button id="reviewLatest" class="primary">Compare with latest</button>
              <button id="keepDraft" class="primary" hidden></button>
            </div>
          </div>
          <div id="allowance">
            <label for="millimetres">Working gap target at plinth</label>
            <select id="millimetres"><option value="0">Strict line of sight only</option><option value="2">At least 2 mm</option><option value="5" selected>At least 5 mm</option><option value="10">At least 10 mm</option><option value="20">At least 20 mm</option></select>
            <p id="toleranceNote">Checked across the active and pinned distances when saved. Includes no allowance for lateral error.</p>
            <button id="fit" class="outline" hidden></button>
          </div>
          <div id="views">
            <div class="sheetLabel"><b id="pinTitle">Pinned viewpoints</b><button id="addPoint">Pin current</button></div>
            <div id="viewList"></div>
          </div>
          <div id="saveArea" hidden><button class="primary" id="commitPage">Save revision</button></div>
          <div id="permissions" hidden>
            <details id="keyTools"><summary>Access &amp; sharing</summary>
              <p id="accessNote"></p>
              <div class="keyLine">
                <input type="password" id="privateKey" readonly autocomplete="off" aria-label="Current book key">
                <button id="showKey">Show</button><button id="copyKey">Copy</button>
              </div>
              <div id="editorKeys">
                <div class="keyLine"><button id="issue"></button><button id="revoke">Revoke viewer</button></div>
                <div id="shareLine" hidden><label>Read-only key<input id="readerKey" type="password" readonly autocomplete="off"></label><button id="copyReader">Copy viewer key</button></div>
              </div>
            </details>
            <button id="lock">Leave book</button>
          </div>
        </div>
      </div>
    </dialog>`,
  );
  const dlg = $("book");
  let key = "",
    pins = [],
    active = null,
    selected = null,
    conflict = false,
    reviewed = false,
    busy = false;
  workingPins = () => pins;
  let failed = "";
  function chooseAllowance(mm) {
    const sel = $("millimetres");
    if (![...sel.options].some((o) => +o.value === mm))
      sel.add(new Option("At least " + mm + " mm", mm));
    sel.value = mm;
    $("gapTarget").value = mm;
  }
  document.addEventListener("gapchange", () => {
    chooseAllowance(+$("gapTarget").value);
    bar();
  });
  const scene = () => copy(s);
  const draft = () => ({
    scene: scene(),
    views: copy(pins),
    allowanceMm: +$("millimetres").value,
  });
  const point = () => ({ x: s.x, eye: s.eye, distance: s.distance });
  const canonical = (obj) =>
    JSON.stringify(obj, (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    );
  const same = (a, b) => canonical(a) === canonical(b);
  const dirty = () => active && !same(draft(), active.revision.data);
  const editable = () => !active || active.role === "editor";
  const fmt = (p) =>
    p.eye +
    " high · " +
    (p.x > 0 ? "+" : "") +
    p.x +
    " across · " +
    p.distance +
    " back";
  function announce(msg = "") {
    $("bookMessage").hidden = !msg;
    $("bookMessage").textContent = msg;
    if (msg && dlg.open) dlg.scrollTop = 0;
  }
  function bar() {
    const name = active
      ? active.wing +
        " · " +
        String(active.bay).padStart(2, "0") +
        " / R" +
        active.head
      : "Installation book";
    $("bookOpen").lastChild.textContent = " " + name;
    const label = !active
      ? "Local server · draft"
      : conflict
        ? "Conflict · draft kept"
        : !editable()
          ? "Viewer · R" + active.head + (dirty() ? " · exploring" : "")
          : dirty()
            ? "Draft · latest R" + active.head
            : "Saved · R" + active.head;
    const status = failed || label;
    if ($("bookState").textContent !== status)
      $("bookState").textContent = status;
    $("bookState").classList.toggle(
      "changed",
      !!failed || conflict || !!dirty(),
    );
    $("bookOpen").setAttribute("aria-describedby", "bookState");
    $("gapTarget").disabled = !editable();
    $("pinView").textContent = pins.some((p) => same(p, point()))
      ? "Pinned ✓"
      : "+ Pin view";
    $("pinView").hidden = !editable();
    $("pinView").disabled =
      pins.some((p) => same(p, point())) || pins.length >= 8;
    $("saveRevision").textContent = active
      ? editable()
        ? "Save R" + (active.head + 1)
        : "View book"
      : "Save layout";
    $("saveRevision").disabled =
      !!active && editable() && !dirty() && !conflict;
  }
  function setPins() {
    const past = selected && active && selected.n !== active.head;
    const list = past ? selected.data.views : pins;
    $("pinTitle").textContent =
      (past ? "Saved" : "Working") + " views · " + list.length + "/8";
    $("addPoint").hidden = !!past || !editable();
    $("addPoint").disabled =
      list.length >= 8 || list.some((p) => same(p, point()));
    const container = $("viewList");
    container.replaceChildren();
    if (!list.length)
      container.textContent =
        "Pin a position to check it again after changing the layout.";
    list.forEach((p, i) => {
      const row = document.createElement("div");
      const btn = document.createElement("button");
      const result = measureScene({
        ...(past ? selected.data.scene : s),
        ...p,
      });
      btn.innerHTML =
        "<b>P" +
        (i + 1) +
        "</b><span>" +
        fmt(p) +
        " cm</span><strong>" +
        Mount.surface(result.visible, result.area).replace("<", "&lt;") +
        "</strong>";
      btn.title = past
        ? "Load saved layout and view"
        : "Use this viewpoint on the working layout";
      btn.onclick = () => {
        if (past && !loadRevision(true)) return;
        edit(() => {
          Object.assign(s, p);
          mode = "visitor";
          pin = true;
        });
        close();
      };
      row.append(btn);
      if (!past && editable()) {
        const drop = document.createElement("button");
        drop.setAttribute("aria-label", "Remove viewpoint " + (i + 1));
        drop.textContent = "×";
        drop.onclick = () => {
          pins.splice(i, 1);
          paint();
          $("addPoint").focus();
        };
        row.append(drop);
      }
      container.append(row);
    });
  }
  function plate() {
    const p = selected?.data.scene ?? s;
    const m = selected?.results?.active ?? {
      blocked: measureScene(p).blocked(-4, p.base + 13),
      visible: measureScene(p).visible,
    };
    const title = active
      ? active.wing + " gallery · " + String(active.bay).padStart(2, "0")
      : "Room section";
    $("bookTitle").textContent = title;
    $("sectionTitle").textContent =
      (selected
        ? "R" + selected.n + " / Server calculation"
        : "Draft / Local calculation") + " · Sightline to canoe";
    $("plateDrawing").innerHTML = sectionPlate(p, m);
    $("plateLegend").innerHTML =
      "<span>" +
      Mount.surface(m.visible, m.hiddenCm2 ?? measureScene(p).area).replace(
        "<",
        "&lt;",
      ) +
      " in view</span><span>" +
      (m.blocked ? "Canoe hidden" : "Canoe visible") +
      "</span>";
    $("signature").textContent =
      "Print bottom " +
      p.base +
      " cm · Eye " +
      p.eye +
      " cm · x " +
      p.x +
      " cm · Wall " +
      p.distance +
      " cm";
    if (!selected) return;
    const a = selected.results,
      now = measureScene(s);
    const saved = selected.data.scene;
    const current = workingPlan().current;
    $("exportScope").textContent =
      "Exports · saved R" +
      selected.n +
      " · " +
      saved.base +
      " cm mount" +
      (same(draft(), selected.data) ? "" : " · differs from working");
    $("printPage").textContent = "R" + selected.n + " report ↓";
    const rows = [
      ["Print bottom", saved.base + " cm", s.base + " cm"],
      ["Eye height", saved.eye + " cm", s.eye + " cm"],
      ["Offset", saved.x + " cm", s.x + " cm"],
      ["Wall distance", saved.distance + " cm", s.distance + " cm"],
      [
        "Surface in view",
        Mount.surface(m.visible, m.hiddenCm2).replace("<", "&lt;"),
        Mount.surface(now.visible, now.area).replace("<", "&lt;"),
      ],
      [
        "Target gap",
        selected.data.allowanceMm + " mm",
        $("millimetres").value + " mm",
      ],
      [
        "Tightest gap",
        a.critical
          ? Mount.gapText(a.critical.gap, selected.data.allowanceMm)
          : "Outside",
        current
          ? Mount.gapText(current.num / current.den, +$("millimetres").value)
          : "Outside",
      ],
      ["Plinths", saved.boxes.length, s.boxes.length],
    ];
    const facts = $("comparisonFacts");
    facts.innerHTML = table(
      "Revision " + selected.n + " compared with the working layout",
      ["Dimension", "R" + selected.n, "Working"],
      rows,
    );

    const allowance = selected.data.allowanceMm;
    const critical = a.critical;
    const extra = a.allowanceLift;
    $("toleranceNote").textContent =
      "R" +
      selected.n +
      " · " +
      (critical
        ? "Tightest gap " +
          Mount.gapText(critical.gap, allowance) +
          " at " +
          Mount.location(critical) +
          ". "
        : "No lateral overlap. ") +
      (extra === null
        ? "The mount cannot provide " + allowance + " mm."
        : extra
          ? "Lift " +
            extra +
            " cm for " +
            allowance +
            " mm across all saved lines."
          : "All saved lines meet the " + allowance + " mm target.") +
      (allowance !== +$("millimetres").value
        ? " This calculation uses the saved target. The gallery previews the working one."
        : "");
    $("fit").hidden = !editable() || !extra || !same(draft(), selected.data);
    $("fit").textContent =
      "Preview " + (saved.base + (extra || 0)) + " cm mount";
    facts.insertAdjacentHTML(
      "beforeend",
      "<p>R" +
        selected.n +
        " · " +
        (a.lineLift === null
          ? "Mount limit exceeded"
          : a.lineLift
            ? "Raise " + a.lineLift + " cm to clear all saved lines."
            : "All saved lines clear.") +
        " Nominal geometry only." +
        "</p>",
    );
    $("loadPage").textContent = "Use R" + selected.n + " as working layout";
    $("loadPage").disabled = same(draft(), selected.data);
  }
  function paint() {
    bar();
    updateBench();
    $("newPage").hidden = !!active;
    $("millimetres").disabled = !editable();
    if (!active) {
      $("toleranceNote").textContent =
        "Checked across active and pinned distances on save. Covers vertical clearance only.";
      $("fit").hidden = true;
    }
    $("bound").hidden =
      $("permissions").hidden =
      $("printouts").hidden =
        !active;
    $("saveArea").hidden = !active || !editable() || conflict;
    $("collision").hidden = !conflict;
    $("reviewLatest").hidden = reviewed;
    $("keepDraft").hidden = !reviewed;
    if (active) {
      $("sheets").replaceChildren(
        ...active.history.map(
          (item) =>
            new Option(
              "R" +
                item.n +
                " · " +
                item.base +
                " cm · " +
                item.pins +
                (item.pins === 1 ? " pin · " : " pins · ") +
                item.at.slice(5, 16).replace("T", " ") +
                " UTC",
              item.n,
            ),
        ),
      );
      $("sheets").value = selected.n;
      $("commitPage").disabled = !dirty();
      $("commitPage").textContent = dirty()
        ? "Save working layout as R" + (active.head + 1)
        : "R" + active.head + " saved";
      $("keepDraft").textContent = "Append my draft as R" + (active.head + 1);
      $("editorKeys").hidden = !editable();
      $("issue").textContent = active.sharing
        ? "Replace viewer key"
        : "Issue viewer key";
      $("revoke").disabled = !active.sharing;
      $("accessNote").textContent =
        (editable()
          ? "Editor key · can save and manage sharing."
          : "Viewer key · can inspect and export.") +
        " Copy privately before closing this tab. Keys live in memory only.";
      $("privateKey").value = key;
    }
    plate();
    setPins();
  }
  function show() {
    stopDwell();
    endComparison();
    announce();
    paint();
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  function close() {
    dlg.close();
  }
  function mask() {
    $("readerKey").type = $("privateKey").type = "password";
    $("showKey").textContent = "Show";
    $("entryKey").value = "";
  }
  dlg.addEventListener("close", () => {
    mask();
    $("keyTools").open = false;
  });
  dlg.addEventListener("cancel", (e) => {
    if (busy) e.preventDefault();
  });
  $("bookClose").onclick = close;
  $("bookOpen").onclick = show;
  document.addEventListener("studychange", bar);
  const add = () => {
    if (!editable() || pins.length >= 8 || pins.some((p) => same(p, point())))
      return;
    pins.push(point());
    endComparison();
    bar();
    if (dlg.open) paint();
  };
  $("addPoint").onclick = $("pinView").onclick = add;
  $("millimetres").onchange = () => {
    chooseAllowance(+$("millimetres").value);
    paint();
  };
  $("fit").onclick = () => {
    if (
      !selected ||
      !same(draft(), selected.data) ||
      !selected.results.allowanceLift
    )
      return;
    close();
    previewChange();
    $("scene").scrollIntoView({ block: "center" });
  };
  function restore(data) {
    pins = copy(data.views);
    chooseAllowance(data.allowanceMm ?? 5);
    historyStack = [];
    s = copy(data.scene);
    mode = "visitor";
    pin = true;
    render();
  }
  function loadRevision(alsoPoint = false) {
    if (
      dirty() &&
      !confirm("Replace your unsaved working changes with R" + selected.n + "?")
    )
      return false;
    restore(selected.data);
    selected = { ...active.revision, results: active.results };
    reviewed = conflict = false;
    if (!alsoPoint) close();
    return true;
  }
  $("loadPage").onclick = () => loadRevision();
  async function request(
    path,
    { method = "GET", body, tag, token = key, download } = {},
  ) {
    const headers = {};
    if (token) headers.Authorization = "Bearer " + token;
    if (body) headers["Content-Type"] = "application/json";
    if (tag) headers["If-Match"] = '"' + tag + '"';
    const res = await fetch("/api/" + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    failed =
      res.status === 401 && active
        ? "Key rejected · local view"
        : res.status >= 500
          ? "Storage error · check latest"
          : "";
    if (!res.ok) {
      const msg = await res.json();
      if (res.status === 412) {
        conflict = true;
        reviewed = false;
      }
      throw new Error(
        msg.error || "The server could not complete this action.",
      );
    }
    if (download) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await res.blob());
      link.download = download;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 15000);
      return;
    }
    return res.json();
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    dlg.inert = true;
    try {
      await fn();
    } catch (e) {
      if (e.name === "TypeError" || e.name === "TimeoutError")
        failed = "Offline · local copy";
      paint();
      announce(
        e.name === "TypeError" || e.name === "TimeoutError"
          ? "Server unreachable. Your working layout is here. Check latest before retrying."
          : e.message,
      );
    } finally {
      busy = false;
      dlg.inert = false;
      bar();
    }
  }
  function accept(doc) {
    active = doc;
    selected = { ...doc.revision, results: doc.results };
    conflict = reviewed = false;
  }
  $("createForm").onsubmit = (e) => {
    e.preventDefault();
    run(async () => {
      const doc = await request("books", {
        method: "POST",
        token: "",
        body: { wing: $("wing").value, bay: +$("bay").value, study: draft() },
      });
      key = doc.key;
      delete doc.key;
      accept(doc);
      paint();
      $("keyTools").open = true;
      announce(
        "Revision 1 saved. Copy your editor key below. It cannot be recovered after closing or reloading this page.",
      );
      $("keyTools").scrollIntoView({ block: "nearest" });
    });
  };
  $("keyForm").onsubmit = (e) => {
    e.preventDefault();
    const token = $("entryKey").value.trim();
    if (!/^PT1\.[a-f0-9]{24}\.[\w-]{43}$/.test(token)) {
      announce("Paste the complete key for this server.");
      return;
    }
    run(async () => {
      const doc = await request("book", { token });
      key = token;
      accept(doc);
      restore(doc.revision.data);
      paint();
      close();
    });
  };
  async function save() {
    const doc = await request("book/revisions", {
      method: "POST",
      tag: active.head,
      body: draft(),
    });
    accept(doc);
    paint();
    announce(
      "Saved R" + doc.head + " and recomputed all measurements on the server.",
    );
  }
  $("saveRevision").onclick = () => {
    show();
    if (active && editable() && !conflict && dirty()) run(save);
  };
  $("commitPage").onclick = $("keepDraft").onclick = () => run(save);
  const refresh = () =>
    run(async () => {
      const before = active.head,
        changed = dirty(),
        unresolved = conflict;
      const doc = await request("book");
      accept(doc);
      if (doc.head !== before && !changed) restore(doc.revision.data);
      if (
        changed &&
        (unresolved || doc.head !== before) &&
        !same(draft(), doc.revision.data)
      )
        conflict = reviewed = true;
      paint();
      announce(
        "Latest saved layout is R" +
          doc.head +
          ". " +
          (conflict ? "Compare the measurements below." : ""),
      );
    });
  $("refresh").onclick = $("reviewLatest").onclick = refresh;
  $("sheets").onchange = () =>
    run(async () => {
      const doc = await request("book/revisions/" + $("sheets").value);
      selected = { ...doc.revision, results: doc.results };
      paint();
      announce(
        "Reviewing R" + selected.n + ". Your working layout has not changed.",
      );
    });
  for (const [button, type, ext] of [
    ["nativePage", "native", "-study.json"],
    ["printPage", "report", ".html"],
    ["exportPage", "export", ".json"],
  ]) {
    $(button).onclick = () =>
      run(async () => {
        await request("book/revisions/" + selected.n + "/" + type, {
          download: "PersPecTives-R" + selected.n + ext,
        });
        announce("Exported saved R" + selected.n + ". No keys included.");
      });
  }
  $("showKey").onclick = () => {
    $("privateKey").type =
      $("privateKey").type === "text" ? "password" : "text";
    $("showKey").textContent =
      $("privateKey").type === "password" ? "Show" : "Hide";
  };
  function copySecret(field) {
    const el = $(field);
    const manual = () => {
      el.type = "text";
      el.select();
      announce("Clipboard unavailable. Copy the selected key manually.");
    };
    if (!navigator.clipboard) return manual();
    navigator.clipboard
      .writeText(el.value)
      .then(() => announce("Copied. Store this key privately."), manual);
  }
  $("copyKey").onclick = () => copySecret("privateKey");
  $("copyReader").onclick = () => copySecret("readerKey");
  function share(on) {
    if (active.sharing && !confirm("Invalidate the previous viewing key?"))
      return;
    run(async () => {
      const r = await request(
        "book/reader",
        on ? { method: "POST", body: {} } : { method: "DELETE" },
      );
      $("readerKey").type = "password";
      $("readerKey").value = r.key || "";
      $("shareLine").hidden = !r.key;
      active.sharing = !!r.key;
      paint();
      announce(
        r.key
          ? "Viewer key created. Copy it below for a collaborator on this server."
          : "Viewer access revoked.",
      );
    });
  }
  $("issue").onclick = () => share(true);
  $("revoke").onclick = () => share(false);
  $("lock").onclick = () => {
    if (
      !confirm(
        "Leave this book and clear this tab’s working copy? You will need its key to return.",
      )
    )
      return;
    key = "";
    failed = "";
    pins = [];
    active = selected = null;
    reviewed = conflict = false;
    mask();
    $("privateKey").value = $("readerKey").value = "";
    $("sheets").replaceChildren();
    $("comparisonFacts").replaceChildren();
    $("millimetres").value = "5";
    $("shareLine").hidden = true;
    $("keyTools").open = false;
    restore({ scene: installations[2][1], views: [] });
    show();
  };
  window.addEventListener("beforeunload", (e) => {
    if (active) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  $("report").textContent =
    "Working report covers this layout at its active distance. Export saved revisions and pinned lines from the installation book.";
  restore({ scene: installations[2][1], views: [] });
  bar();
})();
