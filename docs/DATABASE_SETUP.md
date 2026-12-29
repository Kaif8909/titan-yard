# Database setup and public APIs

Part 02 uses the existing local MySQL 8 service. Run the commands below in PowerShell from the `titan-yard` directory. PHP 8.3+ with PDO and `pdo_mysql` is required. [Windows development guide](LOCAL_DEVELOPMENT.md)

## Create the local MySQL accounts

Open your installed MySQL client with an account that is authorized to create local users and grant permissions. The client prompts for its password. Use the executable path from Part 01 if `mysql` is absent from PATH.

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' -h 127.0.0.1 -u root -p
```

Run the following in the MySQL console on a first setup. The server generates separate random passwords. Keep them in your local password manager. If these accounts already exist, reuse their existing credentials and review their grants before continuing.

```sql
CREATE USER IF NOT EXISTS 'titan_yard_setup'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER IF NOT EXISTS 'titan_yard_app'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;

GRANT CREATE, ALTER, REFERENCES, INDEX, SELECT, INSERT, UPDATE
    ON `titan\_yard`.* TO 'titan_yard_setup'@'127.0.0.1';

SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = 'titan_yard';
exit
```

The database grant escapes the underscore for the default MySQL grant matching rules. If the server has `partial_revokes` enabled, underscores are literal in database grants. Inspect `SELECT @@partial_revokes;` and use the literal schema name in that case. The migration command also checks whether the database exists before applying pending migrations. [MySQL GRANT documentation](https://dev.mysql.com/doc/refman/8.4/en/grant.html)

## Run migrations and seed

Paste this helper into PowerShell. It prompts with masked input and keeps the values in the current process. Run the block as shown so the setup credentials are cleared when the commands finish.

```powershell
function Read-TitanPassword {
    param([string]$Prompt)
    $secret = Read-Host -Prompt $Prompt -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

npm.cmd run setup:local
$env:TITAN_DB_SETUP_USER = 'titan_yard_setup'
$env:TITAN_DB_SETUP_PASSWORD = Read-TitanPassword 'MySQL setup account password'
try {
    npm.cmd run db:migrate
    if ($LASTEXITCODE -ne 0) { throw 'Migration failed. Review the command output.' }
    npm.cmd run db:seed
    if ($LASTEXITCODE -ne 0) { throw 'Demo seed failed. Review the command output.' }
} finally {
    Remove-Item Env:TITAN_DB_SETUP_USER,Env:TITAN_DB_SETUP_PASSWORD -ErrorAction SilentlyContinue
}
```

Migrations acquire a setup lock and record the filename and checksum in `schema_migrations`. Previously applied files are checked and skipped. The runner stops if it finds a nonempty schema without migration history. Review that database before proceeding. MySQL commits DDL statements on their own, so the initial create statements can resume after an interruption and the history entry is written only when the migration finishes. [MySQL implicit commits](https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html)

The demo seed runs in one transaction. It adds the initial settings row and missing plans, and preserves existing settings, prices, published flags and features. It skips demo plan inserts when the existing settings describe a live business or use a different currency. The source fixture is `static/js/demo-catalog.json`. The initial business timezone is UTC and contact details are null.

## Grant public read access and connect PHP

Open the administrator MySQL console again and grant the application account read access to these three tables after migration.

```sql
GRANT SELECT ON titan_yard.plans TO 'titan_yard_app'@'127.0.0.1';
GRANT SELECT ON titan_yard.plan_features TO 'titan_yard_app'@'127.0.0.1';
GRANT SELECT ON titan_yard.business_settings TO 'titan_yard_app'@'127.0.0.1';
SHOW GRANTS FOR 'titan_yard_app'@'127.0.0.1';
exit
```

Use the PowerShell helper defined above to configure the app. The command verifies the connection with the restricted account and saves its credentials to the ignored file `server/config/database.php`. It preserves any existing configuration. The checked-in example contains placeholders. For a different local MySQL port, set `$env:TITAN_DB_PORT` before configuring.

```powershell
$env:TITAN_DB_APP_USER = 'titan_yard_app'
$env:TITAN_DB_APP_PASSWORD = Read-TitanPassword 'MySQL application account password'
try {
    npm.cmd run db:configure
    if ($LASTEXITCODE -ne 0) { throw 'Application database configuration failed.' }
} finally {
    Remove-Item Env:TITAN_DB_APP_USER,Env:TITAN_DB_APP_PASSWORD -ErrorAction SilentlyContinue
}

npm.cmd run build
npm.cmd run dev:app
```

Restart the PHP server if it was already open. In a second PowerShell terminal, check the public responses.

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/public/settings | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:8000/api/plans | ConvertTo-Json -Depth 8
```

Open the [membership page](http://127.0.0.1:8000/membership.html). Switch between monthly and annual prices and follow a plan into the contact page. Published data loads from MySQL on refresh. The annual price is shown as a monthly equivalent beside the full amount. Unset contact fields show the existing placeholders. If the API is unavailable, the page shows **Retry loading** and disables the billing switch and plan selection.

Static preview uses `npm.cmd run dev` at [port 4173](http://127.0.0.1:4173/). It reads the labeled demo fixture and works without MySQL. The PHP app serves the same layouts in connected mode and uses the API.

## Public data and updates

| Route | Response |
| --- | --- |
| `GET /api/public/settings` | `address`, `email`, `phone`, `hours`, `currency`, `locale`, `timezone`, `demo`. Unset contact values are JSON null. |
| `GET /api/plans` | `plans` contains published IDs, names, descriptions, display numbers, recommendation flags, amounts in minor units, currency, minor unit precision, inclusions, exclusions and comparison values. An empty catalog returns `{"plans":[]}`. |

The API accepts GET, returns 405 for other methods and returns a generic 503 when the database or settings are unavailable. Public responses omit staff, enquiry, membership, payment and audit data. HTTP responses are marked no-store so a refresh reads current values.

Each plan stores its own currency and precision. A currency change requires explicit new monthly and annual amounts for all published plans. An authorized editor should update the prices, plan currencies, precision and settings currency in one transaction. The current site rejects mismatched plan and business currencies and displays the retry state. Preserve existing membership and payment snapshots when editing the catalog. The owner editing UI is scheduled for Part 07.

## Run database integration checks

Provision a separate test reader and grant the setup account the same schema permissions on `titan_yard_test`. Test commands select that fixed schema and check `SELECT DATABASE()` before fixture writes. Use a fresh test schema with the original demo fixture. The suite verifies the read grants, temporarily changes one test price and one setting, and restores their original values.

```sql
CREATE USER IF NOT EXISTS 'titan_yard_test_app'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
GRANT CREATE, ALTER, REFERENCES, INDEX, SELECT, INSERT, UPDATE
    ON `titan\_yard\_test`.* TO 'titan_yard_setup'@'127.0.0.1';
```

In PowerShell, set the setup credentials as above and run `npm.cmd run db:migrate -- --test` and `npm.cmd run db:seed -- --test`. Repeat both commands to check idempotency. After the test migration, grant the test reader access.

```sql
GRANT SELECT ON titan_yard_test.plans TO 'titan_yard_test_app'@'127.0.0.1';
GRANT SELECT ON titan_yard_test.plan_features TO 'titan_yard_test_app'@'127.0.0.1';
GRANT SELECT ON titan_yard_test.business_settings TO 'titan_yard_test_app'@'127.0.0.1';
```

```powershell
$env:TITAN_DB_SETUP_USER = 'titan_yard_setup'
$env:TITAN_DB_SETUP_PASSWORD = Read-TitanPassword 'MySQL setup account password'
$env:TITAN_DB_TEST_USER = 'titan_yard_test_app'
$env:TITAN_DB_TEST_PASSWORD = Read-TitanPassword 'MySQL test reader password'
try { npm.cmd run test:db }
finally {
    Remove-Item Env:TITAN_DB_SETUP_USER,Env:TITAN_DB_SETUP_PASSWORD,Env:TITAN_DB_TEST_USER,Env:TITAN_DB_TEST_PASSWORD -ErrorAction SilentlyContinue
}
```

For browser testing against that schema, start a separate development server with `TITAN_DB_TEST_MODE=1`, the two test reader variables and `PORT=8002` set in that server's terminal. Clear the test variables after stopping it. Normal PHP uses `titan_yard` and the ignored application configuration.

[Schema diagram and indexes](DATABASE_SCHEMA.md)
