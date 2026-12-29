<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (PHP_VERSION_ID < 80300 || !extension_loaded('PDO') || !extension_loaded('pdo_mysql')) {
    fwrite(STDERR, "Setup requires PHP 8.3+, PDO and pdo_mysql. See docs/LOCAL_DEVELOPMENT.md.\n");
    exit(1);
}

$root = dirname(__DIR__);
$local = $root . '/server/config/local.php';
if (!is_file($local)) {
    $example = file_get_contents($root . '/server/config/example.php');
    // Exclusive creation: setup never replaces existing local settings.
    $handle = fopen($local, 'x');
    if ($handle === false || $example === false) {
        fwrite(STDERR, "Could not create local settings. Check folder permissions.\n");
        exit(1);
    }
    fwrite($handle, $example);
    fclose($handle);
    echo "Created ignored server/config/local.php (no credentials).\n";
} else {
    echo "Kept existing local settings.\n";
}
if (!is_dir($root . '/storage/logs') && !mkdir($root . '/storage/logs', 0700, true)) {
    fwrite(STDERR, "Could not create the private log directory.\n");
    exit(1);
}
echo "Local setup ready. No database connection or database changes were made.\n";
