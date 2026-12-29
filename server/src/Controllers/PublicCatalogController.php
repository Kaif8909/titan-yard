<?php
declare(strict_types=1);

namespace TitanYard\Controllers;

use TitanYard\Database;
use TitanYard\Repositories\PublicCatalogRepository;
use TitanYard\Response;
use TitanYard\Services\PublicCatalogService;

final class PublicCatalogController
{
    public function handle(string $method, string $path): void
    {
        if ($method !== 'GET') {
            header('Allow: GET');
            Response::json(405, ['error' => 'Method not allowed']);
            return;
        }

        $catalog = new PublicCatalogService(new PublicCatalogRepository(Database::publicConnection()));
        Response::json(200, $path === '/api/plans' ? ['plans' => $catalog->plans()] : $catalog->settings());
    }
}
