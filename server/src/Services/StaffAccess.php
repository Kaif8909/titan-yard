<?php
declare(strict_types=1);

namespace TitanYard\Services;

use DomainException;
use PDO;
use RuntimeException;
use Throwable;

final class StaffAccess
{
    public const ROLES = ['owner', 'manager', 'reception'];
    private const OPERATIONS = [
        'owner' => ['staff', 'settings', 'plans', 'financial corrections', 'enquiries', 'appointments', 'members', 'memberships', 'record payments', 'FAQs', 'reports', 'exports'],
        'manager' => ['enquiries', 'appointments', 'members', 'memberships', 'record payments', 'FAQs', 'reports'],
        'reception' => ['enquiries', 'appointments', 'register members', 'membership status', 'record payments'],
    ];

    public function __construct(private PDO $db) {}

    public static function capabilities(string $role): array
    {
        return self::OPERATIONS[$role] ?? [];
    }

    private function query(string $sql, array $params = []): \PDOStatement
    {
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    public function current(int $id, string $version): ?array
    {
        $row = $this->query('SELECT id, display_name, role, password_hash FROM staff_users WHERE id=? AND is_active=1', [$id])->fetch();
        if (!$row || !in_array($row['role'], self::ROLES, true) || !hash_equals(hash('sha256', $row['password_hash']), $version)) return null;
        return $row;
    }

    private function countAttempt(string $key): int
    {
        $bucket = hash('sha256', $key);
        $this->query('INSERT INTO login_limits (bucket, attempts, expires_at) VALUES (?,1,UTC_TIMESTAMP() + INTERVAL 15 MINUTE)
            ON DUPLICATE KEY UPDATE attempts=IF(expires_at <= UTC_TIMESTAMP(),1,attempts+1),
            expires_at=IF(expires_at <= UTC_TIMESTAMP(),UTC_TIMESTAMP() + INTERVAL 15 MINUTE,expires_at)', [$bucket]);
        return (int) $this->query('SELECT attempts FROM login_limits WHERE bucket=?', [$bucket])->fetchColumn();
    }

    public function authenticate(string $email, string $password, string $address): ?array
    {
        $email = strtolower(trim($email));
        $this->db->beginTransaction();
        try {
            $this->db->exec('DELETE FROM login_limits WHERE expires_at <= UTC_TIMESTAMP() LIMIT 50');
            $ipCount = $this->countAttempt('ip:' . $address);
            $userCount = $ipCount <= 40 ? $this->countAttempt('email:' . $email) : 9;
            $this->db->commit();
        } catch (Throwable $error) {
            $this->db->rollBack();
            throw $error;
        }
        if ($userCount > 8 || strlen($password) > 72 || str_contains($password, "\0")) return null;
        $staff = $this->query('SELECT id, role, password_hash, is_active FROM staff_users WHERE email=?', [$email])->fetch();
        // Valid bcrypt work factor for a nonexistent identity; never used as a credential.
        $hash = $staff['password_hash'] ?? '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
        $matches = password_verify($password, $hash);
        return $matches && $staff && $staff['is_active'] && in_array($staff['role'], self::ROLES, true) ? $staff : null;
    }

    public function listStaff(): array
    {
        return $this->query('SELECT id, display_name, email, role, is_active FROM staff_users ORDER BY display_name,id')->fetchAll();
    }

    private function serialized(callable $action): mixed
    {
        // Serialize the owner-count check and staff writes, including first-owner bootstrap.
        $lock = $this->db->query("SELECT GET_LOCK(CONCAT(DATABASE(), '_staff_access'), 5)")->fetchColumn();
        if ((int) $lock !== 1) throw new RuntimeException('Staff update unavailable.');
        try {
            $this->db->beginTransaction();
            $result = $action();
            $this->db->commit();
            return $result;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        } finally {
            $this->db->query("SELECT RELEASE_LOCK(CONCAT(DATABASE(), '_staff_access'))")->closeCursor();
        }
    }

    private function actor(array $session, bool $owner): array
    {
        $row = $this->current((int) ($session['staff'] ?? 0), $session['version'] ?? '');
        if (!$row || ($owner && !in_array('staff', self::capabilities($row['role']), true))) {
            throw new DomainException('Access denied.', 403);
        }
        return $row;
    }

    private function audit(int $actor, string $action, int $id): void
    {
        $this->query("INSERT INTO audit_events (staff_user_id,event_type,entity_type,entity_reference)
            VALUES (?,?,'staff_user',?)", [$actor, $action, (string) $id]);
    }

    private static function passwordHash(string $password): string
    {
        if (strlen($password) < 15 || strlen($password) > 72 || str_contains($password, "\0")) {
            throw new DomainException('Choose a password between 15 and 72 bytes.');
        }
        return password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    }

    private function insert(string $name, string $email, string $role, string $password): int
    {
        $name = trim($name);
        $email = strtolower(trim($email));
        if ($name === '' || strlen($name) > 100 || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || !in_array($role, self::ROLES, true)) throw new DomainException('Enter a valid name, email and staff role.');
        if ($this->query('SELECT id FROM staff_users WHERE email=?', [$email])->fetchColumn()) {
            throw new DomainException('That email is already assigned to a staff account.');
        }
        $this->query('INSERT INTO staff_users (display_name,email,role,password_hash) VALUES (?,?,?,?)',
            [$name, $email, $role, self::passwordHash($password)]);
        return (int) $this->db->lastInsertId();
    }

    public function firstOwner(string $name, string $email, string $password): void
    {
        if (PHP_SAPI !== 'cli') throw new DomainException('Command line only.', 403);
        $this->serialized(function () use ($name, $email, $password) {
            if ($this->query("SELECT id FROM staff_users WHERE role='owner' LIMIT 1")->fetchColumn()) {
                throw new DomainException('An owner already exists.');
            }
            $id = $this->insert($name, $email, 'owner', $password);
            $this->audit($id, 'staff.first_owner', $id);
        });
    }

    public function create(array $session, string $name, string $email, string $role, string $password): void
    {
        $this->serialized(function () use ($session, $name, $email, $role, $password) {
            $actor = $this->actor($session, true);
            $id = $this->insert($name, $email, $role, $password);
            $this->audit((int) $actor['id'], 'staff.created', $id);
        });
    }

    public function modify(array $session, int $id, ?string $role): void
    {
        $this->serialized(function () use ($session, $id, $role) {
            $actor = $this->actor($session, true);
            $target = $this->query('SELECT role,is_active FROM staff_users WHERE id=? FOR UPDATE', [$id])->fetch();
            if (!$target || !$target['is_active']) throw new DomainException('Select an active staff account.');
            if ($role !== null && !in_array($role, self::ROLES, true)) throw new DomainException('Choose a valid role.');
            if ($target['role'] === 'owner' && $role !== 'owner' &&
                (int) $this->query("SELECT COUNT(*) FROM staff_users WHERE role='owner' AND is_active=1")->fetchColumn() <= 1) {
                throw new DomainException('At least one owner must remain active.');
            }
            if ($role === null) {
                $this->query('UPDATE staff_users SET is_active=0 WHERE id=?', [$id]);
                $event = 'staff.deactivated';
            } else {
                $this->query('UPDATE staff_users SET role=? WHERE id=?', [$role, $id]);
                $event = 'staff.role_changed';
            }
            $this->audit((int) $actor['id'], $event, $id);
        });
    }

    public function changePassword(array $session, string $old, string $new): void
    {
        $this->serialized(function () use ($session, $old, $new) {
            $actor = $this->actor($session, false);
            if (strlen($old) > 72 || str_contains($old, "\0") || !password_verify($old, $actor['password_hash'])) {
                throw new DomainException('Current password did not match.');
            }
            if ($old === $new) throw new DomainException('Choose a different new password.');
            $this->query('UPDATE staff_users SET password_hash=? WHERE id=?', [self::passwordHash($new), $actor['id']]);
            $this->audit((int) $actor['id'], 'staff.password_changed', (int) $actor['id']);
        });
    }
}
