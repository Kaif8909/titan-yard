<?php
declare(strict_types=1);

namespace TitanYard;

final class PublicFiles
{
    public static function decodePath(string $requestUri): ?string
    {
        $path = rawurldecode(explode('?', $requestUri, 2)[0]);
        if (!preg_match('~^/[A-Za-z0-9_./-]*$~D', $path)) {
            return null;
        }
        if ($path !== '/') {
            foreach (explode('/', substr($path, 1)) as $segment) {
                if ($segment === '' || str_starts_with($segment, '.') || str_ends_with($segment, '.') ||
                    preg_match('~^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)~i', $segment)) {
                    return null;
                }
            }
        }
        return $path;
    }

    public static function resolve(string $root, string $path): ?string
    {
        if (self::decodePath($path) !== $path) {
            return null;
        }
        $path = $path === '/' ? '/index.html' : $path;
        $page = preg_match('~^/(index|membership|about|contact)\.html$~D', $path);
        $asset = preg_match('~^/assets/.+\.(svg|webp|png|jpg|jpeg|ico|woff2|txt)$~D', $path);
        $script = preg_match('~^/js/[a-zA-Z0-9_-]+\.js$~D', $path);
        if (!$page && !$asset && !$script && $path !== '/css/styles.css' && $path !== '/LICENSE-LUCIDE.txt') {
            return null;
        }

        $canonicalRoot = realpath($root);
        if ($canonicalRoot === false) {
            return null;
        }
        $file = realpath($canonicalRoot . $path);
        if ($file === false || !is_file($file) ||
            pathinfo($file, PATHINFO_EXTENSION) !== pathinfo($path, PATHINFO_EXTENSION)) {
            return null;
        }
        $prefix = rtrim(str_replace('\\', '/', $canonicalRoot), '/') . '/';
        $normalizedFile = str_replace('\\', '/', $file);
        if (PHP_OS_FAMILY === 'Windows') {
            $prefix = strtolower($prefix);
            $normalizedFile = strtolower($normalizedFile);
        }
        return str_starts_with($normalizedFile, $prefix) ? $file : null;
    }
}
