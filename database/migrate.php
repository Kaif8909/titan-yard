<?php
declare(strict_types=1);

function migrate(PDO $pdo, string $directory): void
{
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS schema_migrations (
            migration VARCHAR(150) PRIMARY KEY,
            checksum CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci'
    );
    $files = glob($directory . '/[0-9][0-9][0-9]_*.sql');
    sort($files, SORT_STRING);
    $applied = $pdo->query('SELECT migration, checksum FROM schema_migrations')->fetchAll(PDO::FETCH_KEY_PAIR);
    $checksums = [];
    foreach ($files as $file) {
        // Normalize line endings for Windows checkouts.
        $sql = str_replace("\r\n", "\n", file_get_contents($file));
        $checksums[basename($file)] = hash('sha256', $sql);
    }
    foreach ($applied as $name => $checksum) {
        if (($checksums[$name] ?? null) !== $checksum) {
            fwrite(STDERR, "An applied migration is missing or changed. Restore the original migration before running setup.\n");
            throw new RuntimeException('Migration history mismatch.');
        }
    }

    $record = $pdo->prepare('INSERT INTO schema_migrations (migration, checksum) VALUES (?, ?)');
    foreach ($files as $file) {
        $name = basename($file);
        if (isset($applied[$name])) {
            echo "Already applied: {$name}\n";
            continue;
        }

        // MySQL DDL commits implicitly. Each initial CREATE is restartable.
        $sql = str_replace("\r\n", "\n", file_get_contents($file));
        foreach (explode("\n-- statement\n", $sql) as $statement) {
            $pdo->exec(trim($statement));
        }
        $record->execute([$name, $checksums[$name]]);
        echo "Applied: {$name}\n";
    }
}
