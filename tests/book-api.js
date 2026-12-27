"use strict";
// Integration tests through production HTTP handlers, with two server processes.
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, readdirSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { performance } = require("node:perf_hooks");
const { DatabaseSync } = require("node:sqlite");
const { createHash } = require("node:crypto");
const root = join(__dirname, "..");
const fixture = JSON.parse(
  readFileSync(join(root, "native/narrow-divider.json")),
);
const folder = mkdtempSync(join(tmpdir(), "perspectives-book-"));
const file = join(folder, "check.sqlite"),
  running = new Set();
async function start() {
  const proc = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: { ...process.env, PORT: "0", STUDY_DB: file },
    stdio: ["ignore", "pipe", "inherit"],
  });
  running.add(proc);
  const [line] = await Promise.race([
    once(proc.stdout, "data"),
    once(proc, "exit").then(() => {
      throw Error("Child exited");
    }),
  ]);
  const url = /http:\/\/127.0.0.1:\d+/.exec(String(line))[0];
  return {
    url,
    stop: async () => {
      const stopped = once(proc, "exit");
      proc.kill("SIGTERM");
      await stopped;
      running.delete(proc);
    },
  };
}
async function call(
  server,
  path,
  status,
  { key, body, method = body ? "POST" : "GET", n, headers = {} } = {},
) {
  const out = await fetch(server.url + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { Authorization: "Bearer " + key } : {}),
      ...(n ? { "If-Match": '"' + n + '"' } : {}),
      ...headers,
    },
    body: body
      ? typeof body === "string"
        ? body
        : JSON.stringify(body)
      : undefined,
    signal: AbortSignal.timeout(8000),
  });
  const txt = await out.text();
  assert(
    [status].flat().includes(out.status),
    path + " expected " + status + " got " + out.status,
  );
  assert.equal(out.headers.get("cache-control"), "no-store");
  if (key) assert(!txt.includes(key));
  if (!out.headers.get("content-type").includes("json")) return txt;
  return { ...JSON.parse(txt), code: out.status };
}
const post = "/api/books",
  get = "/api/book",
  save = get + "/revisions",
  share = get + "/reader";
