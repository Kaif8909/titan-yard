# Titan Yard development progress

## Part 01 of 09 — project inspection and local server

**Completed locally on 20 December 2026. Ready for the next supplied part.**

The existing `titan-yard` directory was reused. Neither archive was extracted. The original HTML/Tailwind/vanilla JavaScript/Lucide frontend remains in place. No database was accessed or changed, no messages were sent, no payment was taken, and nothing was deployed or pushed.

### Inspection and baseline

Read README, package.json, build/export/serve/check scripts, all five JavaScript modules, CSS source, all four generated pages and the existing QA report. Compared the existing page screenshots in `docs/` and `docs/screenshots/` with the rendered site. No prior DEVELOPMENT_PROGRESS.md, backend, migrations or applicable AGENTS.md was found. Git is installed, but this directory is not a Git repository; no Git state was reset or initialized.

| Pre-change check | Actual result |
| --- | --- |
| `npm.cmd run build` | PASS; four generated pages, Tailwind CSS, static export |
| `npm.cmd test` | PASS; four pages and 163 local references, IDs, metadata and demonstration guard |
| Existing Playwright browser function | PASS; 27 assertions, zero JavaScript errors |
| Desktop/mobile page inspection | PASS; all four pages returned 200, no horizontal overflow |
| Images | PASS; visible page images loaded and decoded |
| Screenshots and hashes | Captured under `docs/screenshots/part01-baseline/` before implementation |

**Baseline failures: none.** The build was deferred during the earlier planning turn, then executed successfully before implementation edits. Baseline hashes cover all four HTML pages, compiled CSS and package-lock.json.

### Completed scope and interfaces

- Added a PHP development router outside `dist/`, a small bootstrap/autoloader, a health controller, JSON response helper and public-file resolver.
- Added **GET `/api/health` → 200 `{"status":"ok"}`**. Other methods return 405 with `Allow: GET`. The response exposes no PHP version, database status, settings or credentials and opens no database connection.
- Reserved `/admin`, its descendants and unknown API routes with generic 404 responses. There is no authentication, admin screen or dashboard yet.
- Both servers serve only the four public pages, public assets, compiled CSS, frontend JavaScript and the Lucide license from `dist/`. Static files support GET/HEAD. Unknown paths do not fall back to the homepage.
- Added path validation and canonical containment checks for Windows, dotfiles, traversal, device names, alternate streams, direct PHP access and links escaping the public tree. Resolved files must retain the requested public file type.
- Added ignored `server/config/local.php`, checked-in `server/config/example.php` without secrets, and ignored `storage/logs/` outside the public directory. Setup preserves existing settings. Runtime failures expose generic 503 JSON; application logs contain fixed event names only.
- Kept static commands `dev` and `start` on port 4173; added `dev:app` for PHP on port 8000. Both bind to loopback. Added setup, PHP syntax and runtime-test commands without adding dependencies.
- Created reserved service/repository/view and database migration/seed directories. Tailwind scans future PHP view templates. No future functionality was implemented.
- Retained the exporter's explicit frontend copy list. Automated fixtures prove exporting twice preserves backend sentinels and excludes private directories. No exporter rewrite or deletion was needed.
- Parameterized the existing browser function's base URL and made it wait for page load after navigation before inspecting module-initialized fields.

**Migrations/seeds: none. No SQL was executed.** No accounts or default passwords were created. The contact form still validates fictitious input locally and explicitly sends/stores nothing.

### Files changed

| Area | Files |
| --- | --- |
| Existing tooling/settings | `package.json`, `.gitignore`, `scripts/serve.mjs`, `scripts/browser-checks.js`, `css/input.css` |
| Public-file helper | `scripts/public-files.mjs` |
| PHP foundation | `server/router.php`, `server/bootstrap.php`, `server/src/PublicFiles.php`, `server/src/Response.php`, `server/src/Controllers/HealthController.php`, `server/config/example.php` |
| Local commands | `bin/setup.php`, `bin/dev.mjs`, `bin/check-php.mjs` |
| Runtime tests | `tests/runtime.test.mjs` |
| Reserved directories | `.gitkeep` in `server/src/Services/`, `server/src/Repositories/`, `server/views/`, `database/migrations/`, `database/seeds/` |
| Guides | `README.md`, `docs/LOCAL_DEVELOPMENT.md`, this progress log |
| Ignored local artifacts | `server/config/local.php`, `storage/logs/`, baseline and final screenshots |

`scripts/build.mjs`, `scripts/export.mjs`, existing frontend JavaScript and photo/font assets did not need source edits. Builds regenerated HTML/CSS/export files, but all four source HTML pages, compiled CSS and package-lock.json still match their pre-change SHA-256 hashes exactly. Unrelated documentation and the original screenshots were retained.

### Commands and verification

