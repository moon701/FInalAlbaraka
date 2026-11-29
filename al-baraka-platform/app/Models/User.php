<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class User extends BaseModel
{
    protected string $table = 'users';

    public function allWithRoles(): array
    {
        $sql = 'SELECT u.id, u.role_id, u.guardian_id, u.full_name, u.email, u.phone, u.status,
                       u.preferred_lang, u.last_login_at, u.created_at,
                       r.slug AS role_slug, r.name_ar AS role_name_ar, r.name_en AS role_name_en,
                       g.guardian_code AS guardian_code, g.full_name AS guardian_name
                FROM users u
                INNER JOIN roles r ON r.id = u.role_id
                LEFT JOIN guardians g ON g.id = u.guardian_id
                ORDER BY u.id ASC';
        $users = $this->db()->query($sql)->fetchAll(PDO::FETCH_ASSOC);

        foreach ($users as &$u) {
            $cStmt = $this->db()->prepare(
                'SELECT camp_id FROM camp_users WHERE user_id = :uid1
                 UNION
                 SELECT id AS camp_id FROM camps WHERE manager_user_id = :uid2'
            );
            $cStmt->execute([':uid1' => $u['id'], ':uid2' => $u['id']]);
            $u['camp_ids'] = array_values(array_unique(array_map('intval', $cStmt->fetchAll(PDO::FETCH_COLUMN))));

            $iStmt = $this->db()->prepare(
                'SELECT initiative_id FROM user_initiative_assignments WHERE user_id = :uid1
                 UNION
                 SELECT id AS initiative_id FROM initiatives WHERE manager_user_id = :uid2'
            );
            $iStmt->execute([':uid1' => $u['id'], ':uid2' => $u['id']]);
            $u['initiative_ids'] = array_values(array_unique(array_map('intval', $iStmt->fetchAll(PDO::FETCH_COLUMN))));
        }
        return $users;
    }

    public function findWithRole(int $id): ?array
    {
        $stmt = $this->db()->prepare(
            'SELECT u.*, r.slug AS role_slug, r.name_ar AS role_name_ar, r.name_en AS role_name_en
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function roles(): array
    {
        return $this->db()->query('SELECT * FROM roles ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
    }

    public function findRoleById(int $roleId): ?array
    {
        $stmt = $this->db()->prepare('SELECT id, slug, name_ar, name_en FROM roles WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $roleId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function emailExists(string $email, ?int $excludeUserId = null): bool
    {
        $sql = 'SELECT id FROM users WHERE LOWER(email) = LOWER(:email)';
        $params = [':email' => trim($email)];
        if ($excludeUserId !== null) {
            $sql .= ' AND id != :eid';
            $params[':eid'] = $excludeUserId;
        }
        $stmt = $this->db()->prepare($sql . ' LIMIT 1');
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    /**
     * @param int[] $ids
     * @return int[]
     */
    public function filterExistingCampIds(array $ids): array
    {
        $clean = array_values(array_unique(array_filter(array_map('intval', $ids), static fn (int $v) => $v > 0)));
        if (empty($clean)) {
            return [];
        }
        $placeholders = implode(',', array_fill(0, count($clean), '?'));
        $stmt = $this->db()->prepare("SELECT id FROM camps WHERE id IN ($placeholders)");
        $stmt->execute($clean);
        return array_values(array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN)));
    }

    /**
     * @param int[] $ids
     * @return int[]
     */
    public function filterExistingInitiativeIds(array $ids): array
    {
        $clean = array_values(array_unique(array_filter(array_map('intval', $ids), static fn (int $v) => $v > 0)));
        if (empty($clean)) {
            return [];
        }
        $placeholders = implode(',', array_fill(0, count($clean), '?'));
        $stmt = $this->db()->prepare("SELECT id FROM initiatives WHERE id IN ($placeholders)");
        $stmt->execute($clean);
        return array_values(array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN)));
    }

    public function createUser(array $data): int
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $roleId = (int) ($data['role_id'] ?? 0);
            $roleStmt = $pdo->prepare('SELECT id, slug FROM roles WHERE id = :id LIMIT 1');
            $roleStmt->execute([':id' => $roleId]);
            $role = $roleStmt->fetch(PDO::FETCH_ASSOC);
            if (!$role) {
                throw new \DomainException('invalid_role');
            }

            $email = strtolower(trim((string) ($data['email'] ?? '')));
            $dupStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(:email) LIMIT 1 FOR UPDATE');
            $dupStmt->execute([':email' => $email]);
            if ($dupStmt->fetchColumn()) {
                throw new \DomainException('email_exists');
            }

            $guardianId = !empty($data['guardian_id']) ? (int) $data['guardian_id'] : null;
            if ($guardianId !== null) {
                if ($role['slug'] !== 'guardian') {
                    throw new \DomainException('guardian_role_required');
                }
                $this->assertGuardianAvailable($pdo, $guardianId, null);
            }

            $stmt = $pdo->prepare(
                'INSERT INTO users (role_id, guardian_id, full_name, email, phone, password_hash, status, preferred_lang, token_version)
                 VALUES (:rid, :gid, :name, :email, :phone, :hash, :status, :lang, 1)'
            );
            $stmt->execute([
                ':rid' => $roleId,
                ':gid' => $guardianId,
                ':name' => $data['full_name'],
                ':email' => $email,
                ':phone' => $data['phone'] ?? '',
                ':hash' => password_hash($data['password'], PASSWORD_BCRYPT),
                ':status' => $data['status'] ?? 'active',
                ':lang' => $data['preferred_lang'] ?? 'ar',
            ]);
            $uid = (int) $pdo->lastInsertId();

            if ($guardianId !== null) {
                $pdo->prepare('UPDATE guardians SET user_id = :uid WHERE id = :gid')
                    ->execute([':uid' => $uid, ':gid' => $guardianId]);
            }

            $this->syncCampAssignments($pdo, $uid, $data['camp_ids'] ?? []);
            $this->syncInitiativeAssignments($pdo, $uid, $data['initiative_ids'] ?? []);

            $pdo->commit();
            return $uid;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array{token_version_bumped: bool, new_token_version: int}
     */
    public function updateUser(int $id, array $data): array
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $uStmt = $pdo->prepare(
                'SELECT u.*, r.slug AS role_slug
                 FROM users u
                 INNER JOIN roles r ON r.id = u.role_id
                 WHERE u.id = :id LIMIT 1 FOR UPDATE'
            );
            $uStmt->execute([':id' => $id]);
            $existing = $uStmt->fetch(PDO::FETCH_ASSOC);
            if (!$existing) {
                throw new \DomainException('user_not_found');
            }

            $targetRoleId = (int) ($data['role_id'] ?? $existing['role_id']);
            $roleStmt = $pdo->prepare('SELECT id, slug FROM roles WHERE id = :id LIMIT 1');
            $roleStmt->execute([':id' => $targetRoleId]);
            $targetRole = $roleStmt->fetch(PDO::FETCH_ASSOC);
            if (!$targetRole) {
                throw new \DomainException('invalid_role');
            }
            $targetRoleSlug = (string) $targetRole['slug'];

            $email = isset($data['email']) && trim((string) $data['email']) !== ''
                ? strtolower(trim((string) $data['email']))
                : strtolower(trim((string) $existing['email']));

            $dupStmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(:email) AND id != :id LIMIT 1 FOR UPDATE');
            $dupStmt->execute([':email' => $email, ':id' => $id]);
            if ($dupStmt->fetchColumn()) {
                throw new \DomainException('email_exists');
            }

            $oldRoleSlug = (string) ($existing['role_slug'] ?? '');
            $oldGuardianId = !empty($existing['guardian_id']) ? (int) $existing['guardian_id'] : null;
            $syncGuardian = !empty($data['sync_guardian']);
            $requestedGuardianId = !empty($data['guardian_id']) ? (int) $data['guardian_id'] : null;

            if ($targetRoleSlug !== 'guardian') {
                $autoUnlinkSameGuardian = $syncGuardian
                    && $oldRoleSlug === 'guardian'
                    && $oldGuardianId !== null
                    && $requestedGuardianId === $oldGuardianId;

                if ($syncGuardian && $requestedGuardianId !== null && !$autoUnlinkSameGuardian) {
                    throw new \DomainException('guardian_role_required');
                }
                // Role changed away from guardian: cleanly unlink without deleting the guardian record
                $newGuardianId = null;
            } elseif ($syncGuardian) {
                $newGuardianId = $requestedGuardianId;
            } else {
                // Quick update does not submit guardian link fields: preserve existing link
                $newGuardianId = $oldGuardianId;
            }

            if ($newGuardianId !== null) {
                $this->assertGuardianAvailable($pdo, $newGuardianId, $id);
            }

            // Keep both guardians.user_id and users.guardian_id strictly synchronized (1-to-1)
            $this->syncGuardianLink($pdo, $id, $newGuardianId);

            $newStatus = (string) ($data['status'] ?? $existing['status']);
            $newPassword = (string) ($data['new_password'] ?? '');
            $roleChanged = $targetRoleId !== (int) $existing['role_id'];
            $guardianChanged = $newGuardianId !== $oldGuardianId;
            $shouldBumpTokenVersion = ($newStatus !== 'active') || ($newPassword !== '') || $roleChanged || $guardianChanged;

            $currentTokenVersion = (int) ($existing['token_version'] ?? 0);
            $nextTokenVersion = $shouldBumpTokenVersion ? ($currentTokenVersion + 1) : $currentTokenVersion;

            $stmt = $pdo->prepare(
                'UPDATE users
                 SET role_id = :rid,
                     guardian_id = :gid,
                     full_name = :name,
                     email = :email,
                     phone = :phone,
                     status = :status,
                     preferred_lang = :lang,
                     token_version = :tv
                 WHERE id = :id'
            );
            $stmt->execute([
                ':rid' => $targetRoleId,
                ':gid' => $newGuardianId,
                ':name' => $data['full_name'] ?? $existing['full_name'],
                ':email' => $email,
                ':phone' => $data['phone'] ?? $existing['phone'],
                ':status' => $newStatus,
                ':lang' => $data['preferred_lang'] ?? $existing['preferred_lang'],
                ':tv' => $nextTokenVersion,
                ':id' => $id,
            ]);

            if ($newPassword !== '') {
                $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id')
                    ->execute([':h' => password_hash($newPassword, PASSWORD_BCRYPT), ':id' => $id]);
            }

            if (!empty($data['sync_camps'])) {
                $this->syncCampAssignments($pdo, $id, $data['camp_ids'] ?? []);
            }
            if (!empty($data['sync_initiatives'])) {
                $this->syncInitiativeAssignments($pdo, $id, $data['initiative_ids'] ?? []);
            }

            $pdo->commit();
            return [
                'token_version_bumped' => $shouldBumpTokenVersion,
                'new_token_version' => $nextTokenVersion,
            ];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    private function assertGuardianAvailable(PDO $pdo, int $guardianId, ?int $forUserId): void
    {
        $gStmt = $pdo->prepare('SELECT id, user_id FROM guardians WHERE id = :gid LIMIT 1 FOR UPDATE');
        $gStmt->execute([':gid' => $guardianId]);
        $gRow = $gStmt->fetch(PDO::FETCH_ASSOC);
        if (!$gRow) {
            throw new \DomainException('guardian_not_found');
        }
        if ($gRow['user_id'] !== null && ($forUserId === null || (int) $gRow['user_id'] !== $forUserId)) {
            throw new \DomainException('guardian_already_linked');
        }

        if ($forUserId === null) {
            $uCheck = $pdo->prepare('SELECT id FROM users WHERE guardian_id = :gid LIMIT 1 FOR UPDATE');
            $uCheck->execute([':gid' => $guardianId]);
        } else {
            $uCheck = $pdo->prepare('SELECT id FROM users WHERE guardian_id = :gid AND id != :uid LIMIT 1 FOR UPDATE');
            $uCheck->execute([':gid' => $guardianId, ':uid' => $forUserId]);
        }
        if ($uCheck->fetchColumn()) {
            throw new \DomainException('guardian_already_linked');
        }
    }

    private function syncGuardianLink(PDO $pdo, int $userId, ?int $guardianId): void
    {
        // Clear any previous guardian records pointing to this user (never deleting guardian or orphan rows)
        if ($guardianId === null) {
            $pdo->prepare('UPDATE guardians SET user_id = NULL WHERE user_id = :uid')
                ->execute([':uid' => $userId]);
            return;
        }

        $pdo->prepare('UPDATE guardians SET user_id = NULL WHERE user_id = :uid AND id != :gid')
            ->execute([':uid' => $userId, ':gid' => $guardianId]);

        $pdo->prepare('UPDATE guardians SET user_id = :uid WHERE id = :gid')
            ->execute([':uid' => $userId, ':gid' => $guardianId]);
    }

    private function syncCampAssignments(PDO $pdo, int $userId, array $campIds): void
    {
        $cleanIds = array_values(array_unique(array_filter(array_map('intval', $campIds), static fn (int $cid) => $cid > 0)));
        $pdo->prepare('DELETE FROM camp_users WHERE user_id = :u')->execute([':u' => $userId]);
        $insC = $pdo->prepare('INSERT IGNORE INTO camp_users (user_id, camp_id) VALUES (:u, :c)');
        foreach ($cleanIds as $cid) {
            $insC->execute([':u' => $userId, ':c' => $cid]);
        }

        // Keep camps.manager_user_id consistent if a camp assignment is explicitly removed
        if (empty($cleanIds)) {
            $pdo->prepare('UPDATE camps SET manager_user_id = NULL WHERE manager_user_id = :u')
                ->execute([':u' => $userId]);
        } else {
            $placeholders = implode(',', array_fill(0, count($cleanIds), '?'));
            $stmt = $pdo->prepare("UPDATE camps SET manager_user_id = NULL WHERE manager_user_id = ? AND id NOT IN ($placeholders)");
            $stmt->execute(array_merge([$userId], $cleanIds));
        }
    }

    private function syncInitiativeAssignments(PDO $pdo, int $userId, array $initiativeIds): void
    {
        $cleanIds = array_values(array_unique(array_filter(array_map('intval', $initiativeIds), static fn (int $iid) => $iid > 0)));
        $pdo->prepare('DELETE FROM user_initiative_assignments WHERE user_id = :u')->execute([':u' => $userId]);
        $insI = $pdo->prepare('INSERT IGNORE INTO user_initiative_assignments (user_id, initiative_id) VALUES (:u, :i)');
        foreach ($cleanIds as $iid) {
            $insI->execute([':u' => $userId, ':i' => $iid]);
        }

        // Keep initiatives.manager_user_id consistent if an initiative assignment is explicitly removed
        if (empty($cleanIds)) {
            $pdo->prepare('UPDATE initiatives SET manager_user_id = NULL WHERE manager_user_id = :u')
                ->execute([':u' => $userId]);
        } else {
            $placeholders = implode(',', array_fill(0, count($cleanIds), '?'));
            $stmt = $pdo->prepare("UPDATE initiatives SET manager_user_id = NULL WHERE manager_user_id = ? AND id NOT IN ($placeholders)");
            $stmt->execute(array_merge([$userId], $cleanIds));
        }
    }
}
