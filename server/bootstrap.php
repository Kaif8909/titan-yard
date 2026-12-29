<?php
declare(strict_types=1);

if (PHP_VERSION_ID < 80300) {
    throw new RuntimeException('PHP 8.3 or newer is required.');
}
spl_autoload_register(static function (string $class): void {
    $prefix = 'TitanYard\\';
    if (str_starts_with($class, $prefix)) {
        $file = __DIR__ . '/src/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
        if (is_file($file)) {
            require $file;
        }
    }
});

$configFile = __DIR__ . '/config/local.php';
if (!is_file($configFile)) {
    throw new RuntimeException('Run the local setup command first.');
}
$settings = require $configFile;
if (!is_array($settings) || !isset($settings['timezone'], $settings['log_errors']) ||
    !is_string($settings['timezone']) || !is_bool($settings['log_errors']) ||
    !in_array($settings['timezone'], DateTimeZone::listIdentifiers(DateTimeZone::ALL_WITH_BC), true)) {
    throw new RuntimeException('Invalid local settings.');
}
date_default_timezone_set($settings['timezone']);
return $settings;
