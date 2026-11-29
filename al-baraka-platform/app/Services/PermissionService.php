<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Complete RBAC & Resource Scoping Service for all 9 platform roles.
 */
final class PermissionService
{
    public const STAFF_ROLES = [
        'super_admin',
        'initiative_manager',
        'camp_manager',
        'accountant',
        'data_entry',
        'guardian',
    ];

    public const ALL_ROLES = [
        'super_admin',
        'initiative_manager',
        'camp_manager',
        'accountant',
        'data_entry',
        'guardian',
        'donor',
        'sponsor',
        'volunteer',
    ];

    /** @var array<string, string[]> Fallback role-permission matrix synchronized with DB */
    private const MATRIX = [
        'super_admin' => ['*'],
        'initiative_manager' => [
            'dashboard:view', 'initiatives:read', 'initiatives:write',
            'donations:read_scoped', 'sponsorships:read', 'reports:view',
            'news:write', 'volunteers:read', 'volunteers:write',
            'contacts:read', 'contacts:write',
        ],
        'camp_manager' => [
            'dashboard:view', 'camps:read', 'camps:write', 'camp_activities:write',
            'beneficiaries:read', 'beneficiaries:write', 'families:read', 'families:write',
            'guardians:read', 'guardians:write', 'guardian_requests:manage',
            'employees:read', 'employees:camp_write', 'volunteers:read', 'reports:view',
        ],
        'accountant' => [
            'dashboard:view', 'donations:read', 'donations:write', 'donations:verify',
            'verifications:read', 'verifications:write', 'sponsorships:read',
            'sponsorships:payments', 'reports:view', 'audit:read',
        ],
        'data_entry' => [
            'dashboard:view', 'beneficiaries:read', 'beneficiaries:write',
            'families:read', 'families:write', 'guardians:read', 'guardians:write',
            'guardian_requests:manage', 'camps:read', 'volunteers:read', 'reports:view',
        ],
        'guardian' => [
            'dashboard:view', 'guardian:self_family', 'guardian:self_children', 'guardian:requests',
        ],
        'donor' => [
            'portal:donations', 'portal:receipts_own', 'portal:profile',
        ],
        'sponsor' => [
            'portal:sponsorships_own', 'portal:donations', 'portal:receipts_own', 'portal:profile',
        ],
        'volunteer' => [
            'portal:volunteer_own', 'portal:profile',
        ],
    ];

    public static function permissionsForRole(string $roleSlug): array
    {
        try {
            $pdo = Database::getConnection();
            $stmt = $pdo->prepare(
                'SELECT p.code FROM permissions p
                 INNER JOIN role_permissions rp ON rp.permission_id = p.id
                 INNER JOIN roles r ON r.id = rp.role_id
                 WHERE r.slug = :slug'
            );
            $stmt->execute([':slug' => $roleSlug]);
            $rows = $stmt->fetchAll(PDO::FETCH_COLUMN);
            if (!empty($rows)) {
                return array_values(array_map('strval', $rows));
            }
        } catch (\Throwable) {
            // Fall back to static matrix if table lookup fails
        }
        return self::MATRIX[$roleSlug] ?? [];
    }

    public static function can(?array $user, string $permission): bool
    {
        if ($user === null || ($user['status'] ?? '') !== 'active') {
            return false;
        }
        $role = (string) ($user['role_slug'] ?? '');
        if ($role === 'super_admin') {
            return true;
        }
        $perms = $user['permissions'] ?? self::permissionsForRole($role);
        return in_array('*', $perms, true) || in_array($permission, $perms, true);
    }

    public static function isStaffRole(string $roleSlug): bool
    {
        return in_array($roleSlug, self::STAFF_ROLES, true);
    }

    /** @return int[] */
    public static function assignedCampIds(int $userId): array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT camp_id FROM camp_users WHERE user_id = :uid
             UNION
             SELECT id AS camp_id FROM camps WHERE manager_user_id = :uid2'
        );
        $stmt->execute([':uid' => $userId, ':uid2' => $userId]);
        return array_values(array_unique(array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN))));
    }

    /** @return int[] */
    public static function assignedInitiativeIds(int $userId): array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT initiative_id FROM user_initiative_assignments WHERE user_id = :uid
             UNION
             SELECT id AS initiative_id FROM initiatives WHERE manager_user_id = :uid2'
        );
        $stmt->execute([':uid' => $userId, ':uid2' => $userId]);
        return array_values(array_unique(array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN))));
    }

    public static function canAccessCamp(array $user, ?int $campId): bool
    {
        $role = (string) ($user['role_slug'] ?? '');
        if (in_array($role, ['super_admin', 'data_entry'], true)) {
            return true;
        }
        if ($role === 'camp_manager') {
            if ($campId === null || $campId <= 0) {
                return false;
            }
            return in_array($campId, self::assignedCampIds((int) $user['id']), true);
        }
        return false;
    }

    public static function canManageInitiative(array $user, int $initiativeId): bool
    {
        $role = (string) ($user['role_slug'] ?? '');
        if ($role === 'super_admin') {
            return true;
        }
        if ($role === 'initiative_manager') {
            $assigned = self::assignedInitiativeIds((int) $user['id']);
            // If no explicit assignment list exists yet, allow managing owned/all initiatives?
            // Strict RBAC: require explicit assignment or manager_user_id match.
            return in_array($initiativeId, $assigned, true);
        }
        return false;
    }
}
