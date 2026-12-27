# Installation book

A curator can pin a set of viewer positions, change an installation and compare revisions against exactly those positions. Each saved page contains the active eye, one or two measured obstacles, the print height, up to eight pinned positions and a vertical allowance. Artwork size is fixed at 80 × 60 cm. The server stores dimensions and recomputes the scores. Nobody needs to upload a room image or identify a visitor.

## Run locally

Use Node.js 24 with built-in `node:sqlite`. Run `node server.js` from the repository root. Open the printed address, normally **http://127.0.0.1:4173/**. This is a single-computer service. Use the numeric loopback address. A second browser profile on this computer can join using a key. No hosting, LAN service, tunnel, account or external API is provided.

- **Start** by selecting a layout and measuring the wall and plinths under Adjust gallery dimensions. Use the artwork centre at floor level as the origin. Use the visitor's perpendicular distance from the wall. Positive x points to the right facing the wall. The installation book's section drawing uses the oblique distance from the canoe's wall position to the active eye in plan. These distances differ when the eye moves sideways.
- **Pin view** keeps the current x, eye height and wall distance in the working copy. Change a plinth, then click a pin to recall just that point. The same pinned position can test several layouts. Remove it with the labelled × button. Saving snapshots the complete working copy.
- **Save layout** creates a book with a gallery direction and bay number. Record the editor key privately. Neither the server nor the page can recover a forgotten key. Closing or reloading a tab clears the app's in-memory copy. To reopen, choose Installation book and paste the key. Multiple books can have the same display label, each with its own key.
- **Check latest** loads a newer page when there is no local edit. If another editor saved first, the app keeps your draft. Compare the current measurements to the newer revision. Either load the saved version or deliberately append your draft after review. Appending is a whole-layout decision. There is no per-field merge. Loading a saved page replaces the working scene and clears its local undo stack. Earlier saved pages stay available.
- **Preview** compares two visitor views using a draggable split. Left is the existing print, right is the proposal. Keyboard users can focus the split, use arrows, Home or End and then choose Apply or Cancel. Escape dismisses the preview. The primary preview checks every working distance, including pins, against the Gap selector. A secondary Nominal link appears only when a smaller positive lift would give strictly positive clearance. Changing the eye, gap or pins invalidates the preview. All preview and draft calculations run locally. Saving rechecks measurements on the server.
- **Read the status** beside the book name. Draft changes are local. Saved refers to the last confirmed revision. Check latest to detect remote edits. An offline warning follows a failed request. There is no background connectivity test. The report selector can inspect an older revision without changing the working layout. Its export heading names the source revision and indicates a mismatch with the draft.
- **Export** the selected saved page as a printable HTML report, a JSON revision with results, or one version 1 scene for manual Lens Studio transfer. No export contains access keys. To reopen a single scene in the offline app use the Lens study JSON. The larger revision JSON is an engineering record, not a restore format for the full database. The footer’s Working report uses just the active viewing distance and the draft target. Save study stores one scene and computed reference values. To preserve pins and the chosen allowance, save a book revision. Immutable input data is stored in SQLite. Reports are regenerated on demand, so retain the report and software revision to reproduce a particular rendering.

## Why the minimum lift can be too small

At each depth z, take t = z/D, with D the wall distance. The bottom of the print spans x in [−40,40], and the full eye line spans [−120,120]. Linear interpolation gives a horizontal interval [−40−80t,40+80t]. Intersect this interval with each box and its depth range. At a fixed base B and lowest eye e, the signed vertical gap to the box top H is

    g(t) = (1−t)B + te − H

Its minimum is at a clipped depth endpoint. Repeat with e = min(95, active eye) at each saved distance and corresponding height. The service checks every integer base from the measured value through 180 cm. A candidate must have positive clearance everywhere and meet the chosen allowance in mm. All positions and dimensions still use integer cm. The mm setting is a design target for the model, not measurement precision. Zero means strict clearance. A negative signed gap denotes overlap. A null critical object means no plinth intersects the lateral sweep.

The API returns the current limiting ray in `results.critical` and those at the two suggested heights in `nominalGap` and `targetGap`. Distances including gap are in cm. The view index is 0 for active and 1–8 for pinned lines. The box index is 0 for A and 1 for B. The reported x is one feasible limiting offset, which may differ from the pin's x. A null lift means the required mount exceeds 180 cm. A null gap for a feasible lift means no lateral overlap. The UI converts the gap to mm. A signed gap of 210/211 mm is shown as <1 mm for a 1 mm target. It would round to 1.00, but fails the exact comparison.

For **Narrow divider**, the closest face is 165 cm from the wall and the eye is at 180 cm. At that face the ray rises by only 1/12 of any mounting change. A base of 131 cm touches. At 132 cm the model clears by 0.833 mm. At 137 cm it clears by 5 mm. All three report 100% area at the active eye up to rounding. Only the last meets a 5 mm target. This is why the section, grid, point and continuous-line evidence are shown separately. Reported percentage is surface area. It says nothing about the share of visitors accommodated.

The clearance option addresses vertical separation only. It cannot validate lateral measurement uncertainty, sloping floors, tilted artwork, glare, walking access, collision-free movement or accessibility standards. Validate any physical proposal on site. The app never actuates an installation.

## Local storage and security boundaries

By default the file is `~/.perspectives/studies.sqlite`. Override with `STUDY_DB` pointing outside the repository, and use `PORT` to select another port. The command-line launcher requests owner-only permissions on platforms supporting POSIX modes. Use an OS account whose private data directory you control. Stop every instance cleanly before making a file-level backup. With running SQLite writers, use SQLite's online backup facility. A live database can depend on its WAL. A source ZIP includes no local database.

