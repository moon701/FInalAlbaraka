<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Camp extends BaseModel
{
    protected string $table = 'camps';

    public function allScoped(?array $allowedCampIds = null): array
    {
        $sql = 'SELECT c.*, u.full_name AS manager_name,
                       (SELECT COUNT(*) FROM beneficiaries b WHERE b.camp_id = c.id AND b.status != "archived") AS beneficiary_count,
                       (SELECT COUNT(*) FROM families f WHERE f.camp_id = c.id AND f.archived = 0) AS family_count
                FROM camps c
                LEFT JOIN users u ON u.id = c.manager_user_id';
        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " WHERE c.id IN ($in)";
        }
        $sql .= ' ORDER BY c.id ASC';
        return $this->db()->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function create(array $data): int
    {
        $code = $data['camp_code'] ?: 'CMP-' . str_pad((string) random_int(10, 999), 3, '0', STR_PAD_LEFT);
        $stmt = $this->db()->prepare(
            'INSERT INTO camps (camp_code, name_ar, name_en, location_ar, location_en, manager_user_id, capacity, status, notes)
             VALUES (:code, :nar, :nen, :lar, :len, :mid, :cap, :st, :notes)'
        );
        $stmt->execute([
            ':code' => $code,
            ':nar' => $data['name_ar'],
            ':nen' => $data['name_en'],
            ':lar' => $data['location_ar'],
            ':len' => $data['location_en'],
            ':mid' => !empty($data['manager_user_id']) ? (int) $data['manager_user_id'] : null,
            ':cap' => max(1, (int) ($data['capacity'] ?? 100)),
            ':st' => $data['status'] ?? 'active',
            ':notes' => $data['notes'] ?? '',
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function updateCamp(int $id, array $data): void
    {
        $stmt = $this->db()->prepare(
            'UPDATE camps SET name_ar = :nar, name_en = :nen, location_ar = :lar, location_en = :len,
             manager_user_id = :mid, capacity = :cap, status = :st, notes = :notes WHERE id = :id'
        );
        $stmt->execute([
            ':nar' => $data['name_ar'],
            ':nen' => $data['name_en'],
            ':lar' => $data['location_ar'],
            ':len' => $data['location_en'],
            ':mid' => !empty($data['manager_user_id']) ? (int) $data['manager_user_id'] : null,
            ':cap' => max(1, (int) ($data['capacity'] ?? 100)),
            ':st' => $data['status'] ?? 'active',
            ':notes' => $data['notes'] ?? '',
            ':id' => $id,
        ]);
    }

    public function activities(?array $allowedCampIds = null): array
    {
        $sql = 'SELECT ca.*, c.name_ar AS camp_name_ar, c.name_en AS camp_name_en
                FROM camp_activities ca
                INNER JOIN camps c ON c.id = ca.camp_id';
        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " WHERE ca.camp_id IN ($in)";
        }
        $sql .= ' ORDER BY ca.activity_date DESC, ca.id DESC';
        return $this->db()->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function addActivity(array $data): int
    {
        $stmt = $this->db()->prepare(
            'INSERT INTO camp_activities (camp_id, title_ar, title_en, category, activity_date, participants_count, status, notes)
             VALUES (:cid, :tar, :ten, :cat, :dt, :pc, :st, :notes)'
        );
        $stmt->execute([
            ':cid' => (int) $data['camp_id'],
            ':tar' => $data['title_ar'],
            ':ten' => $data['title_en'],
            ':cat' => $data['category'] ?? 'relief',
            ':dt' => $data['activity_date'],
            ':pc' => max(0, (int) ($data['participants_count'] ?? 0)),
            ':st' => $data['status'] ?? 'planned',
            ':notes' => $data['notes'] ?? '',
        ]);
        return (int) $this->db()->lastInsertId();
    }
}
