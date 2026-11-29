<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class AuditLog extends BaseModel
{
    protected string $table = 'audit_logs';

    public function recent(int $limit = 150): array
    {
        $stmt = $this->db()->prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT :lim');
        $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }
}
