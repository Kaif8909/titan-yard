<?php
declare(strict_types=1);

namespace TitanYard;

use PDO;
use RuntimeException;

final class Database
{
    public const APP = 'titan_yard';
    public const TEST = 'titan_yard_test';

    public static function staffConnection(): PDO
    {
        $test = getenv('TITAN_DB_TEST_MODE') === '1';
        return self::connect(self::environment($test ? 'TEST_STAFF' : 'STAFF'), $test ? self::TEST : self::APP);
    }

    public static function publicConnection(): PDO
    {
        if (getenv('TITAN_DB_TEST_MODE') === '1') {
            return self::connect(self::environment('TEST'), self::TEST);
        }

        $file = dirname(__DIR__) . '/config/database.php';
        if (!is_file($file)) {
            throw new RuntimeException('Database configuration is missing.');
        }
        return self::connect(require $file, self::APP);
    }

    public static function environment(string $account): array
    {
        return [
            'port' => getenv('TITAN_DB_PORT') === false ? 3306 : getenv('TITAN_DB_PORT'),
            'user' => getenv("TITAN_DB_{$account}_USER"),
            'password' => getenv("TITAN_DB_{$account}_PASSWORD"),
        ];
    }

    public static function connect(array $config, ?string $database = null): PDO
    {
        if ($database !== null && !in_array($database, [self::APP, self::TEST], true)) {
            throw new RuntimeException('Unexpected database name.');
        }

        $port = filter_var($config['port'] ?? 3306, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1, 'max_range' => 65535],
        ]);
        $user = $config['user'] ?? null;
        $password = $config['password'] ?? null;
        if ($port === false || !is_string($user) || $user === '' ||
            !is_string($password) || $password === '') {
            throw new RuntimeException('Database credentials are missing or invalid.');
        }

        $schema = $database === null ? '' : ";dbname={$database}";
        $pdo = new PDO("mysql:host=127.0.0.1;port={$port}{$schema};charset=utf8mb4", $user, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 3,
            PDO::MYSQL_ATTR_MULTI_STATEMENTS => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    }
}
