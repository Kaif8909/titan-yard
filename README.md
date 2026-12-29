# TITAN YARD

A four-page gym concept built with Flask, Jinja, Tailwind CSS, vanilla JavaScript, local photography, local fonts and inline Lucide SVGs.

## Run with Flask

Run these commands from the `titan-yard` directory in PowerShell.

```powershell
python -m pip install -r requirements.txt
python -m flask --app app run
```

Open **http://127.0.0.1:5000/**. Flask serves Home at `/`, About Us at `/about`, Membership at `/membership` and Contact at `/contact`. Existing `.html` links also work. The checked-in assets and demo catalog let you run Flask with Python alone.

To serve the published MySQL catalog through Flask, start the existing PHP application as described below, then set `$env:TITAN_YARD_CATALOG_URL = 'http://127.0.0.1:8000'` in the Flask terminal before starting Flask. Staff pages are available on the PHP server.

## Run the PHP application or static preview

These builds also require Node.js 20.9+ and npm. The PHP application uses PHP 8.3+ with PDO and pdo_mysql (PHP 8.4 recommended) and MySQL 8. Follow [database setup](docs/DATABASE_SETUP.md) once to migrate, seed, and connect the catalog.

In PowerShell, from this directory, start the full local application:

```powershell
npm.cmd ci
npm.cmd run setup:local
npm.cmd run build
npm.cmd run dev:app
```

Open **http://127.0.0.1:8000/**. Verify PHP in another terminal with `Invoke-RestMethod http://127.0.0.1:8000/api/health`. The response is `status: ok`. Stop with Ctrl+C. Setup preserves existing local settings.

For the frontend-only static preview instead:

```sh
npm.cmd ci
npm.cmd run build
npm.cmd run dev
```

Open **http://127.0.0.1:4173**. Stop the server with Ctrl+C. Use a local server rather than opening HTML with `file://`, because the JavaScript uses ES modules.

The PHP and static previews serve public files from `dist/`. The static preview has no PHP or API support. If `dist/index.html` already exists, `npm.cmd run dev` can start immediately. After source changes, rebuild before refreshing either preview.

See [the Windows local development guide](docs/LOCAL_DEVELOPMENT.md) for prerequisites, private configuration, stop/restart instructions and troubleshooting. See [development progress](docs/DEVELOPMENT_PROGRESS.md) for actual Part 01 results and remaining work.

## Pages and interactions

- `index.html`: photographic hero, brand introduction, five training experiences, facilities gallery, membership preview, coaching, FAQ and final CTA.
- `membership.html`: monthly/annual demonstration pricing, three plans, comparison table, FAQ and plan selection.
- `about.html`: brand philosophy, four values, proposed coaching experience and training gallery.
- `contact.html`: membership/general/tour/coaching enquiries, plan preselection and accessible local validation.

The mobile navigation uses a modal dialog with explicit keyboard focus trapping, Escape handling, focus restoration and animated opening/closing. Scroll reveals, hero entrances, accordions, image hover treatments, navigation and billing transitions respect reduced motion preferences.

## Edit and build

| File | Purpose |
| --- | --- |
| `app.py` | Flask page routes, catalog endpoints and static HTML export |
| `templates/` | Jinja pages, base document, shared navigation and footer |
| `static/js/` | Navigation, FAQ, animation, billing and enquiry behavior |
| `static/js/demo-catalog.json` | Demo catalog and repeatable database seed source |
| `static/css/input.css` | Tailwind theme tokens, reusable components and motion treatments |
| `static/css/styles.css` | Compiled CSS served to browsers |
| `static/assets/` | Images, fonts, logos and favicon |
| `docs/` | Research, sources, QA reports and screenshots |

Edit the Jinja templates in `templates/`. To reload template edits during Flask development, run `python -m flask --app app run --debug`. Use `npm.cmd run watch:css` to recompile Tailwind as you edit, or `npm.cmd run build` to compile CSS and refresh the PHP and static files in `dist/`.

`node scripts/assets.mjs` is an optional asset refresh utility; it downloads stock images and fonts and recompresses the supplied hero source. `node scripts/portrait.mjs` rebuilds the mobile hero crop. Neither is needed for an ordinary build, and the ordinary build does not access remote asset services.

## Demonstration data

All prices are **sample USD values**, not real offers. Annual cards show the monthly equivalent with the full annual charge clearly disclosed. The comparison table and all facilities/coaching information describe proposed offerings. No trainer identities, credentials, reviews, founding history, statistics, actual address or operating policy have been invented.

The default form validates in the browser and explicitly states that nothing was sent or stored. It makes no POST request and uses no local or session storage.

## Contact form

The plan list comes from the shared catalog. A Flask link such as `/contact?plan=performance&billing=annual&type=membership` selects a published plan and billing frequency.

## Static deployment

Deploy the **contents of `dist/`** to any static host. No backend, rewrites or SPA routing are required. All links are relative, including assets, so project subpaths work.

For a build-based host, use `npm run build` with `dist` as the published/output directory. For GitHub Pages or a simple file host, publish the built `dist` contents; `.nojekyll` is included. Do not publish `node_modules`, scripts, original images or QA reports.

The shared Open Graph metadata is in `templates/base.html`. Page titles and descriptions are set in the individual templates.

## Verification

```sh
npm run build
npm test
```

This checks four pages, local references, unique IDs, single H1 headings, metadata and demonstration configuration. The browser interaction suite is in `scripts/browser-checks.js`; it is a function accepted by Playwright's browser-run-code tool and runs against the local server. QA-only tools were installed temporarily and are not production dependencies.

See `docs/QA.md` for browser, accessibility, responsive and Lighthouse results. Lighthouse reports are local simulated-mobile measurements, not a guarantee for every device or deployed network. Automated accessibility tests supplement, rather than replace, assistive-technology testing.

Additional local runtime checks (build first):

```powershell
npm.cmd run check:php
npm.cmd run test:runtime
```

The runtime suite starts disposable PHP and static servers on temporary loopback ports, uses fictitious fixtures, and closes them afterward. It never connects to MySQL or changes your local configuration. The browser suite accepts an optional second argument for the base URL so the same interactions can be checked on both servers.

See `docs/SOURCES.md` for image licensing, font licenses, reference sites and the original image-generation prompt.
