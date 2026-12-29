<?php
declare(strict_types=1);

use TitanYard\Database;
use TitanYard\Repositories\PublicCatalogRepository;
use TitanYard\Services\PublicCatalogService;

function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

require dirname(__DIR__) . '/server/bootstrap.php';
require dirname(__DIR__) . '/database/seeds/demo.php';
try {
    $writer = Database::connect(Database::environment('SETUP'), Database::TEST);
    $reader = Database::connect(Database::environment('TEST'), Database::TEST);
    foreach ([$writer, $reader] as $connection) {
        check($connection->query('SELECT DATABASE()')->fetchColumn() === Database::TEST, 'Test database guard failed.');
    }

    $catalog = new PublicCatalogService(new PublicCatalogRepository($reader));
    $fixtureFile = dirname(__DIR__) . '/static/js/demo-catalog.json';
    $fixture = json_decode(file_get_contents($fixtureFile), true, flags: JSON_THROW_ON_ERROR);
    $migrationCount = (int) $writer->query('SELECT COUNT(*) FROM schema_migrations')->fetchColumn();
    check($migrationCount === count(glob(dirname(__DIR__) . '/database/migrations/*.sql')), 'Migration history does not match the migration files.');
    $engineCount = (int) $writer->query(
        "SELECT COUNT(*) FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND ENGINE = 'InnoDB' AND TABLE_COLLATION LIKE 'utf8mb4%'"
    )->fetchColumn();
    check($engineCount === 14, 'Expected all 14 schema tables in InnoDB/utf8mb4.');
    check((int) $writer->query('SELECT COUNT(*) FROM staff_users')->fetchColumn() === 0, 'Demo seed created a staff account.');
    check($catalog->settings() == $fixture['settings'], 'Seeded or empty settings differ from the fixture.');
    check($catalog->plans() == $fixture['plans'], 'Seeded plan prices, descriptions or features differ from the fixture.');
    check($catalog->plans()[1]['recommended'], 'Performance must be recommended.');

    foreach (['SELECT id FROM staff_users', 'UPDATE plans SET sort_order = sort_order WHERE FALSE'] as $statement) {
        try {
            $reader->exec($statement);
            throw new RuntimeException('Restricted application account has excessive privileges.');
        } catch (PDOException $error) {
            check((int) ($error->errorInfo[1] ?? 0) === 1142, 'Expected an explicit privilege denial.');
        }
    }

    $plan = $writer->query("SELECT monthly_minor, is_published, updated_at FROM plans WHERE id = 'foundation'")->fetch();
    $settings = $writer->query('SELECT hours, updated_at FROM business_settings WHERE id = 1')->fetch();
    $updatePlan = $writer->prepare('UPDATE plans SET monthly_minor = ?, is_published = ?, updated_at = ? WHERE id = ?');
    $updateHours = $writer->prepare('UPDATE business_settings SET hours = ?, updated_at = ? WHERE id = 1');
    try {
        $writer->beginTransaction();
        $updatePlan->execute([4111, 0, $plan['updated_at'], 'foundation']);
        $updateHours->execute(['Fictitious integration test hours', $settings['updated_at']]);
        $writer->commit();
        seedDemo($writer, $fixtureFile);

        check((int) $writer->query('SELECT COUNT(*) FROM plans')->fetchColumn() === 3, 'Repeat seed duplicated plan rows.');
        check((int) $writer->query("SELECT monthly_minor FROM plans WHERE id = 'foundation'")->fetchColumn() === 4111, 'Repeat seed replaced an edited price.');
        check($catalog->settings()['hours'] === 'Fictitious integration test hours', 'Repeat seed replaced an edited business setting.');
        check(array_column($catalog->plans(), 'id') === ['performance', 'elite'], 'Unpublished plan still appears in public data.');
        $updatePlan->execute([4111, 1, $plan['updated_at'], 'foundation']);
        check($catalog->plans()[0]['monthlyMinor'] === 4111, 'New published price is not visible to a fresh read.');
    } finally {
        if ($writer->inTransaction()) {
            $writer->rollBack();
        }
        $writer->beginTransaction();
        $updatePlan->execute([$plan['monthly_minor'], $plan['is_published'], $plan['updated_at'], 'foundation']);
        $updateHours->execute([$settings['hours'], $settings['updated_at']]);
        $writer->commit();
    }

    check($catalog->plans() == $fixture['plans'] && $catalog->settings() == $fixture['settings'], 'Fixture values were not restored.');
    echo "PASS: isolated MySQL migrations, seed preservation, restricted grants, unpublished plans, live reads and restoration.\n";
} catch (PDOException $error) {
    fwrite(STDERR, "Database integration failed (SQLSTATE {$error->getCode()}). Check the isolated database and grants.\n");
    exit(1);
} catch (RuntimeException $error) {
    fwrite(STDERR, $error->getMessage() . "\n");
    exit(1);
}
