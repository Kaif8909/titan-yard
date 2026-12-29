<?php
declare(strict_types=1);

namespace TitanYard\Services;

use RuntimeException;
use TitanYard\Repositories\PublicCatalogRepository;

final class PublicCatalogService
{
    public function __construct(private PublicCatalogRepository $repository)
    {
    }

    public function settings(): array
    {
        $row = $this->repository->settings();
        if ($row === null) {
            throw new RuntimeException('Business settings are missing.');
        }
        return [
            'address' => $row['address'],
            'email' => $row['email'],
            'phone' => $row['phone'],
            'hours' => $row['hours'],
            'currency' => $row['currency'],
            'locale' => $row['locale'],
            'timezone' => $row['business_timezone'],
            'demo' => (bool) $row['is_demo'],
        ];
    }

    public function plans(): array
    {
        $plans = [];
        foreach ($this->repository->publishedPlanRows() as $row) {
            $id = $row['id'];
            $plans[$id] ??= [
                'id' => $id,
                'name' => $row['name'],
                'description' => $row['description'],
                'monthlyMinor' => (int) $row['monthly_minor'],
                'annualMinor' => (int) $row['annual_minor'],
                'currency' => $row['currency'],
                'minorUnit' => (int) $row['minor_unit'],
                'number' => str_pad((string) $row['plan_order'], 2, '0', STR_PAD_LEFT),
                'recommended' => (bool) $row['is_recommended'],
                'features' => [],
                'excluded' => [],
                'comparison' => [],
            ];

            switch ($row['kind']) {
                case 'included':
                    $plans[$id]['features'][] = $row['label'];
                    break;
                case 'excluded':
                    $plans[$id]['excluded'][] = $row['label'];
                    break;
                case 'comparison':
                    $plans[$id]['comparison'][] = [
                        'id' => $row['feature_key'],
                        'label' => $row['label'],
                        'value' => $row['comparison_value'],
                        'order' => (int) $row['feature_order'],
                    ];
                    break;
            }
        }
        return array_values($plans);
    }
}
