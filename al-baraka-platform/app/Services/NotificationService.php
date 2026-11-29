<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use PDO;

/**
 * Notification Service handling in-app notifications and optional future AWS SES delivery metadata.
 */
final class NotificationService
{
    public function send(
        int $userId,
        string $titleAr,
        string $titleEn,
        string $bodyAr,
        string $bodyEn,
        ?string $relatedEntity = null,
        string|int|null $relatedId = null
    ): void {
        $pdo = Database::getConnection();
        $channel = !empty($GLOBALS['appConfig']['aws_optional']['ses_sender']) ? 'both' : 'in_app';
        $stmt = $pdo->prepare(
            'INSERT INTO notifications (user_id, title_ar, title_en, body_ar, body_en, channel, is_read, related_entity, related_id)
             VALUES (:uid, :tar, :ten, :bar, :ben, :channel, 0, :rel_entity, :rel_id)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':tar' => $titleAr,
            ':ten' => $titleEn,
            ':bar' => $bodyAr,
            ':ben' => $bodyEn,
            ':channel' => $channel,
            ':rel_entity' => $relatedEntity,
            ':rel_id' => $relatedId !== null ? (string) $relatedId : null,
        ]);
    }

    public function notifyRole(
        string $roleSlug,
        string $titleAr,
        string $titleEn,
        string $bodyAr,
        string $bodyEn,
        ?string $relatedEntity = null,
        string|int|null $relatedId = null
    ): void {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT u.id FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE r.slug = :slug AND u.status = "active"'
        );
        $stmt->execute([':slug' => $roleSlug]);
        foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $uid) {
            $this->send((int) $uid, $titleAr, $titleEn, $bodyAr, $bodyEn, $relatedEntity, $relatedId);
        }
    }

    public function forUser(int $userId, int $limit = 15): array
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT * FROM notifications WHERE user_id = :uid ORDER BY created_at DESC LIMIT :lim'
        );
        $stmt->bindValue(':uid', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function unreadCount(int $userId): int
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM notifications WHERE user_id = :uid AND is_read = 0');
        $stmt->execute([':uid' => $userId]);
        return (int) $stmt->fetchColumn();
    }

    public function markRead(int $notificationId, int $userId): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE id = :id AND user_id = :uid');
        $stmt->execute([':id' => $notificationId, ':uid' => $userId]);
    }

    public function markAllRead(int $userId): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE user_id = :uid AND is_read = 0');
        $stmt->execute([':uid' => $userId]);
    }
}
