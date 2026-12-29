<?php
declare(strict_types=1);

use TitanYard\Database;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$root = dirname(__DIR__);
$command = $argv[1] ?? '';
$test = ($argv[2] ?? null) === '--test';
if (!in_array($command, ['migrate', 'seed', 'configure-app'], true) ||
    (count($argv) !== 2 && !(count($argv) === 3 && $test && $command !== 'configure-app'))) {
    fwrite(STDERR, "Usage: php bin/database.php migrate|seed [--test], or configure-app.\n");
    exit(1);
}

try {
    require $root . '/server/bootstrap.php';
    if ($command === 'configure-app') {
        $config = Database::environment('APP');
        $pdo = Database::connect($config, Database::APP);
        $pdo->query('SELECT id FROM plans LIMIT 1');
        $pdo->query('SELECT plan_id FROM plan_features LIMIT 1');
        $pdo->query('SELECT id FROM business_settings LIMIT 1');
        $file = $root . '/server/config/database.php';
        $content = "<?php\nreturn " . var_export($config, true) . ";\n";
        // Create exclusively so an existing configuration is never overwritten.
        $handle = @fopen($file, 'xb');
        if ($handle === false) {
            throw new RuntimeException('Database config exists or cannot be created.');
        }
        $written = fwrite($handle, $content);
        fclose($handle);
        if ($written !== strlen($content)) {
            throw new RuntimeException('Database config could not be written completely.');
        }
        echo "Restricted application connection checked. Saved ignored database.php.\n";
        exit;
    }

    $schema = $test ? Database::TEST : Database::APP;
    $setup = Database::environment('SETUP');
    $pdo = Database::connect($setup);
    $lockName = "{$schema}_schema_setup";
    $lock = $pdo->prepare('SELECT GET_LOCK(?, 10)');
    $lock->execute([$lockName]);
    if ((int) $lock->fetchColumn() !== 1) {
        throw new RuntimeException('Another setup process holds the database lock.');
    }

    try {
        $exists = $pdo->prepare('SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?');
        $exists->execute([$schema]);
        $alreadyExists = (int) $exists->fetchColumn() === 1;
        if (!$alreadyExists && $command === 'migrate') {
            $pdo->exec("CREATE DATABASE IF NOT EXISTS {$schema} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci");
        } elseif (!$alreadyExists) {
            throw new RuntimeException('Run migrations before seeding.');
        }
        echo $alreadyExists ? "Found {$schema}.\n" : "Created {$schema}.\n";
        $pdo->exec("USE {$schema}");
        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        if ($tables && !in_array('schema_migrations', $tables, true)) {
            fwrite(STDERR, "Existing tables have no Titan Yard migration history. Review the database before proceeding.\n");
            exit(1);
        }

        if ($command === 'migrate') {
            require $root . '/database/migrate.php';
            migrate($pdo, $root . '/database/migrations');
        } else {
            if (!in_array('schema_migrations', $tables, true)) {
                throw new RuntimeException('Run migrations before seeding.');
            }
            require $root . '/database/seeds/demo.php';
            seedDemo($pdo, $root . '/static/js/demo-catalog.json');
        }
    } finally {
        $release = $pdo->prepare('SELECT RELEASE_LOCK(?)');
        $release->execute([$lockName]);
    }
} catch (Throwable $error) {
    // Keep connection strings, credentials and SQL values out of command output.
    $state = $error instanceof PDOException ? " (SQLSTATE {$error->getCode()})" : '';
    fwrite(STDERR, "Database command failed{$state}. Check the local setup guide, account privileges and migration history.\n");
    exit(1);
}
