# Local development on Windows — Part 01

For the current connected membership catalog, complete [Part 02 database setup](DATABASE_SETUP.md) after these prerequisites. The Part 01 health route and static preview remain available independently of the database.

## Open the existing project

In VS Code, use **File → Open Folder** and choose the existing `titan-yard` directory. Open **Terminal → New Terminal**, select PowerShell, and run:

```powershell
Set-Location -LiteralPath 'C:\Users\vyfyj\Downloads\gym website assignment\titan-yard'
```

Use this folder rather than either ZIP archive. Do not extract another copy. Use `npm.cmd` to avoid PowerShell's `npm.ps1` execution-policy restriction; changing that policy is unnecessary.

## Prerequisites verified on 20 December 2026

| Component | Observed installation |
| --- | --- |
| Git | 2.56.1.windows.2; `C:\Program Files\Git\cmd\git.exe` |
| Node.js | v22.23.2; `C:\Users\vyfyj\AppData\Local\hermes\node\node.exe` |
| npm | 12.0.2; `C:\Users\vyfyj\AppData\Local\hermes\node\npm.cmd` |
| PHP | 8.4.28; `C:\Users\vyfyj\AppData\Local\Microsoft\WinGet\Packages\PHP.PHP.8.4_Microsoft.Winget.Source_8wekyb3d8bbwe\php.exe` |
| PHP configuration | `php.ini` in that same PHP directory; PDO and pdo_mysql loaded |
| MySQL | 8.4.9; `C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe` |
| MySQL server | `MySQL84` service running; listener on port 3306; mysqld.exe reports 8.4.9 |

Git is installed, but this project is **not currently a Git repository**. No repository was initialized, and no commit, push or deployment was made. Ignore rules are prepared for future version control.

Inspect your environment without changing it:

```powershell
Get-Command git,php,node,npm.cmd | Select-Object Name,Source
git --version
node --version
npm.cmd --version
php --version
php --ini
php -m
Get-Service MySQL84
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' --version
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe' --version
```

All required installations were available. The MySQL client is absent from PATH; use its full path above. No reinstall or global PATH change is needed. A database login and SQL queries are not needed for this part, and an authenticated database connection has not been tested.

If PHP cannot be found in a new terminal, first reopen VS Code to refresh PATH. For this verified installation, a session-only remedy is:

```powershell
$phpDirectory = 'C:\Users\vyfyj\AppData\Local\Microsoft\WinGet\Packages\PHP.PHP.8.4_Microsoft.Winget.Source_8wekyb3d8bbwe'
$env:Path = "$phpDirectory;$env:Path"
php --version
```

PDO and pdo_mysql are already enabled. If a different PHP installation lacks them, use `php --ini` to identify its loaded configuration and `notepad (Join-Path (Split-Path (Get-Command php).Source) 'php.ini')` to inspect it. Enable `extension=pdo_mysql` and the correct `extension_dir` for that installation, then restart the PHP server and check `php -m`. Do not edit another installation's configuration or change the verified setup unnecessarily.

## Install and build

```powershell
python -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run setup:local
npm.cmd run build
```

`npm.cmd ci` uses the existing lockfile and replaces installed packages, including old extraneous QA packages. It does not replace frontend sources. In this run it reported zero vulnerabilities and blocked an optional `@parcel/watcher` install script; the normal build passed without approving that script. Watch mode was not part of this acceptance check.

Setup checks PHP 8.3+, PDO and pdo_mysql, copies `server/config/example.php` to ignored `server/config/local.php` only when absent, and creates ignored `storage/logs/`. It does not create accounts, passwords or database connections. Re-running setup preserves the local file.

Edit the page templates in `templates/`, JavaScript in `static/js/`, and Tailwind source in `static/css/input.css`. The build compiles Tailwind, copies public assets and renders the Jinja pages into `dist/`. Tailwind also scans the PHP staff templates in `server/views/`.

## Start, stop and restart

| Mode | PowerShell command | Local URL | Capabilities |
| --- | --- | --- | --- |
| Full local application | `npm.cmd run dev:app` | `http://127.0.0.1:8000/` | Frontend and PHP health route |
| Static preview | `npm.cmd run dev` (or `npm.cmd start`) | `http://127.0.0.1:4173/` | Frontend only; API routes return 404 |

The commands stay running in their terminals. Use a second terminal for other commands. Both bind only to `127.0.0.1` and serve `dist/`; private source files are outside the public directory.

To **stop**, select the server's terminal and press **Ctrl+C**. If your terminal asks `Terminate batch job (Y/N)?`, enter `Y`. To **restart**, run the same start command again. After source edits, stop if needed, run `npm.cmd run build`, then start again. For PHP configuration changes, restart the PHP server. Ctrl+C and restart were tested for both modes on this machine.

The direct equivalent PHP command, from the project directory, is:

```powershell
php -d display_errors=0 -d display_startup_errors=0 -d log_errors=0 -d expose_php=0 -S 127.0.0.1:8000 -t dist server/router.php
```

The router serves only existing allowed public files; it does not use PHP's index fallback for unknown paths. Static files accept GET/HEAD. `GET /api/health` returns exactly `{"status":"ok"}`; other health methods return 405 with `Allow: GET`. `/admin`, its descendants and unknown API routes return 404. There is no admin login or dashboard yet.

Verify PHP from another PowerShell terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Then open `/index.html`, `/membership.html`, `/about.html` and `/contact.html`. The enquiry form remains a local demonstration and sends nothing.

If a port is occupied, inspect it; do not terminate an unrelated process:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8000,4173 -ErrorAction SilentlyContinue |
    Select-Object LocalAddress,LocalPort,OwningProcess
```

Stop your previous preview in its own terminal. To use a different port temporarily:

```powershell
$env:PORT = '8001'
npm.cmd run dev:app
# After stopping with Ctrl+C:
Remove-Item Env:PORT
```

The same PORT setting works for the static preview. Clearing it restores each mode's default port.

## Configuration and errors

Keep private values in `server/config/local.php`, never in HTML, `js/config.js`, `dist/` or the checked-in example. Only timezone and fixed-event error logging are configured in Part 01. The local file, `storage/`, `.env` and environment-specific `.env.*` files are ignored. No credentials are required or supplied.

Application failures return a generic 503 JSON error. Private application logs contain only `runtime_error` events, without request data or exception details. PHP's normal development console prints connection notices; do not put private information into URLs. Stop and restart the server after fixing local settings. Missing setup/build files produce a local startup instruction.

Neither server serves dotfiles, configuration/source folders, PHP scripts, unsafe Windows paths or links escaping `dist/`. These servers are for local development. Database backups, if added later, must also stay outside `dist/` and version control.

## Checks

```powershell
npm.cmd run build
npm.cmd test
npm.cmd run check:php
npm.cmd run test:runtime
```

The runtime tests use disposable directories, fictitious data and temporary loopback ports, and stop their child servers afterward. They verify public file contents, private-path denial, junction containment, API methods, safe errors and recovery, repeatable setup, and preservation of backend files during export. No MySQL credentials or database changes are involved.

The existing browser suite is `scripts/browser-checks.js`, a function for the Playwright browser-run-code tool. Its optional second argument is the base URL; the default remains the static preview. Both origins were checked in Part 01. See `docs/DEVELOPMENT_PROGRESS.md` for results, screenshots and the boundary before Part 02.
