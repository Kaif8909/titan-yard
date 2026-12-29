<?php
declare(strict_types=1);

namespace TitanYard\Services;

use RuntimeException;

final class StaffSession
{
    public static function start(int $idleSeconds): void
    {
        $dir = dirname(__DIR__, 3) . '/storage/sessions';
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new RuntimeException('Session storage unavailable.');
        }
        if (!session_start([
            'name' => 'TITANYARDSTAFF', 'save_path' => $dir,
            'use_strict_mode' => 1, 'use_only_cookies' => 1, 'use_trans_sid' => 0,
            'cookie_path' => '/admin', 'cookie_httponly' => 1, 'cookie_samesite' => 'Strict',
            'cookie_secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'cookie_lifetime' => 0, 'gc_maxlifetime' => $idleSeconds,
        ])) {
            throw new RuntimeException('Session unavailable.');
        }
        if (isset($_SESSION['last']) && time() - $_SESSION['last'] >= $idleSeconds) {
            self::rotate();
        }
        $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
        $_SESSION['last'] = time();
    }

    public static function rotate(): void
    {
        $_SESSION = [];
        if (!session_regenerate_id(true)) throw new RuntimeException('Session unavailable.');
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $_SESSION['last'] = time();
    }

    public static function signIn(array $staff): void
    {
        self::rotate();
        $_SESSION['staff'] = (int) $staff['id'];
        $_SESSION['version'] = hash('sha256', $staff['password_hash']);
    }

    public static function logout(): void
    {
        $_SESSION = [];
        $options = session_get_cookie_params();
        unset($options['lifetime']);
        setcookie(session_name(), '', ['expires' => time() - 3600] + $options);
        session_destroy();
    }
}
