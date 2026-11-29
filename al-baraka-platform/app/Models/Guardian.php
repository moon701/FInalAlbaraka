<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Guardian extends BaseModel
{
    protected string $table = 'guardians';

    public function allScoped(?array $allowedCampIds = null, array $filters = []): array
    {
        $sql = 'SELECT g.*, c.name_ar AS camp_name_ar, c.name_en AS camp_name_en,
                       u.id AS linked_user_id, u.full_name AS linked_user_name,
                       u.email AS linked_user_email, u.status AS linked_user_status,
                       (SELECT COUNT(*) FROM beneficiaries b WHERE b.guardian_id = g.id) AS children_count,
                       (SELECT COUNT(*) FROM families f WHERE f.guardian_id = g.id) AS families_count,
                       (SELECT COUNT(*) FROM guardian_requests gr WHERE gr.guardian_id = g.id) AS requests_count
                FROM guardians g
                LEFT JOIN camps c ON c.id = g.camp_id
                LEFT JOIN users u ON u.id = g.user_id
                WHERE 1=1';
        $params = [];
        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " AND g.camp_id IN ($in)";
        }
        if (!empty($filters['q'])) {
            $like = '%' . trim((string) $filters['q']) . '%';
            $sql .= ' AND (g.guardian_code LIKE :q1 OR g.full_name LIKE :q2 OR g.national_id LIKE :q3 OR g.phone LIKE :q4 OR u.email LIKE :q5)';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
            $params[':q5'] = $like;
        }
        if (!empty($filters['camp_id'])) {
            $sql .= ' AND g.camp_id = :filter_cid';
            $params[':filter_cid'] = (int) $filters['camp_id'];
        }
        $statusFilter = (string) ($filters['status'] ?? '');
        if (in_array($statusFilter, ['active', 'pending_review', 'archived'], true)) {
            $sql .= ' AND g.status = :filter_st';
            $params[':filter_st'] = $statusFilter;
        } elseif ($statusFilter === 'non_archived') {
            $sql .= " AND g.status != 'archived'";
        }

        $sql .= ' ORDER BY g.id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function existsByNationalId(string $nid, ?int $excludeId = null): bool
    {
        $sql = 'SELECT id FROM guardians WHERE national_id = :nid';
        $params = [':nid' => trim($nid)];
        if ($excludeId !== null) {
            $sql .= ' AND id != :eid';
            $params[':eid'] = $excludeId;
        }
        $stmt = $this->db()->prepare($sql . ' LIMIT 1');
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function create(array $data): int
    {
        $code = 'GRD-' . date('Y') . '-' . str_pad((string) random_int(100, 9999), 4, '0', STR_PAD_LEFT);
        $stmt = $this->db()->prepare(
            'INSERT INTO guardians (user_id, camp_id, guardian_code, full_name, national_id, phone, alt_phone, relationship, general_location, status)
             VALUES (:uid, :cid, :code, :name, :nid, :phone, :alt, :rel, :loc, :st)'
        );
        $stmt->execute([
            ':uid' => !empty($data['user_id']) ? (int) $data['user_id'] : null,
            ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
            ':code' => $code,
            ':name' => $data['full_name'],
            ':nid' => trim($data['national_id']),
            ':phone' => $data['phone'],
            ':alt' => $data['alt_phone'] ?? '',
            ':rel' => $data['relationship'],
            ':loc' => $data['general_location'],
            ':st' => $data['status'] ?? 'active',
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function updateGuardian(int $id, array $data): void
    {
        // Preserves guardians.user_id 1:1 linkage managed by UserController/User model.
        $stmt = $this->db()->prepare(
            'UPDATE guardians SET camp_id = :cid, full_name = :name, national_id = :nid, phone = :phone,
             alt_phone = :alt, relationship = :rel, general_location = :loc, status = :st WHERE id = :id'
        );
        $stmt->execute([
            ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
            ':name' => $data['full_name'],
            ':nid' => trim($data['national_id']),
            ':phone' => $data['phone'],
            ':alt' => $data['alt_phone'] ?? '',
            ':rel' => $data['relationship'],
            ':loc' => $data['general_location'],
            ':st' => $data['status'] ?? 'active',
            ':id' => $id,
        ]);
    }

    public function setStatus(int $id, string $status): void
    {
        if (!in_array($status, ['active', 'pending_review', 'archived'], true)) {
            throw new \InvalidArgumentException('Invalid guardian status');
        }
        $stmt = $this->db()->prepare('UPDATE guardians SET status = :st WHERE id = :id');
        $stmt->execute([':st' => $status, ':id' => $id]);
    }

    /**
     * Archives an active guardian inside a transaction while preserving 1:1 user_id linkage and historical records.
     * Prevents duplicate archiving and blocks archiving 'pending_review' records whose original status cannot be restored without schema changes.
     *
     * @return array{ok: bool, error?: string, row?: array<string, mixed>, previous_status?: string}
     */
    public function archiveGuardianSafely(int $id): array
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM guardians WHERE id = :id LIMIT 1 FOR UPDATE');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'not_found'];
            }

            $currentStatus = (string) ($row['status'] ?? '');
            if ($currentStatus === 'archived') {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'already_archived', 'row' => $row];
            }

            if ($currentStatus !== 'active') {
                $pdo->rollBack();
                return [
                    'ok' => false,
                    'error' => 'pending_review_cannot_archive',
                    'previous_status' => $currentStatus,
                    'row' => $row,
                ];
            }

            $pdo->prepare("UPDATE guardians SET status = 'archived' WHERE id = :id")
                ->execute([':id' => $id]);

            $pdo->commit();
            return ['ok' => true, 'previous_status' => $currentStatus, 'row' => $row];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Restores an archived guardian inside a transaction only if the record is actually archived and had no pending_review conflict.
     *
     * @return array{ok: bool, error?: string, row?: array<string, mixed>}
     */
    public function restoreGuardianSafely(int $id): array
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM guardians WHERE id = :id LIMIT 1 FOR UPDATE');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'not_found'];
            }

            if ((string) ($row['status'] ?? '') !== 'archived') {
                $pdo->rollBack();
                return ['ok' => false, 'error' => 'not_archived', 'row' => $row];
            }

            $pdo->prepare("UPDATE guardians SET status = 'active' WHERE id = :id")
                ->execute([':id' => $id]);

            $pdo->commit();
            return ['ok' => true, 'row' => $row];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array{beneficiaries: int, families: int, requests: int, has_user_link: bool}
     */
    public function hasHistoricalLinks(int $id): array
    {
        $pdo = $this->db();
        $bStmt = $pdo->prepare('SELECT COUNT(*) FROM beneficiaries WHERE guardian_id = :id');
        $bStmt->execute([':id' => $id]);
        $fStmt = $pdo->prepare('SELECT COUNT(*) FROM families WHERE guardian_id = :id');
        $fStmt->execute([':id' => $id]);
        $rStmt = $pdo->prepare('SELECT COUNT(*) FROM guardian_requests WHERE guardian_id = :id');
        $rStmt->execute([':id' => $id]);
        $uStmt = $pdo->prepare('SELECT user_id FROM guardians WHERE id = :id LIMIT 1');
        $uStmt->execute([':id' => $id]);
        $uid = $uStmt->fetchColumn();

        return [
            'beneficiaries' => (int) $bStmt->fetchColumn(),
            'families' => (int) $fStmt->fetchColumn(),
            'requests' => (int) $rStmt->fetchColumn(),
            'has_user_link' => !empty($uid),
        ];
    }

    public function deleteById(int $id): bool
    {
        // Historical integrity & 1:1 user linkage protection: hard delete disabled; use status = 'archived'.
        return false;
    }

    public function requests(?int $guardianId = null, ?array $allowedCampIds = null): array
    {
        $sql = 'SELECT gr.*, g.full_name AS guardian_name, g.guardian_code, g.camp_id
                FROM guardian_requests gr
                INNER JOIN guardians g ON g.id = gr.guardian_id
                WHERE 1=1';
        $params = [];
        if ($guardianId !== null) {
            $sql .= ' AND gr.guardian_id = :gid';
            $params[':gid'] = $guardianId;
        }
        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " AND g.camp_id IN ($in)";
        }
        $sql .= ' ORDER BY gr.id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function createRequest(int $guardianId, ?int $userId, array $data): int
    {
        $stmt = $this->db()->prepare(
            'INSERT INTO guardian_requests (guardian_id, user_id, request_type, subject, details, status)
             VALUES (:gid, :uid, :rtype, :subj, :details, "pending")'
        );
        $stmt->execute([
            ':gid' => $guardianId,
            ':uid' => $userId,
            ':rtype' => $data['request_type'] ?? 'assistance',
            ':subj' => $data['subject'],
            ':details' => $data['details'],
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function findRequestWithCamp(int $id): ?array
    {
        $stmt = $this->db()->prepare(
            'SELECT gr.*, g.camp_id
             FROM guardian_requests gr
             INNER JOIN guardians g ON g.id = gr.guardian_id
             WHERE gr.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function reviewRequest(int $id, string $status, string $staffNotes): void
    {
        $stmt = $this->db()->prepare(
            'UPDATE guardian_requests SET status = :st, staff_notes = :notes WHERE id = :id'
        );
        $stmt->execute([':st' => $status, ':notes' => $staffNotes, ':id' => $id]);
    }
}
