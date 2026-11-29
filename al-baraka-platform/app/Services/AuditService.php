<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;

/**
 * Immutable Audit Trail logger persisting security & operational events to MySQL.
 */
final class AuditService
{
    public static function log(
        ?array $actor,
        string $action,
        string $entityType,
        string|int $entityId,
        string $details = ''
    ): void {
        try {
            $pdo = Database::getConnection();
            $stmt = $pdo->prepare(
                'INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details, ip_address)
                 VALUES (:uid, :name, :role, :action, :etype, :eid, :details, :ip)'
            );
            $stmt->execute([
                ':uid' => $actor ? (int) $actor['id'] : null,
                ':name' => $actor ? (string) $actor['full_name'] : 'System',
                ':role' => $actor ? (string) $actor['role_slug'] : 'system',
                ':action' => $action,
                ':etype' => $entityType,
                ':eid' => (string) $entityId,
                ':details' => $details,
                ':ip' => (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'),
            ]);
        } catch (\Throwable) {
            // Never crash application flow if audit log write experiences transient lock
        }
    }
}
