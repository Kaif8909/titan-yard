<?php
declare(strict_types=1);

function seedDemo(PDO $pdo, string $fixtureFile): void
{
    $fixture = json_decode(file_get_contents($fixtureFile), true, flags: JSON_THROW_ON_ERROR);
    $settings = $fixture['settings'];

    $pdo->beginTransaction();
    try {
        $existing = $pdo->query('SELECT currency, is_demo FROM business_settings WHERE id = 1 FOR UPDATE')->fetch();
        if ($existing === false) {
            $settingsInsert = $pdo->prepare(
                'INSERT INTO business_settings (id, address, email, phone, hours, currency, locale, business_timezone, is_demo)
                 VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $settingsInsert->execute([
                $settings['address'], $settings['email'], $settings['phone'], $settings['hours'],
                $settings['currency'], $settings['locale'], $settings['timezone'], (int) $settings['demo'],
            ]);
        } elseif ($existing['currency'] !== $settings['currency'] || !$existing['is_demo']) {
            $pdo->commit();
            echo "Existing live or differently priced business settings found. Demo plans left untouched.\n";
            return;
        }

        $findPlan = $pdo->prepare('SELECT id FROM plans WHERE id = ? FOR UPDATE');
        $planInsert = $pdo->prepare(
            'INSERT INTO plans (id, name, description, monthly_minor, annual_minor, currency, minor_unit,
                                sort_order, is_recommended, is_published)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)'
        );
        $featureInsert = $pdo->prepare(
            'INSERT INTO plan_features (plan_id, kind, feature_key, label, comparison_value, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $added = 0;
        foreach ($fixture['plans'] as $plan) {
            $findPlan->execute([$plan['id']]);
            if ($findPlan->fetchColumn() !== false) {
                continue;
            }
            $planInsert->execute([
                $plan['id'], $plan['name'], $plan['description'], $plan['monthlyMinor'], $plan['annualMinor'],
                $plan['currency'], $plan['minorUnit'], (int) $plan['number'], (int) $plan['recommended'],
            ]);
            foreach (['included' => 'features', 'excluded' => 'excluded'] as $kind => $field) {
                foreach ($plan[$field] as $index => $label) {
                    $featureInsert->execute([$plan['id'], $kind, (string) ($index + 1), $label, null, $index + 1]);
                }
            }
            foreach ($plan['comparison'] as $cell) {
                $featureInsert->execute([
                    $plan['id'], 'comparison', $cell['id'], $cell['label'], $cell['value'], $cell['order'],
                ]);
            }
            $added++;
        }
        $pdo->commit();
        echo "Demo seed complete. Added {$added} plans. Existing records preserved.\n";
    } catch (Throwable $error) {
        $pdo->rollBack();
        throw $error;
    }
}
