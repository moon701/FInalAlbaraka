<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Pure PHP 8+ Authentication & Session Security Service.
 * Uses native password_hash (bcrypt) / password_verify, token_version invalidation, and idle timeout.
 */
final class AuthService
{
    private static ?array $cachedUser = null;
    private static bool $resolved = false;

    public static function isAdminClaimed(): bool
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->query('SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = "super_admin"');
        $adminCount = (int) $stmt->fetchColumn();
        if ($adminCount > 0) {
            return true;
        }
        $s = $pdo->prepare('SELECT setting_value FROM system_settings WHERE setting_key = "admin_claimed" LIMIT 1');
        $s->execute();
        return $s->fetchColumn() === '1';
    }

    public static function currentUser(): ?array
    {
        if (self::$resolved) {
            return self::$cachedUser;
        }
        self::$resolved = true;

        $uid = (int) ($_SESSION['user_id'] ?? 0);
        $tv = (int) ($_SESSION['token_version'] ?? -1);
        $lastActivity = (int) ($_SESSION['last_activity'] ?? 0);
        $inactivityLimit = (int) ($GLOBALS['appConfig']['session']['inactivity_timeout'] ?? 3600);

        if ($uid <= 0 || $tv < 0) {
            self::$cachedUser = null;
            return null;
        }

        if ($lastActivity > 0 && (time() - $lastActivity) > $inactivityLimit) {
            self::clearSession();
            self::$cachedUser = null;
            return null;
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT u.*, r.slug AS role_slug, r.name_ar AS role_name_ar, r.name_en AS role_name_en
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $uid]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user || $user['status'] !== 'active' || (int) $user['token_version'] !== $tv) {
            self::clearSession();
            self::$cachedUser = null;
            return null;
        }

        $_SESSION['last_activity'] = time();
        $user['permissions'] = PermissionService::permissionsForRole((string) $user['role_slug']);
        $user['assigned_camp_ids'] = PermissionService::assignedCampIds((int) $user['id']);
        $user['assigned_initiative_ids'] = PermissionService::assignedInitiativeIds((int) $user['id']);
        unset($user['password_hash'], $user['reset_token_hash']);

        self::$cachedUser = $user;
        return $user;
    }

    public static function attemptLogin(string $email, string $password): array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT u.*, r.slug AS role_slug, r.name_ar AS role_name_ar, r.name_en AS role_name_en
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE LOWER(u.email) = LOWER(:email) LIMIT 1'
        );
        $stmt->execute([':email' => trim($email)]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            AuditService::log(null, 'LOGIN_FAILED', 'auth', trim($email), 'Invalid email or password.');
            return ['ok' => false, 'reason' => 'invalid_credentials'];
        }

        if ($user['status'] !== 'active') {
            AuditService::log(null, 'LOGIN_BLOCKED', 'auth', (string) $user['id'], 'Account status: ' . $user['status']);
            return ['ok' => false, 'reason' => 'account_inactive'];
        }

        // Rehash if needed
        if (password_needs_rehash((string) $user['password_hash'], PASSWORD_BCRYPT)) {
            $newHash = password_hash($password, PASSWORD_BCRYPT);
            $pdo->prepare('UPDATE users SET password_hash = :h WHERE id = :id')
                ->execute([':h' => $newHash, ':id' => $user['id']]);
        }

        $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = :id')
            ->execute([':id' => $user['id']]);

        self::establishSession($user);
        AuditService::log(self::$cachedUser, 'LOGIN_SUCCESS', 'user', (string) $user['id'], 'Signed in via web form.');

        return ['ok' => true, 'user' => self::$cachedUser];
    }

    public static function bootstrapSuperAdmin(
        string $fullName,
        string $email,
        string $password,
        string $passcode,
        bool $seedOtherRolesDemo = false
    ): array {
        if (self::isAdminClaimed()) {
            return ['ok' => false, 'error' => 'already_claimed'];
        }

        $configuredPasscode = trim((string) ($GLOBALS['appConfig']['bootstrap_passcode'] ?? ''));
        if ($configuredPasscode === '') {
            return ['ok' => false, 'error' => 'passcode_not_configured'];
        }
        if (!hash_equals($configuredPasscode, $passcode)) {
            return ['ok' => false, 'error' => 'invalid_passcode'];
        }

        $pdo = Database::getConnection();
        $roleStmt = $pdo->prepare('SELECT id FROM roles WHERE slug = "super_admin" LIMIT 1');
        $roleStmt->execute();
        $superAdminRoleId = (int) $roleStmt->fetchColumn();
        if ($superAdminRoleId <= 0) {
            return ['ok' => false, 'error' => 'missing_role'];
        }

        $pdo->beginTransaction();
        try {
            $hash = password_hash($password, PASSWORD_BCRYPT);
            $ins = $pdo->prepare(
                'INSERT INTO users (role_id, full_name, email, phone, password_hash, status, preferred_lang, token_version)
                 VALUES (:rid, :name, :email, :phone, :hash, "active", "ar", 1)'
            );
            $ins->execute([
                ':rid' => $superAdminRoleId,
                ':name' => trim($fullName),
                ':email' => strtolower(trim($email)),
                ':phone' => '+970-59-100-0001',
                ':hash' => $hash,
            ]);
            $adminId = (int) $pdo->lastInsertId();

            $pdo->prepare(
                'INSERT INTO system_settings (setting_key, setting_value) VALUES ("admin_claimed", "1")
                 ON DUPLICATE KEY UPDATE setting_value = "1"'
            )->execute();

            // Optionally provision demo test accounts for the other 8 academic roles using the chosen setup password
            if ($seedOtherRolesDemo) {
                self::createAcademicRoleAccounts($pdo, $hash);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            return ['ok' => false, 'error' => 'db_error', 'message' => $e->getMessage()];
        }

        $uStmt = $pdo->prepare(
            'SELECT u.*, r.slug AS role_slug, r.name_ar AS role_name_ar, r.name_en AS role_name_en
             FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = :id'
        );
        $uStmt->execute([':id' => $adminId]);
        $admin = $uStmt->fetch(PDO::FETCH_ASSOC);
        self::establishSession($admin);
        AuditService::log(self::$cachedUser, 'ADMIN_BOOTSTRAP', 'user', (string) $adminId, 'Initial Super Administrator claimed.');

        return ['ok' => true, 'user' => self::$cachedUser];
    }

    private static function createAcademicRoleAccounts(PDO $pdo, string $passwordHash): void
    {
        $rolesMap = [];
        foreach ($pdo->query('SELECT id, slug FROM roles')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $rolesMap[$r['slug']] = (int) $r['id'];
        }

        $accounts = [
            ['slug' => 'initiative_manager', 'name' => 'ديالا شعث (مديرة المبادرات)', 'email' => 'initiatives@albaraka.local', 'phone' => '+970-59-100-0002', 'guardian_id' => null, 'camp_id' => null, 'initiative_id' => 1],
            ['slug' => 'camp_manager', 'name' => 'محمود أبو عاصي (مدير المخيم)', 'email' => 'campmanager@albaraka.local', 'phone' => '+970-59-100-0005', 'guardian_id' => null, 'camp_id' => 1, 'initiative_id' => null],
            ['slug' => 'accountant', 'name' => 'حسام عبد الرحمن (المحاسب)', 'email' => 'accountant@albaraka.local', 'phone' => '+970-59-100-0003', 'guardian_id' => null, 'camp_id' => null, 'initiative_id' => null],
            ['slug' => 'data_entry', 'name' => 'ندى العكلوك (إدخال البيانات)', 'email' => 'dataentry@albaraka.local', 'phone' => '+970-59-100-0004', 'guardian_id' => null, 'camp_id' => null, 'initiative_id' => null],
            ['slug' => 'guardian', 'name' => 'أمينة خليل النجار (ولية أمر)', 'email' => 'guardian@albaraka.local', 'phone' => '+970-59-000-1101', 'guardian_id' => 1, 'camp_id' => null, 'initiative_id' => null],
            ['slug' => 'donor', 'name' => 'طارق محمود السالم (متبرع)', 'email' => 'donor@albaraka.local', 'phone' => '+970-59-555-0101', 'guardian_id' => null, 'camp_id' => null, 'initiative_id' => null],
            ['slug' => 'sponsor', 'name' => 'سارة عبد الكريم (كفيلة يتيم)', 'email' => 'sponsor@albaraka.local', 'phone' => '+970-59-555-0102', 'guardian_id' => null, 'camp_id' => null, 'initiative_id' => null],
            ['slug' => 'volunteer', 'name' => 'ليان محمد الشوا (متطوعة)', 'email' => 'volunteer@albaraka.local', 'phone' => '+970-59-444-1010', 'guardian_id' => null, 'camp_id' => null, 'initiative_id' => null],
        ];

        $ins = $pdo->prepare(
            'INSERT IGNORE INTO users (role_id, guardian_id, full_name, email, phone, password_hash, status, preferred_lang, token_version)
             VALUES (:rid, :gid, :name, :email, :phone, :hash, "active", "ar", 1)'
        );

        foreach ($accounts as $acc) {
            $rid = $rolesMap[$acc['slug']] ?? 0;
            if ($rid <= 0) {
                continue;
            }
            $ins->execute([
                ':rid' => $rid,
                ':gid' => $acc['guardian_id'],
                ':name' => $acc['name'],
                ':email' => $acc['email'],
                ':phone' => $acc['phone'],
                ':hash' => $passwordHash,
            ]);
            $uid = (int) $pdo->lastInsertId();
            if ($uid > 0 && $acc['camp_id']) {
                $pdo->prepare('INSERT IGNORE INTO camp_users (user_id, camp_id) VALUES (:u, :c)')
                    ->execute([':u' => $uid, ':c' => $acc['camp_id']]);
            }
            if ($uid > 0 && $acc['initiative_id']) {
                $pdo->prepare('INSERT IGNORE INTO user_initiative_assignments (user_id, initiative_id) VALUES (:u, :i)')
                    ->execute([':u' => $uid, ':i' => $acc['initiative_id']]);
            }
            if ($uid > 0 && $acc['guardian_id']) {
                $pdo->prepare('UPDATE guardians SET user_id = :u WHERE id = :g AND user_id IS NULL')
                    ->execute([':u' => $uid, ':g' => $acc['guardian_id']]);
            }
        }
    }

    public static function registerPublicAccount(
        string $fullName,
        string $email,
        string $phone,
        string $password,
        string $requestedRole
    ): array {
        $allowedPublicRoles = ['donor', 'sponsor', 'volunteer'];
        if (!in_array($requestedRole, $allowedPublicRoles, true)) {
            $requestedRole = 'donor';
        }

        $pdo = Database::getConnection();
        $dup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(:e) LIMIT 1');
        $dup->execute([':e' => trim($email)]);
        if ($dup->fetchColumn()) {
            return ['ok' => false, 'error' => 'email_exists'];
        }

        $roleStmt = $pdo->prepare('SELECT id FROM roles WHERE slug = :s LIMIT 1');
        $roleStmt->execute([':s' => $requestedRole]);
        $roleId = (int) $roleStmt->fetchColumn();
        if ($roleId <= 0) {
            return ['ok' => false, 'error' => 'invalid_role'];
        }

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $ins = $pdo->prepare(
            'INSERT INTO users (role_id, full_name, email, phone, password_hash, status, preferred_lang, token_version)
             VALUES (:rid, :name, :email, :phone, :hash, "active", :lang, 1)'
        );
        $ins->execute([
            ':rid' => $roleId,
            ':name' => trim($fullName),
            ':email' => strtolower(trim($email)),
            ':phone' => trim($phone),
            ':hash' => $hash,
            ':lang' => ($_SESSION['lang'] ?? 'ar') === 'en' ? 'en' : 'ar',
        ]);
        $newId = (int) $pdo->lastInsertId();

        $uStmt = $pdo->prepare(
            'SELECT u.*, r.slug AS role_slug, r.name_ar AS role_name_ar, r.name_en AS role_name_en
             FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE u.id = :id'
        );
        $uStmt->execute([':id' => $newId]);
        $user = $uStmt->fetch(PDO::FETCH_ASSOC);

        self::establishSession($user);
        AuditService::log(self::$cachedUser, 'USER_REGISTERED', 'user', (string) $newId, 'Public registration as ' . $requestedRole);

        return ['ok' => true, 'user' => self::$cachedUser];
    }

    public static function createPasswordResetToken(string $email): ?string
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(:e) AND status = "active" LIMIT 1');
        $stmt->execute([':e' => trim($email)]);
        $uid = (int) $stmt->fetchColumn();
        if ($uid <= 0) {
            return null;
        }
        $rawToken = bin2hex(random_bytes(24));
        $tokenHash = hash('sha256', $rawToken);
        $pdo->prepare('UPDATE users SET reset_token_hash = :h, reset_expires_at = DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE id = :id')
            ->execute([':h' => $tokenHash, ':id' => $uid]);
        AuditService::log(null, 'PASSWORD_RESET_REQUESTED', 'user', (string) $uid, 'Reset token issued.');
        return $rawToken;
    }

    public static function resetPasswordWithToken(string $rawToken, string $newPassword): bool
    {
        $hash = hash('sha256', trim($rawToken));
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT id FROM users WHERE reset_token_hash = :h AND reset_expires_at > NOW() AND status = "active" LIMIT 1'
        );
        $stmt->execute([':h' => $hash]);
        $uid = (int) $stmt->fetchColumn();
        if ($uid <= 0) {
            return false;
        }
        $newPassHash = password_hash($newPassword, PASSWORD_BCRYPT);
        $pdo->prepare(
            'UPDATE users SET password_hash = :ph, reset_token_hash = NULL, reset_expires_at = NULL, token_version = token_version + 1 WHERE id = :id'
        )->execute([':ph' => $newPassHash, ':id' => $uid]);
        AuditService::log(null, 'PASSWORD_RESET_COMPLETED', 'user', (string) $uid, 'Password updated via reset token.');
        return true;
    }

    public static function changeOwnPassword(int $userId, string $currentPassword, string $newPassword): array
    {
        if (strlen($newPassword) < 8) {
            return ['ok' => false, 'error' => 'password_too_short'];
        }

        $pdo = Database::getConnection();
        $newTokenVersion = null;
        $invalidCurrentPassword = false;
        $accountUnavailable = false;

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT id, password_hash, status, token_version FROM users WHERE id = :id LIMIT 1 FOR UPDATE');
            $stmt->execute([':id' => $userId]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$row || $row['status'] !== 'active') {
                $pdo->rollBack();
                $accountUnavailable = true;
            } elseif (!password_verify($currentPassword, (string) $row['password_hash'])) {
                $pdo->rollBack();
                $invalidCurrentPassword = true;
            } else {
                $newHash = password_hash($newPassword, PASSWORD_BCRYPT);
                $upd = $pdo->prepare(
                    'UPDATE users
                     SET password_hash = :ph,
                         reset_token_hash = NULL,
                         reset_expires_at = NULL,
                         token_version = token_version + 1
                     WHERE id = :id'
                );
                $upd->execute([':ph' => $newHash, ':id' => $userId]);

                $tvStmt = $pdo->prepare('SELECT token_version FROM users WHERE id = :id LIMIT 1');
                $tvStmt->execute([':id' => $userId]);
                $confirmedTv = $tvStmt->fetchColumn();
                if ($confirmedTv === false) {
                    throw new \RuntimeException('Failed to confirm updated token_version.');
                }
                $newTokenVersion = (int) $confirmedTv;

                $pdo->commit();
            }
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            return ['ok' => false, 'error' => 'db_error'];
        }

        if ($accountUnavailable) {
            return ['ok' => false, 'error' => 'account_unavailable'];
        }

        if ($invalidCurrentPassword) {
            AuditService::log(self::$cachedUser, 'PASSWORD_CHANGE_FAILED', 'user', (string) $userId, 'Invalid current password supplied.');
            return ['ok' => false, 'error' => 'invalid_current_password'];
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
        $_SESSION['token_version'] = $newTokenVersion;
        $_SESSION['last_activity'] = time();

        if (self::$cachedUser !== null && (int) (self::$cachedUser['id'] ?? 0) === $userId) {
            self::$cachedUser['token_version'] = $newTokenVersion;
        }
        self::$resolved = false;

        AuditService::log(self::currentUser(), 'PASSWORD_CHANGED', 'user', (string) $userId, 'User updated own password via portal profile.');
        return ['ok' => true];
    }

    public static function establishSession(array $userRow): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
        $_SESSION['user_id'] = (int) $userRow['id'];
        $_SESSION['token_version'] = (int) $userRow['token_version'];
        $_SESSION['last_activity'] = time();
        $_SESSION['lang'] = in_array($userRow['preferred_lang'] ?? '', ['ar', 'en'], true)
            ? $userRow['preferred_lang']
            : ($_SESSION['lang'] ?? 'ar');

        $userRow['permissions'] = PermissionService::permissionsForRole((string) $userRow['role_slug']);
        $userRow['assigned_camp_ids'] = PermissionService::assignedCampIds((int) $userRow['id']);
        $userRow['assigned_initiative_ids'] = PermissionService::assignedInitiativeIds((int) $userRow['id']);
        unset($userRow['password_hash'], $userRow['reset_token_hash']);
        self::$cachedUser = $userRow;
        self::$resolved = true;
    }

    public static function logout(): void
    {
        $user = self::currentUser();
        if ($user) {
            $pdo = Database::getConnection();
            $pdo->prepare('UPDATE users SET token_version = token_version + 1 WHERE id = :id')
                ->execute([':id' => (int) $user['id']]);
            AuditService::log($user, 'LOGOUT', 'user', (string) $user['id'], 'Signed out cleanly.');
        }
        self::clearSession();
    }

    private static function clearSession(): void
    {
        unset($_SESSION['user_id'], $_SESSION['token_version'], $_SESSION['last_activity']);
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
        self::$cachedUser = null;
        self::$resolved = true;
    }
}