Run from the existing `titan-yard` directory in PowerShell:

```powershell
npm.cmd ci
npm.cmd run setup:local
npm.cmd run build
npm.cmd run build
npm.cmd test
npm.cmd run check:php
npm.cmd run test:runtime
```

| Check | Actual final result |
| --- | --- |
| Lockfile installation | PASS; npm ci, zero vulnerabilities; package-lock.json hash unchanged |
| Local setup twice | PASS; ignored local settings created without credentials, then preserved byte for byte |
| Two consecutive builds | PASS; identical hashes for all four HTML pages and CSS in source and dist |
| Frontend integrity | PASS; four pages, 163 references and original demonstration guard |
| PHP syntax | PASS; all eight PHP files, including ignored local settings |
| Runtime automated suite | PASS; four reported tests, zero failures and zero skips |
| Public runtime checks | PASS on PHP and static fixtures; page content and representative CSS/JS/image/font/logo/license bytes match disk |
| Private boundary | PASS; private source/config/log paths, dotfiles, malformed/unsafe paths and an actual Windows junction escaping dist are denied |
| Health methods | PASS; GET response exact; POST/PUT/DELETE/OPTIONS/HEAD return 405 and Allow: GET; static mode returns 404 |
| Safe errors/recovery | PASS in disposable fixture; throwing, invalid, syntactically broken and missing local config produce generic 503; only fixed events logged; health recovers after restoring fixture settings |
| Export safety | PASS; two exports preserve backend files and exclude private directories and CSS input |
| Browser interactions through PHP | PASS; all 27 assertions, zero JavaScript errors |
| Browser interactions through static preview | PASS; all 27 assertions, zero JavaScript errors |
| Final responsive review | PASS; four pages × desktop 1440×1000/mobile 390×844 × two origins, all 200, zero broken visible images and no page overflow |
| Visual parity | PASS; all eight final PHP/static viewport screenshot pairs are byte-identical; reviewed against existing reference screenshots |
| Normal motion | PASS on both origins; hero animation enabled, animated menu closes with Escape and restores focus |
| Reduced motion | PASS on both origins; existing suite confirms motion disabled and menu/focus interactions work |
| Real local health | PASS at `http://127.0.0.1:8000/api/health` after server restart |
| Real local private paths | PASS; config, .env and /admin return 404 on both origins |
| Stop/restart | PASS; Ctrl+C released both ports; both documented npm commands restarted successfully |

The first PHP browser attempt failed at **“Selected plan carried into enquiry.”** Investigation confirmed the URL was correct and the field became correct after page load, with all JavaScript requests returning 200 and no page errors. The test was reading before module initialization. Added an explicit load wait after navigation; both suites then passed. No application behavior or frontend design was changed to address the timing issue.

Screenshots are local ignored artifacts:

- `docs/screenshots/part01-baseline/`: eight pre-change full-page captures plus hashes.json.
- `docs/screenshots/part01-php/`: eight final viewport captures.
- `docs/screenshots/part01-static/`: eight matching final viewport captures.

The baseline images were captured after scrolling to decode lazy images. Final viewport captures wait for fonts, decoded images and browser paint. Existing original screenshots remain untouched. The prior QA report's Lighthouse/axe results were not represented as newly rerun results.

### Environment and limitations

Verified Git 2.56.1.windows.2, Node v22.23.2, npm 12.0.2, PHP 8.4.28 with loaded php.ini/PDO/pdo_mysql, and installed MySQL client/server binaries 8.4.9. The MySQL84 service is running with a port 3306 listener. Exact executable/configuration locations and PowerShell checks are recorded in `docs/LOCAL_DEVELOPMENT.md`.

No machine configuration changes were needed. The MySQL client is not on PATH; the guide uses its installed full path. npm ci reported one blocked optional `@parcel/watcher` install script; ordinary builds passed without approving it. CSS watch mode was not tested.

Authenticated MySQL connectivity, InnoDB/utf8mb4 schema setup and least-privilege database provisioning remain untested and belong to a later database part. No credentials were requested, guessed, displayed or stored. New admin loading/empty states and authenticated-change CSRF/role checks are not applicable to this foundation because those workflows do not exist yet. Screen-reader, physical-device, additional-browser, new Lighthouse and new axe audits were not performed.

**Part 01 blockers: none.** The actual local servers were left running after verification:

- Full local app: `http://127.0.0.1:8000/`
- PHP health: `http://127.0.0.1:8000/api/health`
- Static preview: `http://127.0.0.1:4173/`

To stop, press Ctrl+C in the corresponding terminal. Restart with `npm.cmd run dev:app` or `npm.cmd run dev`. The full beginner guide includes exact build/start/stop/restart and troubleshooting steps.

## Intended future parts