Only the holder of an editor key can change a book. An editor can issue, replace or revoke one shared viewer key. Replacement immediately invalidates the older key for subsequent requests. A viewer can inspect and export any saved page in that book. Local exploration cannot grant write access. Revocation cannot retract data already downloaded. Anyone with the editor key has the same rights as its creator. There is no editor-key rotation or account recovery. If it leaks, start a new private book with new keys.

Each key contains a random 96-bit book selector plus a separate 256-bit random capability. Requests carry it as an Authorization bearer token, never a query parameter. Only SHA-256 digests of the random capabilities are stored and compared using timing-safe equality. Project data is **unencrypted on disk**. A local OS administrator or someone with filesystem access can inspect it. A copied key may remain in clipboard history or browser extensions. Use only a trusted computer. The app uses no cookies, analytics, service workers, localStorage, sessionStorage, camera, microphone, geolocation, account identifiers, free-form user labels or external calls. The server records revision times but writes no request logs.

The service binds only to 127.0.0.1 and checks Host, Origin when present and browser fetch metadata. It explicitly serves app files, disables caching, disallows framing, blocks inline scripts and returns no cross-origin access grants. JSON input is limited to 8 KiB, nine positions including the active point, two boxes and exact field shapes. Each local process allows up to 1,800 API requests and 24 book creations per minute. A book holds up to 500 revisions. An unauthenticated local client may create a new book. There is no global disk quota. This threat model excludes hostile local processes, malicious extensions and internet exposure. Do not expose this HTTP service to a network.

## API contract

Send JSON with Content-Type application/json. After creation include Authorization with Bearer followed by the full key. Use the same server address throughout. There is deliberately no public book list or lookup by gallery label.

| Request | Result |
|---|---|
| POST /api/books | Accepts wing, bay and study. Returns 201 with the first saved revision and the editor key once. |
| GET /api/book | Returns the current revision, numerical results, role, sharing state and newest-first history. |
| POST /api/book/revisions | Accepts a study and requires If-Match containing the last known revision in double quotes, e.g. `"2"`. Returns 201 with the appended revision. |
| GET /api/book/revisions/N | Inspect a saved revision, its recomputed results and the current head. |
| GET /api/book/revisions/N/report | Download self-contained printable HTML with section, positions, minimum gaps, installation options and full grid. |
| GET /api/book/revisions/N/export | Download the installation/1 JSON engineering record with units and computation. |
| GET /api/book/revisions/N/native | Download version 1 numeric scene JSON for manual Inspector input. No Lens-to-server connection exists. |
| POST /api/book/reader | Editors send an empty JSON object. Issue or replace the viewer key. |
| DELETE /api/book/reader | Editors revoke the viewer key. |

Example creation body

```json
{
  "wing": "North",
  "bay": 1,
  "study": {
    "scene": {
      "x": 20, "eye": 95, "base": 117, "distance": 180,
      "boxes": [{"x": 18, "width": 10, "near": 100, "depth": 65, "top": 98}]
    },
    "views": [{"x": 0, "eye": 95, "distance": 180}],
    "allowanceMm": 5
  }
}
```

Use just the nested study object for subsequent saves. The API accepts North, East, South or West and a bay from 1 to 99. Allowed integer ranges are x ±120, eye 80–190, base 70–180 and wall distance 180–350. Plinth centres are ±130, widths 10–150, wall gaps 10–100, depths 10–65 and tops 60–125. Pins must be distinct from each other. The allowance is 0–20 mm. Unknown properties, including client-supplied results, are rejected.

A successful insert runs inside BEGIN IMMEDIATE with a conditional head update and a unique book/revision key. Triggers prevent ordinary SQL updates or deletes of existing pages. Commit and insertion succeed together. SQLite uses WAL and synchronous FULL. A crash after a commit can still prevent delivery of the response. Check latest before retrying. Reusing a stale revision returns 412. Missing If-Match returns 428. Invalid credentials return 401, forbidden actions or origins 403, unknown revisions 404, invalid dimensions 422, oversized requests 413, an incorrect media type 415, malformed JSON 400, a full book 409, limits 429 and unexpected service failures 503.

## Reproduce the evidence

Use the dependencies listed in the [README](README.md). Run the full suite with `sh tests/run.sh`. Individual checks use isolated temporary files.

- `node tests/book-api.js` starts two real Node processes against one SQLite file, races writes, reopens it, checks access separation and prints read, write and printable-report latency distributions. The loopback timing includes request handling and response parsing. It is not a hosted-service benchmark.
- `python tests/book-oracle.py` checks 240 saved layouts using exact rational arithmetic for the lowest mount and independent ray intersections for the surface and canoe bands.
- `python tests/clearance.py` checks the three mounting heights, exact tangency, a near-threshold gap, partial area rounding, a limiting pin, exports of historical revisions and revoked viewing access after two restarts.
- `python tests/installation.py` exercises the real browser, two editors and a viewer, network interruption, restored sessions after restart, server/client parity, report printing, touch, keyboard and smaller screens. Set AXE_PATH for automated accessibility checks.
- `python tests/endurance.py` uses two local servers with periodic abrupt writer restarts, competing updates and key rotations. It checks every historical export and SQLite integrity. For a longer run use `python tests/endurance.py --revisions 345 --interval 30`. The interval is seconds between races.
- `SHOWCASE=../book-film python tests/film-book.py` records the chaptered browser study using actual frames, edited timing and explanatory captions. No native device or Lens Studio footage is present.

The shared measurement kernel intentionally avoids client/server formula drift. The independent Python tests matter because two callers of the same JS code can agree on the same mistake. See [geometry](ARCHITECTURE.md) and the [native import checklist](native/README.md).
