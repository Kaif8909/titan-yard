<?php
declare(strict_types=1);

// This router lives outside dist. Never invoke PHP files from a request path.
ini_set('display_errors', '0');
ini_set('display_startup_errors', '0');
ini_set('log_errors', '0');
ini_set('expose_php', '0');
header_remove('X-Powered-By');

try {
    $settings = require __DIR__ . '/bootstrap.php';
    $uri = $_SERVER['REQUEST_URI'] ?? '/';
    $path = explode('?', $uri, 2)[0] === '/admin/' ? '/admin' : \TitanYard\PublicFiles::decodePath($uri);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($path === '/admin' || ($path !== null && str_starts_with($path, '/admin/'))) {
        (new \TitanYard\Controllers\AdminController())->handle($path, $method, max(1, (int) ($settings['staff_idle_seconds'] ?? 1800)));
        return;
    }

    if ($path === '/api/health') {
        (new \TitanYard\Controllers\HealthController())->handle($method);
        return;
    }

    if (in_array($path, ['/api/public/settings', '/api/plans'], true)) {
        (new \TitanYard\Controllers\PublicCatalogController())->handle($method, $path);
        return;
    }

    // Reserved routes have no fallback to index.html.
    if ($path === null || $path === '/api' || str_starts_with($path, '/api/')) {
        \TitanYard\Response::json(404, ['error' => 'Not found']);
        return;
    }
    if (!in_array($method, ['GET', 'HEAD'], true)) {
        header('Allow: GET, HEAD');
        \TitanYard\Response::json(405, ['error' => 'Method not allowed']);
        return;
    }

    $file = \TitanYard\PublicFiles::resolve(dirname(__DIR__) . '/dist', $path);
    if ($file === null) {
        \TitanYard\Response::json(404, ['error' => 'Not found']);
        return;
    }

    // Serve the resolved file directly so PHP's index/PATH_INFO fallback cannot
    // reinterpret the validated URL or execute a script inside the public tree.
    $types = [
        'html' => 'text/html; charset=utf-8', 'css' => 'text/css; charset=utf-8',
        'js' => 'text/javascript; charset=utf-8', 'svg' => 'image/svg+xml',
        'webp' => 'image/webp', 'png' => 'image/png', 'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg', 'ico' => 'image/x-icon', 'woff2' => 'font/woff2',
        'txt' => 'text/plain; charset=utf-8',
    ];
    header('Content-Type: ' . $types[pathinfo($file, PATHINFO_EXTENSION)]);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    if ($method !== 'HEAD') {
        if (pathinfo($file, PATHINFO_EXTENSION) === 'html') {
            echo str_replace('data-site-mode="preview"', 'data-site-mode="connected"', file_get_contents($file));
        } else {
            readfile($file);
        }
    }
} catch (\Throwable) {
    // Fixed event only: no request data, configuration, paths or exceptions.
    if (($settings['log_errors'] ?? true) === true && is_dir(dirname(__DIR__) . '/storage/logs')) {
        @error_log("runtime_error\n", 3, dirname(__DIR__) . '/storage/logs/application.log');
    }
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo '{"error":"Service unavailable"}';
}