| Part | State |
| --- | --- |
| 01 — Inspection and local server | Complete; verified locally |
| 02 — Database and live public APIs | Implemented and verified against isolated MySQL. The installed service still needs local credentials and setup. |
| 03–09 | Await the user's individual part specifications |

The Part 02 result below supersedes the Part 01 database boundary. The first owner command and staff login are reserved for Part 03, owner catalog editing for Part 07 and public-data reuse for chat for Part 08. Enquiry submissions, appointment and member workflows remain outside the completed scope.

## Part 02 of 09 — database and live public APIs

Implemented the MySQL schema, repeatable demo seed, two read-only public endpoints and a shared catalog loader. The PHP application renders connected pages with no baked-in prices, plan choices or comparison values. The static preview uses the original demonstrative USD fixture. Plan cards, recommended badges, annual equivalents, comparisons, footer links and contact choices render from the same catalog. On failure the retry state hides prices and disables the billing switch and plan list. Empty results have their own status. The contact form remains a local validation demo.

### Migrations and files

| Area | Files and changes |
| --- | --- |
| Migrations | `001_catalog.sql` adds staff, settings, plans, features and FAQs. `002_enquiries.sql` adds enquiries, notes and appointments. `003_memberships.sql` adds members, agreements, payments and audit events. All are in `database/migrations/`. |
| Setup and seed | `bin/database.php`, `database/migrate.php`, `database/seeds/demo.php`, `server/config/database.example.php`, npm scripts and ignore rules |
| PHP endpoints | `server/router.php`, `Database.php`, public catalog controller/repository/service and response type documentation |
| Frontend | `scripts/build.mjs`, static resolver/preview, `js/config.js`, `js/main.js`, `js/membership.js`, `js/contact.js`, `js/animations.js` and `js/demo-catalog.json` |
| Verification | `scripts/check.mjs`, `scripts/browser-checks.js`, `bin/check-php.mjs`, `tests/runtime.test.mjs`, `tests/database.php` |
| Documentation | README, local development guide, database setup guide, database schema diagram and this log |

The schema uses InnoDB and utf8mb4, with unique references, retry IDs, member and membership numbers and receipt numbers. Memberships retain agreed plan name, amount, currency, precision and billing period. The demo seed preserves edited records and creates no staff accounts. [Database schema](DATABASE_SCHEMA.md)

### Verification

| Check | Result |
| --- | --- |
| Part 01 baseline | PASS. Existing npm test, PHP syntax and runtime suites passed before edits. |
| MySQL 8.4.9 migrations | PASS on a separate loopback instance. Both `titan_yard` and `titan_yard_test` applied 001–003. Repeating migrations skipped all three. |
| Demo seed twice | PASS in both isolated schemas. First run added three plans and the second added zero. Integration also repeated the seed over an edited test price, publication flag and hours. Those edits were preserved. |
| `npm.cmd run test:db` | PASS on `titan_yard_test`. Verified exact fixture prices, features, exclusions, recommendation, null contact settings, restricted grants, publication and test restoration. |
| HTTP API | PASS on the PHP test server. Both endpoints returned 200 and expected public fields. Runtime fixtures verified 405 on POST and a generic 503 when unconfigured. |
| Refresh and filtering | PASS in Chromium on the isolated test database. A refresh showed Foundation changing from $39 to $41.11, excluded unpublished Elite from comparisons and contact, and displayed the changed hours as plain text. The test price, publication and hours were restored. |
| Retry and empty state | PASS in Chromium with a simulated 503 and empty catalog. Prices and billing stayed unavailable during failure. Retry fetched the live test data without using the demo fixture. |
| Static and PHP interactions | PASS, 27 assertions and zero page errors on each mode. The first static run timed out because the running preview was still using the Part 01 file list. Restarting it loaded the fixture. Static mode showed demonstration labels and made no API requests. |
| Responsive pages and animations | PASS, all four pages at 390px and 1440px on both modes, with visible images decoded and no horizontal overflow. Dynamically loaded cards animate on scroll when normal motion is enabled. |
| `npm.cmd run build`, `npm.cmd test`, `npm.cmd run check:php`, `npm.cmd run test:runtime` | PASS. All four pages, 145 local references, PHP lint and four runtime tests. |

The isolated instance used generated temporary credentials and a restricted reader. It was shut down and its temporary credential files were removed. The command safety check blocked recursive cleanup of the disposable directory under ignored `storage/`. No changes were made to the installed `MySQL84` service or its databases. Applying the migrations to that service and connecting the default application URL still requires local setup credentials. Follow the [database setup guide](DATABASE_SETUP.md) to complete that step. The static preview is verified at port 4173 and the PHP health endpoint at port 8000 works independently of MySQL.

No deployments, messages, charges, staff accounts, authentication or new write workflows were part of this work.
