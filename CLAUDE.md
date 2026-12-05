# SmartScan – working rules

## Every feature ships on BOTH the PC software and the phone app
The owner's standing rule: a new feature (or a change to an existing one) must be added to
1. the **Windows desktop app** (Electron, `src/`), and
2. the **phone web app** served by the portal (`portal/app/`),

unless the owner says otherwise for that feature. If something cannot work on one side (e.g. USB scanner on the phone), say so explicitly and offer the closest equivalent. Changes needing PC data on the phone go through the portal relay (`src/main/portal.js` ↔ `portal/api.php`), end-to-end encrypted.

## Map
- `src/main/` – Electron main process: `library.js` (SQLite + files: one folder per person, `<Person>.pdf`), `sync.js` (Explorer two-way sync), `portal.js` (link to the web portal), `ipc.js` (all UI calls), `pdf.js`, `backup.js`, `scanner.js` (WIA), `accounts.js`.
- `src/renderer/` – desktop UI (vanilla JS modules). Shared with the phone app at build time: `js/ui.js`, `js/scan/cv.js`, `js/scan/editor.js`, `worker/cv-worker.js`, `css/app.css`, `tools/cnic-print.*`.
- `portal/` – PHP 7.4+/MySQL relay for shared hosting (Hostinger) + `portal/app/` phone PWA (`main.js` screens, `sync.js` data, `net.js` API/crypto/IndexedDB).
- `scripts/build-portal.js` – assembles `dist-portal/smartscan-portal.zip` (the upload for the hosting); bump `VERSION` in `portal/app/sw.js` when phone files change.

## Tests (run before committing)
- `npm test` – unit + PHP portal integration.
- `xvfb-run -a node test/e2e/run.js` – desktop app end-to-end.
- `npm run build:portal && xvfb-run -a node test/e2e/portal-e2e.js` – MariaDB + PHP portal + desktop + emulated phone.
New features get a check in the matching end-to-end test on each side.

## Conventions
- Never delete user files: move to the library `Trash\` (or OS recycle bin on explicit permanent delete).
- No inline `<script>` in pages (strict CSP on desktop); phone pages keep working offline (service worker).
- The owner deploys the portal by uploading the zip in Hostinger File Manager; pushes go to `main` when asked.
