<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Beneficiary extends BaseModel
{
    protected string $table = 'beneficiaries';

    public function search(
        ?string $query = null,
        ?array $allowedCampIds = null,
        ?int $guardianId = null,
        array $filters = []
    ): array {
        $sql = 'SELECT b.*, f.family_code, f.head_name AS family_head,
                       g.guardian_code AS guardian_code, g.full_name AS guardian_name, g.phone AS guardian_phone,
                       c.name_ar AS camp_name_ar, c.name_en AS camp_name_en
                FROM beneficiaries b
                LEFT JOIN families f ON f.id = b.family_id
                LEFT JOIN guardians g ON g.id = b.guardian_id
                LEFT JOIN camps c ON c.id = b.camp_id
                WHERE 1=1';
        $params = [];

        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " AND b.camp_id IN ($in)";
        }
        if ($guardianId !== null) {
            $sql .= ' AND b.guardian_id = :gid';
            $params[':gid'] = $guardianId;
        }
        if ($query !== null && trim($query) !== '') {
            $sql .= ' AND (b.full_name LIKE :q OR b.national_id LIKE :q2 OR b.beneficiary_code LIKE :q3)';
            $like = '%' . trim($query) . '%';
            $params[':q'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
        }
        if (!empty($filters['family_id'])) {
            $sql .= ' AND b.family_id = :filter_fid';
            $params[':filter_fid'] = (int) $filters['family_id'];
        }
        if (!empty($filters['camp_id'])) {
            $sql .= ' AND b.camp_id = :filter_cid';
            $params[':filter_cid'] = (int) $filters['camp_id'];
        }
        $statusFilter = (string) ($filters['status'] ?? '');
        if (in_array($statusFilter, ['active', 'sponsored', 'graduated', 'archived'], true)) {
            $sql .= ' AND b.status = :filter_st';
            $params[':filter_st'] = $statusFilter;
        } elseif ($statusFilter === 'non_archived') {
            $sql .= " AND b.status != 'archived'";
        }

        $sql .= ' ORDER BY b.id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function existsByNationalId(string $nationalId, ?int $excludeId = null): bool
    {
        $sql = 'SELECT id FROM beneficiaries WHERE national_id = :nid';
        $params = [':nid' => trim($nationalId)];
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
        $pdo = $this->db();
        $familyId = !empty($data['family_id']) ? (int) $data['family_id'] : null;
        $code = 'BEN-' . date('Y') . '-' . str_pad((string) random_int(100, 9999), 4, '0', STR_PAD_LEFT);

        $pdo->beginTransaction();
        try {
            if ($familyId !== null) {
                $fStmt = $pdo->prepare('SELECT id FROM families WHERE id = :fid LIMIT 1 FOR UPDATE');
                $fStmt->execute([':fid' => $familyId]);
                if (!$fStmt->fetch(PDO::FETCH_ASSOC)) {
                    throw new \DomainException('family_not_found');
                }
            }

            $stmt = $pdo->prepare(
                'INSERT INTO beneficiaries (beneficiary_code, full_name, national_id, date_of_birth, gender, educational_level,
                 is_orphan, family_id, guardian_id, camp_id, general_location, status, registration_date, notes)
                 VALUES (:code, :name, :nid, :dob, :gender, :edu, :orphan, :fid, :gid, :cid, :loc, :st, :reg, :notes)'
            );
            $stmt->execute([
                ':code' => $code,
                ':name' => $data['full_name'],
                ':nid' => trim((string) $data['national_id']),
                ':dob' => $data['date_of_birth'],
                ':gender' => $data['gender'] ?? 'male',
                ':edu' => $data['educational_level'],
                ':orphan' => !empty($data['is_orphan']) ? 1 : 0,
                ':fid' => $familyId,
                ':gid' => !empty($data['guardian_id']) ? (int) $data['guardian_id'] : null,
                ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
                ':loc' => $data['general_location'],
                ':st' => $data['status'] ?? 'active',
                ':reg' => $data['registration_date'] ?: date('Y-m-d'),
                ':notes' => $data['notes'] ?? '',
            ]);
            $newBeneficiaryId = (int) $pdo->lastInsertId();

            if ($familyId !== null) {
                $age = self::calculateAgeFromDob((string) $data['date_of_birth']);
                $defaultRel = !empty($data['is_orphan'])
                    ? ((($data['gender'] ?? 'male') === 'female') ? 'ابنة / يتيمة' : 'ابن / يتيم')
                    : 'مستفيد / Beneficiary';
                Family::linkBeneficiaryMemberInTx(
                    $pdo,
                    $familyId,
                    $newBeneficiaryId,
                    (string) $data['full_name'],
                    $defaultRel,
                    $age
                );
            }

            $pdo->commit();
            return $newBeneficiaryId;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array{final_family_id: int|null, healed: bool, mismatch_warning: bool, mismatch_families: int[]}
     */
    public function updateBeneficiary(int $id, array $data): array
    {
        $pdo = $this->db();
        $hasFamilyKey = array_key_exists('family_id', $data);
        $requestedFamilyId = !empty($data['family_id']) ? (int) $data['family_id'] : null;
        $hasExpectedFamily = array_key_exists('expected_family_id', $data);
        $expectedFamilyId = ($hasExpectedFamily && !empty($data['expected_family_id']))
            ? (int) $data['expected_family_id']
            : null;

        for ($attempt = 0; $attempt < 3; $attempt++) {
            // Non-locking snapshot solely to discover involved family IDs so we lock in canonical order:
            // families (ascending ID) -> beneficiaries (id) -> family_members (id).
            $snapBenStmt = $pdo->prepare('SELECT family_id FROM beneficiaries WHERE id = :id LIMIT 1');
            $snapBenStmt->execute([':id' => $id]);
            $snapBen = $snapBenStmt->fetch(PDO::FETCH_ASSOC);
            if (!$snapBen) {
                throw new \DomainException('beneficiary_not_found');
            }

            $snapFmStmt = $pdo->prepare('SELECT DISTINCT family_id FROM family_members WHERE beneficiary_id = :bid');
            $snapFmStmt->execute([':bid' => $id]);
            $snapFmFids = array_map('intval', $snapFmStmt->fetchAll(PDO::FETCH_COLUMN));

            $famIdsToLock = array_values(array_unique(array_filter(array_merge(
                [
                    !empty($snapBen['family_id']) ? (int) $snapBen['family_id'] : null,
                    $hasFamilyKey ? $requestedFamilyId : null,
                ],
                $snapFmFids
            ))));
            sort($famIdsToLock);

            $pdo->beginTransaction();
            try {
                // 1. Lock all involved families in ascending ID order
                $lockedFamilies = [];
                foreach ($famIdsToLock as $fid) {
                    $fStmt = $pdo->prepare('SELECT id, camp_id FROM families WHERE id = :fid LIMIT 1 FOR UPDATE');
                    $fStmt->execute([':fid' => $fid]);
                    $fRow = $fStmt->fetch(PDO::FETCH_ASSOC);
                    if ($fRow) {
                        $lockedFamilies[$fid] = $fRow;
                    }
                }
                if ($hasFamilyKey && $requestedFamilyId !== null && !isset($lockedFamilies[$requestedFamilyId])) {
                    throw new \DomainException('family_not_found');
                }

                // 2. Lock beneficiary row
                $bStmt = $pdo->prepare('SELECT * FROM beneficiaries WHERE id = :id LIMIT 1 FOR UPDATE');
                $bStmt->execute([':id' => $id]);
                $existingBen = $bStmt->fetch(PDO::FETCH_ASSOC);
                if (!$existingBen) {
                    throw new \DomainException('beneficiary_not_found');
                }

                // 3. Lock all family_members rows referencing this beneficiary
                $fmStmt = $pdo->prepare(
                    'SELECT * FROM family_members WHERE beneficiary_id = :bid ORDER BY id ASC FOR UPDATE'
                );
                $fmStmt->execute([':bid' => $id]);
                $fmRows = $fmStmt->fetchAll(PDO::FETCH_ASSOC);

                // Retry if a concurrent transaction altered family links before we acquired the locks
                $actualFamIds = array_values(array_unique(array_filter(array_merge(
                    [!empty($existingBen['family_id']) ? (int) $existingBen['family_id'] : null],
                    array_map(static fn (array $r): int => (int) $r['family_id'], $fmRows)
                ))));
                $missingLock = false;
                foreach ($actualFamIds as $afid) {
                    if (!isset($lockedFamilies[$afid])) {
                        $missingLock = true;
                        break;
                    }
                }
                if ($missingLock) {
                    $pdo->rollBack();
                    continue;
                }

                $actualOldFamilyId = !empty($existingBen['family_id']) ? (int) $existingBen['family_id'] : null;
                $targetFamilyId = $hasFamilyKey ? $requestedFamilyId : $actualOldFamilyId;

                if ($hasExpectedFamily && $targetFamilyId !== $expectedFamilyId && $actualOldFamilyId !== $expectedFamilyId) {
                    throw new \DomainException('beneficiary_family_changed_concurrently');
                }

                $age = self::calculateAgeFromDob((string) ($data['date_of_birth'] ?? $existingBen['date_of_birth']));
                $defaultRel = !empty($data['is_orphan'])
                    ? ((($data['gender'] ?? $existingBen['gender']) === 'female') ? 'ابنة / يتيمة' : 'ابن / يتيم')
                    : 'مستفيد / Beneficiary';

                $syncResult = Family::syncBeneficiaryFamilyInTx(
                    $pdo,
                    $id,
                    $actualOldFamilyId,
                    $targetFamilyId,
                    $fmRows,
                    (string) $data['full_name'],
                    $defaultRel,
                    $age
                );

                $finalFamilyId = $syncResult['final_family_id'];

                $stmt = $pdo->prepare(
                    'UPDATE beneficiaries SET full_name = :name, national_id = :nid, date_of_birth = :dob, gender = :gender,
                     educational_level = :edu, is_orphan = :orphan, family_id = :fid, guardian_id = :gid, camp_id = :cid,
                     general_location = :loc, status = :st, notes = :notes WHERE id = :id'
                );
                $stmt->execute([
                    ':name' => $data['full_name'],
                    ':nid' => trim((string) $data['national_id']),
                    ':dob' => $data['date_of_birth'],
                    ':gender' => $data['gender'] ?? 'male',
                    ':edu' => $data['educational_level'],
                    ':orphan' => !empty($data['is_orphan']) ? 1 : 0,
                    ':fid' => $finalFamilyId,
                    ':gid' => !empty($data['guardian_id']) ? (int) $data['guardian_id'] : null,
                    ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
                    ':loc' => $data['general_location'],
                    ':st' => $data['status'] ?? 'active',
                    ':notes' => $data['notes'] ?? '',
                    ':id' => $id,
                ]);

                $pdo->commit();
                return $syncResult;
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        }

        throw new \DomainException('beneficiary_family_changed_concurrently');
    }

    private static function calculateAgeFromDob(string $dob): ?int
    {
        $clean = trim($dob);
        $dt = \DateTimeImmutable::createFromFormat('Y-m-d', $clean);
        if (!$dt || $dt->format('Y-m-d') !== $clean) {
            return null;
        }
        $today = new \DateTimeImmutable('today');
        if ($dt > $today) {
            return null;
        }
        $years = $dt->diff($today)->y;
        return max(0, min(120, $years));
    }

    public function setStatus(int $id, string $status): void
    {
        if (!in_array($status, ['active', 'sponsored', 'graduated', 'archived'], true)) {
            throw new \InvalidArgumentException('Invalid beneficiary status');
        }
        $stmt = $this->db()->prepare('UPDATE beneficiaries SET status = :st WHERE id = :id');
        $stmt->execute([':st' => $status, ':id' => $id]);
    }

    public function hasActiveSponsorship(int $id): bool
    {
        $stmt = $this->db()->prepare(
            "SELECT id FROM sponsorships WHERE beneficiary_id = :id AND status = 'active' LIMIT 1"
        );
        $stmt->execute([':id' => $id]);
        return (bool) $stmt->fetchColumn();
    }

    /**
     * Archives a beneficiary inside a transaction without touching sponsorships, donations, family_id, or guardian_id.
     * Blocks archiving statuses whose original value cannot be restored reliably without a schema change (e.g. graduated).
     *
     * @return array{ok: bool, error?: string, row?: array<string, mixed>, previous_status?: string}
     */
    public function archiveBeneficiary(int $id): array
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM beneficiaries WHERE id = :id LIMIT 1 FOR UPDATE');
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

            if (!in_array($currentStatus, ['active', 'sponsored'], true)) {
                $pdo->rollBack();
                return [
                    'ok' => false,
                    'error' => 'unrestorable_status',
                    'previous_status' => $currentStatus,
                    'row' => $row,
                ];
            }

            $pdo->prepare("UPDATE beneficiaries SET status = 'archived' WHERE id = :id")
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
     * Restores an archived beneficiary inside a transaction: sets 'sponsored' only when an active sponsorship exists, otherwise 'active'.
     *
     * @return array{ok: bool, error?: string, status?: string, row?: array<string, mixed>}
     */
    public function restoreBeneficiary(int $id): array
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM beneficiaries WHERE id = :id LIMIT 1 FOR UPDATE');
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

            $spStmt = $pdo->prepare(
                "SELECT id FROM sponsorships WHERE beneficiary_id = :id AND status = 'active' LIMIT 1 FOR UPDATE"
            );
            $spStmt->execute([':id' => $id]);
            $targetStatus = $spStmt->fetchColumn() ? 'sponsored' : 'active';

            $pdo->prepare('UPDATE beneficiaries SET status = :st WHERE id = :id')
                ->execute([':st' => $targetStatus, ':id' => $id]);

            $pdo->commit();
            return ['ok' => true, 'status' => $targetStatus, 'row' => $row];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * @return array{sponsorships: int, family_members: int, documents: int}
     */
    public function hasHistoricalLinks(int $id): array
    {
        $pdo = $this->db();
        $spStmt = $pdo->prepare('SELECT COUNT(*) FROM sponsorships WHERE beneficiary_id = :id');
        $spStmt->execute([':id' => $id]);
        $fmStmt = $pdo->prepare('SELECT COUNT(*) FROM family_members WHERE beneficiary_id = :id');
        $fmStmt->execute([':id' => $id]);
        $docStmt = $pdo->prepare("SELECT COUNT(*) FROM uploaded_documents WHERE owner_type = 'beneficiary_doc' AND owner_id = :id");
        $docStmt->execute([':id' => $id]);

        return [
            'sponsorships' => (int) $spStmt->fetchColumn(),
            'family_members' => (int) $fmStmt->fetchColumn(),
            'documents' => (int) $docStmt->fetchColumn(),
        ];
    }

    public function deleteById(int $id): bool
    {
        // Historical integrity: hard deletion is blocked on beneficiaries; use status = 'archived'.
        return false;
    }
}