const study = {
  scene: fixture.scene,
  views: [{ eye: 95, x: 0, distance: 180 }],
  allowanceMm: 5,
};
function newBook(wing = "North") {
  return { wing, bay: 12, study };
}
async function main() {
  let server = await start();
  const other = await start();
  await call(server, "/server.js", 404);
  await call(server, "/study.sqlite", 404);
  await call(server, get, 401);
  await call(server, get + "?debug=true", 401);
  await call(server, post, 403, {
    body: newBook(),
    headers: { Origin: "https://elsewhere.invalid" },
  });
  await call(server, post, 413, { body: "a".repeat(8193) });
  await call(server, post, 415, {
    body: "{}",
    headers: { "Content-Type": "text/plain" },
  });
  await call(server, post, 400, { body: "{" });
  await call(server, post, 422, { body: newBook("Outside") });
  const created = await call(server, post, 201, { body: newBook() });
  const key = created.key;
  assert.match(key, /^PT1\.[0-9a-f]{24}\.[A-Za-z0-9_-]{43}$/);
  assert.equal(created.head, 1);
  assert.equal(created.results.active.visible, 76.7);
  assert.equal(created.results.samples[0].visible, 100);
  assert.equal(created.results.active.hiddenCm2, 1120);
  assert.equal(created.results.lineLift, 15);
  assert.equal(created.results.allowanceLift, 20);
  const different = await call(server, post, 201, { body: newBook("West") });
  assert.notEqual(key, different.key);
  await call(server, get, 401, {
    key:
      key.split(".").slice(0, 2).join(".") + "." + different.key.split(".")[2],
  });
  await call(server, save, 428, { key, body: study });
  const view = (await call(server, share, 200, { key, body: {} })).key;
  assert.equal((await call(other, get, 200, { key: view })).role, "viewer");
  await call(server, save, 403, { key: view, n: 1, body: study });
  await call(server, share, 403, { key: view, body: {} });
  await call(server, share, 403, { key: view, method: "DELETE" });
  const read2 = (await call(server, share, 200, { key, body: {} })).key;
  await call(other, get, 401, { key: view });
  const bad = [
    { results: { visible: 100 } },
    { scene: { ...study.scene, eye: 94.2 } },
    { scene: { ...study.scene, eye: true } },
    { scene: { ...study.scene, boxes: [] } },
    { scene: { ...study.scene, boxes: [null] } },
    { views: [{ ...study.views[0], label: "x" }] },
    { views: [...study.views, ...study.views] },
    { views: Array(9).fill(study.views[0]) },
    { views: [{ ...study.views[0], distance: 179 }] },
    { allowanceMm: -1 },
    { allowanceMm: 5.01 },
    { allowanceMm: 21 },
    { camera: "omitted" },
  ];
  for (const extras of bad)
    await call(server, save, 422, { key, body: { ...study, ...extras }, n: 1 });
  assert.equal((await call(server, get, 200, { key })).head, 1);
  const writes = await Promise.all(
    Array.from({ length: 16 }, (_, i) =>
      call(i % 2 ? server : other, save, [201, 412], {
        key,
        n: 1,
        body: { ...study, scene: { ...study.scene, base: 132 + i } },
      }),
    ),
  );
  assert.equal(writes.filter((r) => r.code === 201).length, 1);
  assert.equal((await call(server, get, 200, { key: different.key })).head, 1);
  await call(other, save + "/2", 404, { key: different.key });
  const expected = writes.find((r) => r.code === 201);
  const old = await call(other, save + "/1", 200, { key: read2 });
  assert.equal(old.head, 2);
  assert.equal(old.revision.data.scene.base, 117);
  const native = await call(other, save + "/1/native", 200, { key: read2 });
  delete native.code;
  assert.deepEqual(native, fixture);
  const archive = await call(other, save + "/1/export", 200, { key: read2 });
  assert.equal(archive.format, "installation/1");
  assert.equal(archive.results.active.visible, 76.7);
  const html = await call(other, save + "/1/report", 200, { key: read2 });
  assert(!/<script|PT1\.|https?:/i.test(html));
  assert.match(html, /76\.7%/);
  assert.match(html, /Required lift 20 cm/);
  await call(server, share, 200, { key, method: "DELETE" });
  await call(other, save + "/1/report", 401, { key: read2 });
  await other.stop();
  await server.stop();
  for (const name of readdirSync(folder)) {
    const bytes = readFileSync(join(folder, name));
    for (const k of [key, read2, view, different.key])
      assert(!bytes.includes(k.split(".")[2]));
  }
  const db = new DatabaseSync(file);
  assert.throws(() => db.exec("UPDATE pages SET at='x'"), /Immutable/);
  assert.throws(() => db.exec("DELETE FROM pages"), /Immutable/);
  assert.equal(
    db.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  const stored = db
    .prepare("SELECT editor FROM books WHERE wing='North'")
    .get();
  assert.deepEqual(
    Buffer.from(stored.editor),
    createHash("sha256").update(key.split(".")[2]).digest(),
  );
  db.close();
  server = await start();
  const restored = await call(server, get, 200, { key });
  assert.deepEqual(restored.revision, expected.revision);
  assert.equal(restored.history.length, 2);
  assert.equal(restored.sharing, false);
  await call(server, get, 401, { key: read2 });
  console.log(
    "Two processes, 16 concurrent edits: 1 committed, 15 stale; immutable history, reopen, authorization, privacy and bad inputs passed.",
  );
  const latencies = { read: [], write: [], report: [] };
  for (let i = 0; i < 65; i++) {
    const body = structuredClone(study);
    body.scene.base = 117 + (i % 25);
    body.views = Array.from({ length: 8 }, (_, index) => ({
      distance: 180 + index * 20,
      eye: 80 + index * 10,
      x: index * 20 - 80,
    }));
    body.scene.boxes.push({ x: 10, width: 17, near: 43, depth: 30, top: 100 });
    let t = performance.now();
    const doc = await call(server, save, 201, { key, body, n: i + 2 });
    let n = doc.head;
    if (i >= 5) latencies.write.push(performance.now() - t);
    t = performance.now();
    await call(server, get, 200, { key });
    if (i >= 5) latencies.read.push(performance.now() - t);
    t = performance.now();
    await call(server, save + "/" + n + "/report", 200, { key });
    if (i >= 5) latencies.report.push(performance.now() - t);
  }
  for (const [label, ms] of Object.entries(latencies)) {
    ms.sort((a, b) => a - b);
    console.log(
      label,
      ms.length,
      "samples, median/p95 ms",
      ((ms[29] + ms[30]) / 2).toFixed(2),
      ms[56].toFixed(2),
    );
  }
  await server.stop();
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    for (const child of running) child.kill();
  });
