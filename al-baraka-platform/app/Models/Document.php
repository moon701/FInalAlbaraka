<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

/**
 * Manages private uploaded documents for families (family_doc) and beneficiaries (beneficiary_doc).
 */
final class Document extends BaseModel
{
    protected string $table = 'uploaded_documents';

    public const ALLOWED_ADMIN_OWNER_TYPES = ['family_doc', 'beneficiary_doc'];

    public function createDocument(array $data): int
    {
        $stmt = $this->db()->prepare(
            'INSERT INTO uploaded_documents
             (owner_type, owner_id, original_filename, mime_type, file_size_bytes, storage_provider, storage_key, checksum_sha256, uploaded_by_user_id)
             VALUES (:otype, :oid, :orig, :mime, :size, :prov, :skey, :sha, :uid)'
        );
        $stmt->execute([
            ':otype' => $data['owner_type'],
            ':oid' => (int) $data['owner_id'],
            ':orig' => $data['original_filename'],
            ':mime' => $data['mime_type'],
            ':size' => (int) $data['file_size_bytes'],
            ':prov' => $data['storage_provider'] ?? 'local_private',
            ':skey' => $data['storage_key'],
            ':sha' => $data['checksum_sha256'] ?? null,
            ':uid' => !empty($data['uploaded_by_user_id']) ? (int) $data['uploaded_by_user_id'] : null,
        ]);
        return (int) $this->db()->lastInsertId();
    }

    /**
     * @param int[] $ownerIds
     * @return array<int, array<int, array<string, mixed>>>
     */
    public function forOwnersMap(string $ownerType, array $ownerIds): array
    {
        if (!in_array($ownerType, self::ALLOWED_ADMIN_OWNER_TYPES, true)) {
            return [];
        }
        $cleanIds = array_values(array_unique(array_filter(array_map('intval', $ownerIds), static fn (int $id) => $id > 0)));
        if (empty($cleanIds)) {
            return [];
        }

        $placeholders = implode(',', array_fill(0, count($cleanIds), '?'));
        $sql = "SELECT d.*, u.full_name AS uploaded_by_name
                FROM uploaded_documents d
                LEFT JOIN users u ON u.id = d.uploaded_by_user_id
                WHERE d.owner_type = ? AND d.owner_id IN ($placeholders)
                ORDER BY d.id DESC";
        $stmt = $this->db()->prepare($sql);
        $stmt->execute(array_merge([$ownerType], $cleanIds));
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $grouped = [];
        foreach ($rows as $row) {
            $oid = (int) $row['owner_id'];
            $grouped[$oid][] = $row;
        }
        return $grouped;
    }

    public function findAdminDocument(int $id): ?array
    {
        $stmt = $this->db()->prepare(
            "SELECT * FROM uploaded_documents
             WHERE id = :id AND owner_type IN ('family_doc', 'beneficiary_doc')
             LIMIT 1"
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }
}
