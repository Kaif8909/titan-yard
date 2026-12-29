<?php
declare(strict_types=1);

namespace TitanYard\Repositories;

use PDO;

final class PublicCatalogRepository
{
    public function __construct(private PDO $pdo)
    {
    }

    public function settings(): ?array
    {
        $row = $this->pdo->query(
            'SELECT address, email, phone, hours, currency, locale, business_timezone, is_demo
             FROM business_settings WHERE id = 1'
        )->fetch();
        return $row === false ? null : $row;
    }

    public function publishedPlanRows(): array
    {
        return $this->pdo->query(
            'SELECT p.id, p.name, p.description, p.monthly_minor, p.annual_minor, p.currency,
                    p.minor_unit, p.sort_order AS plan_order, p.is_recommended,
                    f.kind, f.feature_key, f.label, f.comparison_value, f.sort_order AS feature_order
             FROM plans p
             LEFT JOIN plan_features f ON f.plan_id = p.id
             WHERE p.is_published = 1
             ORDER BY p.sort_order, p.id, f.kind, f.sort_order, f.feature_key'
        )->fetchAll();
    }
}
