<?php
declare(strict_types=1);

namespace TitanYard\Controllers;

use DomainException;
use Throwable;
use TitanYard\Database;
use TitanYard\Services\StaffAccess;
use TitanYard\Services\StaffSession;

final class AdminController
{
    private const ROUTES = [
        '/admin/login' => ['GET','POST'], '/admin' => ['GET'], '/admin/logout' => ['POST'],
        '/admin/password' => ['GET','POST'], '/admin/staff' => ['GET'],
        '/admin/staff/create' => ['POST'], '/admin/staff/role' => ['POST'], '/admin/staff/deactivate' => ['POST'],
    ];

    private static function input(string $key): string
    {
        return is_string($_POST[$key] ?? null) ? $_POST[$key] : '';
    }

    private static function redirect(string $path): void
    {
        header('Location: ' . $path, true, 303);
    }

    public function handle(string $path, string $method, int $idleSeconds): void
    {
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-store');
        header('Referrer-Policy: no-referrer');
        header('X-Content-Type-Options: nosniff');
        header("Content-Security-Policy: default-src 'self'; script-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
        if (!isset(self::ROUTES[$path])) {
            http_response_code(404);
            echo 'Not found';
            return;
        }
        if (!in_array($method, self::ROUTES[$path], true)) {
            header('Allow: ' . implode(', ', self::ROUTES[$path]));
            http_response_code(405);
            echo 'Method not allowed';
            return;
        }
        $staff = null;
        $rows = [];
        $message = '';
        $screen = 'login';
        try {
            StaffSession::start($idleSeconds);
            if ($method === 'POST' && !hash_equals($_SESSION['csrf'], self::input('csrf'))) {
                throw new DomainException('This form has expired. Open a fresh form and try again.', 403);
            }
            if ($path === '/admin/logout') {
                StaffSession::logout();
                self::redirect('/admin/login');
                return;
            }
            $service = null;
            if (isset($_SESSION['staff'])) {
                $service = new StaffAccess(Database::staffConnection());
                $staff = $service->current($_SESSION['staff'], $_SESSION['version']);
                if (!$staff) StaffSession::rotate();
            }
            if ($path === '/admin/login') {
                if ($staff) {
                    self::redirect('/admin');
                    return;
                }
                if ($method === 'POST') {
                    $service ??= new StaffAccess(Database::staffConnection());
                    $match = $service->authenticate(self::input('email'), self::input('password'), $_SERVER['REMOTE_ADDR'] ?? '');
                    if (!$match) throw new DomainException('Sign-in unsuccessful. Check your details or try again later.', 401);
                    StaffSession::signIn($match);
                    self::redirect('/admin');
                    return;
                }
            } elseif (!$staff) {
                if ($method === 'POST') throw new DomainException('Sign in to continue.', 401);
                self::redirect('/admin/login');
                return;
            } elseif (str_starts_with($path, '/admin/staff')) {
                if (!in_array('staff', StaffAccess::capabilities($staff['role']), true)) throw new DomainException('Owner access required.', 403);
                $screen = 'staff';
                if ($method === 'POST') {
                    if ($path === '/admin/staff/create') {
                        $service->create($_SESSION, self::input('name'), self::input('email'), self::input('role'), self::input('password'));
                    } else {
                        $service->modify($_SESSION, (int) self::input('id'), $path === '/admin/staff/role' ? self::input('role') : null);
                    }
                    $_SESSION['notice'] = 'Staff account updated.';
                    self::redirect('/admin/staff');
                    return;
                }
                $rows = $service->listStaff();
            } elseif ($path === '/admin/password') {
                $screen = 'password';
                if ($method === 'POST') {
                    $service->changePassword($_SESSION, self::input('current'), self::input('password'));
                    StaffSession::rotate();
                    $_SESSION['notice'] = 'Password changed. Sign in with your new password.';
                    self::redirect('/admin/login');
                    return;
                }
            } else {
                $screen = 'home';
            }
            $message = $_SESSION['notice'] ?? '';
            unset($_SESSION['notice']);
        } catch (DomainException $error) {
            http_response_code($error->getCode() ?: 422);
            $message = $error->getMessage();
            if ($screen === 'staff' || $error->getCode() === 403) $screen = 'message';
        } catch (Throwable) {
            http_response_code(503);
            $screen = 'message';
            $message = 'Staff access is temporarily unavailable. Please try again later.';
        }
        require dirname(__DIR__, 2) . '/views/admin.php';
    }
}
