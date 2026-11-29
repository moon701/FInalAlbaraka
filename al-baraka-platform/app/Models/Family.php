<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Family extends BaseModel
{
    protected string $table = 'families';

    public function allScoped(?array $allowedCampIds = null, ?int $guardianId = null, array $filters = []): array
    {
        $sql = 'SELECT f.*,
                       g.guardian_code AS guardian_code, g.full_name AS guardian_name,
                       g.phone AS guardian_phone, g.national_id AS guardian_national_id,
                       g.status AS guardian_status, g.user_id AS guardian_user_id,
                       c.name_ar AS camp_name_ar, c.name_en AS camp_name_en,
                       (SELECT COUNT(*) FROM family_members fm WHERE fm.family_id = f.id) AS member_records_count,
                       (SELECT COUNT(*) FROM beneficiaries b WHERE b.family_id = f.id) AS linked_beneficiaries_count
                FROM families f
                LEFT JOIN guardians g ON g.id = f.guardian_id
                LEFT JOIN camps c ON c.id = f.camp_id
                WHERE 1=1';
        $params = [];
        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " AND f.camp_id IN ($in)";
        }
        if ($guardianId !== null) {
            $sql .= ' AND f.guardian_id = :gid';
            $params[':gid'] = $guardianId;
        }
        if (!empty($filters['q'])) {
            $like = '%' . trim((string) $filters['q']) . '%';
            $sql .= ' AND (f.family_code LIKE :q1 OR f.head_name LIKE :q2 OR f.general_location LIKE :q3 OR g.full_name LIKE :q4)';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
        }
        if (!empty($filters['camp_id'])) {
            $sql .= ' AND f.camp_id = :filter_cid';
            $params[':filter_cid'] = (int) $filters['camp_id'];
        }
        if (isset($filters['archived']) && ($filters['archived'] === '0' || $filters['archived'] === '1')) {
            $sql .= ' AND f.archived = :filter_arch';
            $params[':filter_arch'] = (int) $filters['archived'];
        }
        if (!empty($filters['humanitarian_status']) && in_array($filters['humanitarian_status'], ['critical', 'high_need', 'stable', 'supported'], true)) {
            $sql .= ' AND f.humanitarian_status = :filter_hstat';
            $params[':filter_hstat'] = $filters['humanitarian_status'];
        }

        $sql .= ' ORDER BY f.id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        $families = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if (empty($families)) {
            return [];
        }

        $familyIds = array_map(static fn (array $row): int => (int) $row['id'], $families);
        $placeholders = implode(',', array_fill(0, count($familyIds), '?'));

        $mStmt = $this->db()->prepare(
            "SELECT fm.*, b.beneficiary_code, b.national_id AS beneficiary_national_id, b.status AS beneficiary_status
             FROM family_members fm
             LEFT JOIN beneficiaries b ON b.id = fm.beneficiary_id
             WHERE fm.family_id IN ($placeholders)
             ORDER BY fm.id ASC"
        );
        $mStmt->execute($familyIds);
        $membersByFam = [];
        foreach ($mStmt->fetchAll(PDO::FETCH_ASSOC) as $mRow) {
            $membersByFam[(int) $mRow['family_id']][] = $mRow;
        }

        $bStmt = $this->db()->prepare(
            "SELECT id, family_id, beneficiary_code, full_name, national_id, status
             FROM beneficiaries
             WHERE family_id IN ($placeholders)
             ORDER BY id ASC"
        );
        $bStmt->execute($familyIds);
        $bensByFam = [];
        foreach ($bStmt->fetchAll(PDO::FETCH_ASSOC) as $bRow) {
            $bensByFam[(int) $bRow['family_id']][] = $bRow;
        }

        foreach ($families as &$fam) {
            $fid = (int) $fam['id'];
            $fam['members'] = $membersByFam[$fid] ?? [];
            $fam['beneficiaries'] = $bensByFam[$fid] ?? [];
        }
        return $families;
    }

    public function create(array $data): int
    {
        $code = 'FAM-' . date('Y') . '-' . str_pad((string) random_int(100, 9999), 4, '0', STR_PAD_LEFT);
        $stmt = $this->db()->prepare(
            'INSERT INTO families (family_code, guardian_id, camp_id, head_name, family_size, children_count,
             general_location, humanitarian_status, housing_condition, assistance_history, notes, archived)
             VALUES (:code, :gid, :cid, :head, :size, :children, :loc, :hstat, :house, :assist, :notes, 0)'
        );
        $stmt->execute([
            ':code' => $code,
            ':gid' => !empty($data['guardian_id']) ? (int) $data['guardian_id'] : null,
            ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
            ':head' => $data['head_name'],
            ':size' => max(1, (int) ($data['family_size'] ?? 1)),
            ':children' => max(0, (int) ($data['children_count'] ?? 0)),
            ':loc' => $data['general_location'],
            ':hstat' => $data['humanitarian_status'] ?? 'high_need',
            ':house' => $data['housing_condition'] ?? '',
            ':assist' => $data['assistance_history'] ?? '',
            ':notes' => $data['notes'] ?? '',
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function updateFamily(int $id, array $data): void
    {
        $stmt = $this->db()->prepare(
            'UPDATE families SET guardian_id = :gid, camp_id = :cid, head_name = :head, family_size = :size,
             children_count = :children, general_location = :loc, humanitarian_status = :hstat,
             housing_condition = :house, assistance_history = :assist, notes = :notes, archived = :arch
             WHERE id = :id'
        );
        $stmt->execute([
            ':gid' => !empty($data['guardian_id']) ? (int) $data['guardian_id'] : null,
            ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
            ':head' => $data['head_name'],
            ':size' => max(1, (int) ($data['family_size'] ?? 1)),
            ':children' => max(0, (int) ($data['children_count'] ?? 0)),
            ':loc' => $data['general_location'],
            ':hstat' => $data['humanitarian_status'] ?? 'high_need',
            ':house' => $data['housing_condition'] ?? '',
            ':assist' => $data['assistance_history'] ?? '',
            ':notes' => $data['notes'] ?? '',
            ':arch' => !empty($data['archived']) ? 1 : 0,
            ':id' => $id,
        ]);
    }

    public function setArchived(int $id, bool $archived): void
    {
        $stmt = $this->db()->prepare('UPDATE families SET archived = :arch WHERE id = :id');
        $stmt->execute([':arch' => $archived ? 1 : 0, ':id' => $id]);
    }

    public function findMember(int $memberId, int $familyId): ?array
    {
        $stmt = $this->db()->prepare(
            'SELECT * FROM family_members WHERE id = :mid AND family_id = :fid LIMIT 1'
        );
        $stmt->execute([':mid' => $memberId, ':fid' => $familyId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function memberExistsInFamily(
        int $familyId,
        string $memberName,
        string $relationship,
        ?int $excludeMemberId = null
    ): bool {
        $sql = 'SELECT id FROM family_members
                WHERE family_id = :fid
                  AND LOWER(TRIM(member_name)) = LOWER(TRIM(:name))
                  AND LOWER(TRIM(relationship)) = LOWER(TRIM(:rel))';
        $params = [
            ':fid' => $familyId,
            ':name' => $memberName,
            ':rel' => $relationship,
        ];
        if ($excludeMemberId !== null) {
            $sql .= ' AND id != :eid';
            $params[':eid'] = $excludeMemberId;
        }
        $stmt = $this->db()->prepare($sql . ' LIMIT 1');
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function beneficiaryLinkedInFamily(
        int $familyId,
        int $beneficiaryId,
        ?int $excludeMemberId = null
    ): bool {
        $sql = 'SELECT id FROM family_members WHERE family_id = :fid AND beneficiary_id = :bid';
        $params = [':fid' => $familyId, ':bid' => $beneficiaryId];
        if ($excludeMemberId !== null) {
            $sql .= ' AND id != :eid';
            $params[':eid'] = $excludeMemberId;
        }
        $stmt = $this->db()->prepare($sql . ' LIMIT 1');
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function addMember(int $familyId, array $data): int
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $fStmt = $pdo->prepare('SELECT id, camp_id FROM families WHERE id = :fid LIMIT 1 FOR UPDATE');
            $fStmt->execute([':fid' => $familyId]);
            if (!$fStmt->fetch(PDO::FETCH_ASSOC)) {
                throw new \DomainException('family_not_found');
            }

            $beneficiaryId = !empty($data['beneficiary_id']) ? (int) $data['beneficiary_id'] : null;
            $memberName = trim((string) ($data['member_name'] ?? ''));
            $rel = trim((string) ($data['relationship'] ?? ''));

            if ($beneficiaryId !== null) {
                $bStmt = $pdo->prepare(
                    'SELECT id, full_name, family_id, camp_id FROM beneficiaries WHERE id = :bid LIMIT 1 FOR UPDATE'
                );
                $bStmt->execute([':bid' => $beneficiaryId]);
                $ben = $bStmt->fetch(PDO::FETCH_ASSOC);
                if (!$ben) {
                    throw new \DomainException('beneficiary_not_found');
                }
                if ($ben['family_id'] !== null && (int) $ben['family_id'] !== $familyId) {
                    throw new \DomainException('beneficiary_belongs_to_other_family');
                }

                $fmCheck = $pdo->prepare(
                    'SELECT id, family_id FROM family_members WHERE beneficiary_id = :bid ORDER BY id ASC FOR UPDATE'
                );
                $fmCheck->execute([':bid' => $beneficiaryId]);
                $existingLinks = $fmCheck->fetchAll(PDO::FETCH_ASSOC);
                foreach ($existingLinks as $existingLink) {
                    if ((int) $existingLink['family_id'] !== $familyId) {
                        throw new \DomainException('beneficiary_belongs_to_other_family');
                    }
                }
                if (!empty($existingLinks)) {
                    throw new \DomainException('beneficiary_already_in_family');
                }

                if ($memberName === '') {
                    $memberName = trim((string) $ben['full_name']);
                }
            }

            if ($memberName === '' || $rel === '') {
                throw new \DomainException('missing_member_fields');
            }

            $dupStmt = $pdo->prepare(
                'SELECT id FROM family_members
                 WHERE family_id = :fid
                   AND LOWER(TRIM(member_name)) = LOWER(TRIM(:name))
                   AND LOWER(TRIM(relationship)) = LOWER(TRIM(:rel))
                 LIMIT 1 FOR UPDATE'
            );
            $dupStmt->execute([
                ':fid' => $familyId,
                ':name' => $memberName,
                ':rel' => $rel,
            ]);
            if ($dupStmt->fetchColumn()) {
                throw new \DomainException('duplicate_member_in_family');
            }

            $stmt = $pdo->prepare(
                'INSERT INTO family_members (family_id, beneficiary_id, member_name, relationship, age, health_notes)
                 VALUES (:fid, :bid, :name, :rel, :age, :notes)'
            );
            $stmt->execute([
                ':fid' => $familyId,
                ':bid' => $beneficiaryId,
                ':name' => $memberName,
                ':rel' => $rel,
                ':age' => isset($data['age']) && $data['age'] !== '' && $data['age'] !== null ? max(0, (int) $data['age']) : null,
                ':notes' => $data['health_notes'] ?? '',
            ]);
            $newMemberId = (int) $pdo->lastInsertId();

            if ($beneficiaryId !== null) {
                $pdo->prepare('UPDATE beneficiaries SET family_id = :fid WHERE id = :bid')
                    ->execute([':fid' => $familyId, ':bid' => $beneficiaryId]);
            }

            $pdo->commit();
            return $newMemberId;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public function updateMember(int $memberId, int $familyId, array $data): void
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $fStmt = $pdo->prepare('SELECT id, camp_id FROM families WHERE id = :fid LIMIT 1 FOR UPDATE');
            $fStmt->execute([':fid' => $familyId]);
            if (!$fStmt->fetch(PDO::FETCH_ASSOC)) {
                throw new \DomainException('family_not_found');
            }

            $mStmt = $pdo->prepare(
                'SELECT * FROM family_members WHERE id = :mid AND family_id = :fid LIMIT 1 FOR UPDATE'
            );
            $mStmt->execute([':mid' => $memberId, ':fid' => $familyId]);
            $existingMember = $mStmt->fetch(PDO::FETCH_ASSOC);
            if (!$existingMember) {
                throw new \DomainException('member_not_found');
            }

            $oldBeneficiaryId = !empty($existingMember['beneficiary_id']) ? (int) $existingMember['beneficiary_id'] : null;
            $newBeneficiaryId = array_key_exists('beneficiary_id', $data)
                ? (!empty($data['beneficiary_id']) ? (int) $data['beneficiary_id'] : null)
                : $oldBeneficiaryId;

            // Lock involved beneficiary rows in deterministic ascending ID order to prevent deadlocks
            $lockIds = array_values(array_unique(array_filter([$oldBeneficiaryId, $newBeneficiaryId])));
            sort($lockIds);
            $lockedBeneficiaries = [];
            foreach ($lockIds as $bid) {
                $bStmt = $pdo->prepare(
                    'SELECT id, full_name, family_id, camp_id FROM beneficiaries WHERE id = :bid LIMIT 1 FOR UPDATE'
                );
                $bStmt->execute([':bid' => $bid]);
                $bRow = $bStmt->fetch(PDO::FETCH_ASSOC);
                if ($bRow) {
                    $lockedBeneficiaries[$bid] = $bRow;
                }
            }

            $memberName = trim((string) ($data['member_name'] ?? $existingMember['member_name']));
            $rel = trim((string) ($data['relationship'] ?? $existingMember['relationship']));

            if ($newBeneficiaryId !== null) {
                if (!isset($lockedBeneficiaries[$newBeneficiaryId])) {
                    throw new \DomainException('beneficiary_not_found');
                }
                $newBen = $lockedBeneficiaries[$newBeneficiaryId];
                if ($newBen['family_id'] !== null && (int) $newBen['family_id'] !== $familyId) {
                    throw new \DomainException('beneficiary_belongs_to_other_family');
                }

                $fmCheck = $pdo->prepare(
                    'SELECT id, family_id FROM family_members WHERE beneficiary_id = :bid AND id != :mid ORDER BY id ASC FOR UPDATE'
                );
                $fmCheck->execute([':bid' => $newBeneficiaryId, ':mid' => $memberId]);
                $otherLinks = $fmCheck->fetchAll(PDO::FETCH_ASSOC);
                foreach ($otherLinks as $otherLink) {
                    if ((int) $otherLink['family_id'] !== $familyId) {
                        throw new \DomainException('beneficiary_belongs_to_other_family');
                    }
                }
                if (!empty($otherLinks)) {
                    throw new \DomainException('beneficiary_already_in_family');
                }

                if ($memberName === '') {
                    $memberName = trim((string) $newBen['full_name']);
                }
            }

            if ($memberName === '' || $rel === '') {
                throw new \DomainException('missing_member_fields');
            }

            $dupStmt = $pdo->prepare(
                'SELECT id FROM family_members
                 WHERE family_id = :fid
                   AND LOWER(TRIM(member_name)) = LOWER(TRIM(:name))
                   AND LOWER(TRIM(relationship)) = LOWER(TRIM(:rel))
                   AND id != :eid
                 LIMIT 1 FOR UPDATE'
            );
            $dupStmt->execute([
                ':fid' => $familyId,
                ':name' => $memberName,
                ':rel' => $rel,
                ':eid' => $memberId,
            ]);
            if ($dupStmt->fetchColumn()) {
                throw new \DomainException('duplicate_member_in_family');
            }

            $stmt = $pdo->prepare(
                'UPDATE family_members
                 SET beneficiary_id = :bid, member_name = :name, relationship = :rel, age = :age, health_notes = :notes
                 WHERE id = :mid AND family_id = :fid'
            );
            $stmt->execute([
                ':bid' => $newBeneficiaryId,
                ':name' => $memberName,
                ':rel' => $rel,
                ':age' => isset($data['age']) && $data['age'] !== '' && $data['age'] !== null ? max(0, (int) $data['age']) : null,
                ':notes' => $data['health_notes'] ?? '',
                ':mid' => $memberId,
                ':fid' => $familyId,
            ]);

            if ($oldBeneficiaryId !== null && $oldBeneficiaryId !== $newBeneficiaryId) {
                $pdo->prepare('UPDATE beneficiaries SET family_id = NULL WHERE id = :old_bid AND family_id = :fid')
                    ->execute([':old_bid' => $oldBeneficiaryId, ':fid' => $familyId]);
            }
            if ($newBeneficiaryId !== null) {
                $pdo->prepare('UPDATE beneficiaries SET family_id = :fid WHERE id = :new_bid')
                    ->execute([':fid' => $familyId, ':new_bid' => $newBeneficiaryId]);
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Unlinks a member from a family without deleting any historical beneficiary, sponsorship, or donation rows.
     *
     * @return array{unlinked: bool, member_name: string, beneficiary_id: int|null}
     */
    public function unlinkMemberFromFamily(int $memberId, int $familyId): array
    {
        $pdo = $this->db();
        $pdo->beginTransaction();
        try {
            $fStmt = $pdo->prepare('SELECT id FROM families WHERE id = :fid LIMIT 1 FOR UPDATE');
            $fStmt->execute([':fid' => $familyId]);
            if (!$fStmt->fetch(PDO::FETCH_ASSOC)) {
                $pdo->rollBack();
                return ['unlinked' => false, 'member_name' => '', 'beneficiary_id' => null];
            }

            $sel = $pdo->prepare('SELECT * FROM family_members WHERE id = :mid AND family_id = :fid LIMIT 1 FOR UPDATE');
            $sel->execute([':mid' => $memberId, ':fid' => $familyId]);
            $member = $sel->fetch(PDO::FETCH_ASSOC);
            if (!$member) {
                $pdo->rollBack();
                return ['unlinked' => false, 'member_name' => '', 'beneficiary_id' => null];
            }

            $beneficiaryId = !empty($member['beneficiary_id']) ? (int) $member['beneficiary_id'] : null;
            if ($beneficiaryId !== null) {
                $pdo->prepare('SELECT id, family_id FROM beneficiaries WHERE id = :bid LIMIT 1 FOR UPDATE')
                    ->execute([':bid' => $beneficiaryId]);
            }

            $pdo->prepare('DELETE FROM family_members WHERE id = :mid AND family_id = :fid')
                ->execute([':mid' => $memberId, ':fid' => $familyId]);

            if ($beneficiaryId !== null) {
                $remStmt = $pdo->prepare(
                    'SELECT id FROM family_members WHERE beneficiary_id = :bid AND family_id = :fid LIMIT 1 FOR UPDATE'
                );
                $remStmt->execute([':bid' => $beneficiaryId, ':fid' => $familyId]);
                if (!$remStmt->fetchColumn()) {
                    // Only detach family_id if the beneficiary currently points to this family and no remaining link row exists in it.
                    $pdo->prepare('UPDATE beneficiaries SET family_id = NULL WHERE id = :bid AND family_id = :fid')
                        ->execute([':bid' => $beneficiaryId, ':fid' => $familyId]);
                }
            }

            $pdo->commit();
            return [
                'unlinked' => true,
                'member_name' => (string) $member['member_name'],
                'beneficiary_id' => $beneficiaryId,
            ];
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Unified in-transaction helper called when creating a beneficiary with an initial family_id.
     * Caller MUST already own an active transaction and hold a FOR UPDATE lock on families($familyId).
     */
    public static function linkBeneficiaryMemberInTx(
        PDO $pdo,
        int $familyId,
        int $beneficiaryId,
        string $memberName,
        string $relationship,
        ?int $age
    ): void {
        if (!$pdo->inTransaction()) {
            throw new \LogicException('linkBeneficiaryMemberInTx requires an active transaction.');
        }

        $pdo->prepare(
            'INSERT INTO family_members (family_id, beneficiary_id, member_name, relationship, age, health_notes)
             VALUES (:fid, :bid, :name, :rel, :age, :notes)'
        )->execute([
            ':fid' => $familyId,
            ':bid' => $beneficiaryId,
            ':name' => trim($memberName),
            ':rel' => trim($relationship),
            ':age' => $age !== null ? max(0, $age) : null,
            ':notes' => '',
        ]);
    }

    /**
     * Unified in-transaction synchronizer for beneficiaries.family_id <-> family_members.
     * Caller MUST already own an active transaction and hold FOR UPDATE locks in canonical order:
     * families (sorted asc) -> beneficiaries (id) -> family_members (beneficiary_id).
     *
     * Never silently deletes mismatched legacy family_members rows or multi-family anomalies.
     *
     * @param array<int, array<string, mixed>> $lockedFmRows
     * @return array{final_family_id: int|null, healed: bool, mismatch_warning: bool, mismatch_families: int[]}
     */
    public static function syncBeneficiaryFamilyInTx(
        PDO $pdo,
        int $beneficiaryId,
        ?int $actualOldFamilyId,
        ?int $targetFamilyId,
        array $lockedFmRows,
        string $memberName,
        string $defaultRelationship,
        ?int $age
    ): array {
        if (!$pdo->inTransaction()) {
            throw new \LogicException('syncBeneficiaryFamilyInTx requires an active transaction.');
        }

        $fmFamilyIds = array_values(array_unique(array_map(
            static fn (array $r): int => (int) $r['family_id'],
            $lockedFmRows
        )));

        // Legacy multi-family rows in family_members: refuse silent deletion on family change; warn if unchanged.
        if (count($fmFamilyIds) > 1) {
            if ($targetFamilyId !== $actualOldFamilyId) {
                throw new \DomainException('beneficiary_family_mismatch');
            }
            return [
                'final_family_id' => $actualOldFamilyId,
                'healed' => false,
                'mismatch_warning' => true,
                'mismatch_families' => $fmFamilyIds,
            ];
        }

        // Exactly one family exists in family_members for this beneficiary.
        if (count($fmFamilyIds) === 1) {
            $fmFamId = $fmFamilyIds[0];

            // Consistent baseline: beneficiaries.family_id === family_members.family_id
            if ($fmFamId === $actualOldFamilyId) {
                if ($targetFamilyId === $actualOldFamilyId) {
                    return [
                        'final_family_id' => $actualOldFamilyId,
                        'healed' => false,
                        'mismatch_warning' => false,
                        'mismatch_families' => [],
                    ];
                }

                if ($targetFamilyId === null) {
                    $pdo->prepare('DELETE FROM family_members WHERE beneficiary_id = :bid AND family_id = :fid')
                        ->execute([':bid' => $beneficiaryId, ':fid' => $actualOldFamilyId]);
                    return [
                        'final_family_id' => null,
                        'healed' => false,
                        'mismatch_warning' => false,
                        'mismatch_families' => [],
                    ];
                }

                // Transfer A -> B: refuse silent deletion if duplicate legacy rows exist in A; move cleanly if single row.
                if (count($lockedFmRows) > 1) {
                    throw new \DomainException('beneficiary_family_mismatch');
                }
                $pdo->prepare('UPDATE family_members SET family_id = :new_fid WHERE id = :mid AND beneficiary_id = :bid')
                    ->execute([
                        ':new_fid' => $targetFamilyId,
                        ':mid' => (int) $lockedFmRows[0]['id'],
                        ':bid' => $beneficiaryId,
                    ]);
                return [
                    'final_family_id' => $targetFamilyId,
                    'healed' => false,
                    'mismatch_warning' => false,
                    'mismatch_families' => [],
                ];
            }

            // Mismatched legacy state: family_members points to $fmFamId !== $actualOldFamilyId.
            // Reconciling by choosing $fmFamId aligns both tables without deleting anything.
            if ($targetFamilyId === $fmFamId) {
                return [
                    'final_family_id' => $fmFamId,
                    'healed' => true,
                    'mismatch_warning' => false,
                    'mismatch_families' => [],
                ];
            }

            // Unrelated profile edit (keeping current family_id): preserve both without silent deletion.
            if ($targetFamilyId === $actualOldFamilyId) {
                return [
                    'final_family_id' => $actualOldFamilyId,
                    'healed' => false,
                    'mismatch_warning' => true,
                    'mismatch_families' => [$fmFamId],
                ];
            }

            // Changing to another family or clearing while a conflicting family_members link exists: block without deleting.
            throw new \DomainException('beneficiary_family_mismatch');
        }

        // Zero rows in family_members for this beneficiary.
        if ($targetFamilyId === null) {
            return [
                'final_family_id' => null,
                'healed' => false,
                'mismatch_warning' => false,
                'mismatch_families' => [],
            ];
        }

        self::linkBeneficiaryMemberInTx($pdo, $targetFamilyId, $beneficiaryId, $memberName, $defaultRelationship, $age);
        return [
            'final_family_id' => $targetFamilyId,
            'healed' => ($actualOldFamilyId === $targetFamilyId),
            'mismatch_warning' => false,
            'mismatch_families' => [],
        ];
    }

    public function deleteById(int $id): bool
    {
        // Historical integrity: hard deletion is blocked on families; use archived = 1.
        return false;
    }
}
