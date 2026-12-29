<?php
declare(strict_types=1);

namespace TitanYard\Controllers;

use TitanYard\Response;

final class HealthController
{
    public function handle(string $method): void
    {
        if ($method !== 'GET') {
            header('Allow: GET');
            Response::json(405, ['error' => 'Method not allowed']);
            return;
        }
        Response::json(200, ['status' => 'ok']);
    }
}
