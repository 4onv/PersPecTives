"use strict";
// Single-host installation book. Only explicit routes and public app assets are served.
const { createServer } = require("node:http");
const { DatabaseSync } = require("node:sqlite");
const { readFileSync, mkdirSync } = require("node:fs");
const { join, dirname } = require("node:path");
const { homedir } = require("node:os");
const { randomBytes, createHash, timingSafeEqual } = require("node:crypto");
const { study, analyse, Invalid, shape, report } = require("./analysis");
const MAX_BYTES = 8192;
const random = () => randomBytes(32).toString("base64url");
const digest = (t) => createHash("sha256").update(t).digest();
const now = () => new Date().toISOString();
class Issue extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function dbOpen(path) {
  if (path !== ":memory:")
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA busy_timeout=3500; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;",
  );
  const version = db.prepare("PRAGMA user_version").get().user_version;
  if (version > 1) throw Error("This database requires a newer server.");
  db.exec(
    "BEGIN IMMEDIATE;" +
      "CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,wing TEXT NOT NULL,bay INTEGER NOT NULL,head INTEGER NOT NULL,editor BLOB NOT NULL,reader BLOB) STRICT;" +
      "CREATE TABLE IF NOT EXISTS pages(book TEXT NOT NULL REFERENCES books(id),n INTEGER NOT NULL,at TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(book,n)) STRICT;" +
      "CREATE TRIGGER IF NOT EXISTS fixed_page BEFORE UPDATE ON pages BEGIN SELECT RAISE(ABORT,'Immutable'); END;" +
      "CREATE TRIGGER IF NOT EXISTS keep_history BEFORE DELETE ON pages BEGIN SELECT RAISE(ABORT,'Immutable'); END;" +
      "PRAGMA user_version=1;COMMIT;",
  );
  return db;
}
function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
function authorize(db, auth) {
  const m = /^Bearer PT1\.([a-f0-9]{24})\.([A-Za-z0-9_-]{43})$/.exec(
    auth || "",
  );
  const bad = () => new Issue(401, "Invalid or revoked book key.");
  if (!m) throw bad();
  const book = db.prepare("SELECT * FROM books WHERE id=?").get(m[1]);
  if (!book) throw bad();
  const hash = digest(m[2]);
  if (timingSafeEqual(hash, book.editor)) return { ...book, role: "editor" };
  if (book.reader && timingSafeEqual(hash, book.reader))
    return { ...book, role: "viewer" };
  throw bad();
}
function page(db, id, n) {
  const record = db
    .prepare("SELECT n,at,data FROM pages WHERE book=? AND n=?")
    .get(id, n);
  if (!record) throw new Issue(404, "Unknown revision.");
  return { ...record, data: JSON.parse(record.data) };
}
function present(db, book, n = book.head) {
  const { wing, bay, head, role } = book;
  const item = page(db, book.id, n);
  const history = db
    .prepare(
      "SELECT n,at,json_extract(data,'$.scene.base') base,json_array_length(data,'$.views') pins FROM pages WHERE book=? AND n<=? ORDER BY n DESC",
    )
    .all(book.id, head);
  return {
    wing,
    bay,
    head,
    role,
    sharing: !!book.reader,
    history,
    revision: item,
    results: analyse(item.data),
  };
}
function insert(db, id, n, data) {
  db.prepare("INSERT INTO pages(book,n,at,data) VALUES(?,?,?,?)").run(
    id,
    n,
    now(),
    JSON.stringify(data),
  );
}
async function payload(req) {
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
    throw new Issue(415, "Send JSON.");
  if (+req.headers["content-length"] > MAX_BYTES)
    throw new Issue(413, "Study too large.");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Issue(413, "Study too large.");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
  } catch {
    throw new Issue(400, "Invalid JSON.");
  }
}
function publicFiles() {
  const files = new Map();
  for (const f of [
    "style.css",
    "studio.css",
    "gallery.js",
    "app.js",
    "studies.js",
    "optics.js",
    "studio.js",
    "margin.js",
    "section.js",
    "book.css",
    "book.js",
    "Assets/PersPecTives.js",
    "Assets/PersPecTives.png",
  ]) {
    files.set("/" + f, [
      f.endsWith("png")
        ? "image/png"
        : f.endsWith("css")
          ? "text/css"
          : "text/javascript",
      readFileSync(join(__dirname, f)),
    ]);
  }
  const index = readFileSync(join(__dirname, "index.html"), "utf8")
    .replace('<html lang="en">', '<html lang="en" data-book="1">')
    .replace("</head>", '<link rel="stylesheet" href="book.css"></head>')
    .replace(
      "</body>",
      '<script src="section.js"></script><script src="book.js"></script></body>',
    );
  files.set("/", ["text/html", index]);
  files.set("/index.html", files.get("/"));
  return files;
}
function start({
  file = join(homedir(), ".perspectives", "studies.sqlite"),
  port = 4173,
} = {}) {
  const assets = publicFiles(),
    db = dbOpen(file);
  let since = Date.now(),
    count = 0,
    created = 0;
  const server = createServer(
    { maxHeaderSize: 8192, requestTimeout: 10000, headersTimeout: 8000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      );
      const send = (code, obj, type = "application/json", filename) => {
        if (filename)
          res.setHeader(
            "Content-Disposition",
            'attachment; filename="' + filename + '"',
          );
        res.writeHead(code, {
          "Content-Type":
            type + (type === "image/png" ? "" : "; charset=utf-8"),
        });
        res.end(type === "application/json" ? JSON.stringify(obj) : obj);
      };
      try {
        const path = req.url,
          method = req.method,
          host = "127.0.0.1:" + server.address().port;
        if (
          req.headers.host !== host ||
          (req.headers.origin && req.headers.origin !== "http://" + host) ||
          (req.headers["sec-fetch-site"] &&
            !["same-origin", "none"].includes(req.headers["sec-fetch-site"]))
        )
          throw new Issue(403, "Use the local server address.");
        if (assets.has(path) && method === "GET") {
          const [type, content] = assets.get(path);
          return send(200, content, type);
        }
        if (!path.startsWith("/api/"))
          throw new Issue(404, "Unknown resource.");
        if (Date.now() - since > 60000) {
          since = Date.now();
          created = count = 0;
        }
        if (++count > 1800)
          throw new Issue(429, "Too many requests. Wait one minute.");
        if (path === "/api/books" && method === "POST") {
          const b = await payload(req);
          shape(b, ["wing", "bay", "study"]);
          if (
            !["North", "East", "South", "West"].includes(b.wing) ||
            !Number.isInteger(b.bay) ||
            b.bay < 1 ||
            b.bay > 99
          )
            throw new Invalid("Select a gallery and a bay from 1 to 99.");
          const data = study(b.study);
          if (++created > 24)
            throw new Issue(429, "Creation limit. Wait one minute.");
          const id = randomBytes(12).toString("hex"),
            raw = random(),
            key = "PT1." + id + "." + raw;
          const result = transaction(db, () => {
            db.prepare(
              "INSERT INTO books(id,wing,bay,head,editor) VALUES(?,?,?,1,?)",
            ).run(id, b.wing, b.bay, digest(raw));
            insert(db, id, 1, data);
            return present(db, authorize(db, "Bearer " + key));
          });
          return send(201, { ...result, key });
        }
        const auth = req.headers.authorization;
        const b = authorize(db, auth);
        const match =
          /^\/api\/book\/revisions\/([1-9]\d{0,5})(?:\/(report|native|export))?$/.exec(
            path,
          );
        if (method === "GET" && (path === "/api/book" || match)) {
          const n = match ? +match[1] : b.head;
          if (n > b.head) throw new Issue(404, "Unknown revision.");
          res.setHeader("ETag", '"' + n + '"');
          const base = "PersPecTives-R" + n;
          if (!match?.[2]) return send(200, present(db, b, n));
          const item = page(db, b.id, n);
          if (match[2] === "report")
            return send(200, report(b, item), "text/html", base + ".html");
          if (match[2] === "native")
            return send(
              200,
              { version: 1, scene: item.data.scene },
              "application/json",
              base + "-study.json",
            );
          return send(
            200,
            {
              format: "installation/1",
              wing: b.wing,
              bay: b.bay,
              units: "cm",
              ...item,
              results: analyse(item.data),
            },
            "application/json",
            base + ".json",
          );
        }
        if (b.role !== "editor") throw new Issue(403, "This key is read-only.");
        if (
          path === "/api/book/reader" &&
          ["POST", "DELETE"].includes(method)
        ) {
          if (method === "POST") shape(await payload(req), []);
          const secret = method === "POST" ? random() : null;
          db.prepare("UPDATE books SET reader=? WHERE id=?").run(
            secret ? digest(secret) : null,
            b.id,
          );
          return send(200, {
            key: secret ? "PT1." + b.id + "." + secret : null,
          });
        }
        if (path === "/api/book/revisions" && method === "POST") {
          const data = study(await payload(req));
          const tag = req.headers["if-match"];
          if (!/^"[1-9]\d{0,5}"$/.test(tag || ""))
            throw new Issue(
              428,
              "Send the latest revision number with If-Match.",
            );
          const expected = Number(tag.slice(1, -1));
          const result = transaction(db, () => {
            const head = db
              .prepare("SELECT head FROM books WHERE id=?")
              .get(b.id).head;
            if (head !== expected)
              throw new Issue(
                412,
                "A newer revision exists. Your draft was kept.",
              );
            if (head >= 500)
              throw new Issue(409, "Book full. Start a new book.");
            const updated = db
              .prepare("UPDATE books SET head=head+1 WHERE id=? AND head=?")
              .run(b.id, head);
            if (updated.changes !== 1)
              throw new Issue(
                412,
                "A newer revision exists. Your draft was kept.",
              );
            insert(db, b.id, head + 1, data);
            return present(db, { ...b, head: head + 1 });
          });
          return send(201, result);
        }
        throw new Issue(404, "Unknown resource.");
      } catch (e) {
        const status =
          e instanceof Invalid ? 422 : e instanceof Issue ? e.status : 503;
        if (!res.headersSent)
          send(status, {
            error:
              status === 503
                ? "Storage unavailable. Check the book before retrying."
                : e.message,
          });
      }
    },
  );
  server.on("close", () => db.close());
  server.setTimeout(15000);
  server.listen(port, "127.0.0.1", () =>
    console.log(
      "Installation book available at http://127.0.0.1:" +
        server.address().port,
    ),
  );
  return server;
}
if (require.main === module) {
  process.umask(0o077);
  const server = start({
    file: process.env.STUDY_DB,
    port: Number(process.env.PORT ?? 4173),
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => server.close());
}
module.exports = { start };
