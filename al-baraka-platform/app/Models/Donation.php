<?php
declare(strict_types=1);

namespace App\Models;

use App\Services\PaymentVerificationService;
use PDO;

final class Donation extends BaseModel
{
    protected string $table = 'donations';

    public function paymentMethods(bool $onlyEnabled = true): array
    {
        $sql = 'SELECT * FROM payment_methods';
        if ($onlyEnabled) {
            $sql .= ' WHERE enabled = 1';
        }
        $sql .= ' ORDER BY sort_order ASC';
        return $this->db()->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function allScoped(?array $allowedInitiativeIds = null, ?string $statusFilter = null): array
    {
        $sql = 'SELECT d.*, r.id AS receipt_id, r.receipt_code, r.document_id, u.original_filename
                FROM donations d
                LEFT JOIN donation_receipts r ON r.donation_id = d.id
                LEFT JOIN uploaded_documents u ON u.id = r.document_id
                WHERE 1=1';
        $params = [];
        if ($allowedInitiativeIds !== null) {
            if (empty($allowedInitiativeIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedInitiativeIds));
            $sql .= " AND d.initiative_id IN ($in)";
        }
        if ($statusFilter !== null && $statusFilter !== '' && $statusFilter !== 'all') {
            $sql .= ' AND d.verification_status = :st';
            $params[':st'] = $statusFilter;
        }
        $sql .= ' ORDER BY d.id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function forDonor(int $userId, string $email): array
    {
        $stmt = $this->db()->prepare(
            'SELECT d.*, r.receipt_code, r.document_id, u.original_filename
             FROM donations d
             LEFT JOIN donation_receipts r ON r.donation_id = d.id
             LEFT JOIN uploaded_documents u ON u.id = r.document_id
             WHERE d.donor_user_id = :uid OR LOWER(d.donor_email) = LOWER(:email)
             ORDER BY d.id DESC'
        );
        $stmt->execute([':uid' => $userId, ':email' => $email]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function findByReference(string $ref): ?array
    {
        $stmt = $this->db()->prepare(
            'SELECT d.*, r.receipt_code, r.document_id, u.original_filename, pv.status AS pv_status, pv.ocr_confidence
             FROM donations d
             LEFT JOIN donation_receipts r ON r.donation_id = d.id
             LEFT JOIN uploaded_documents u ON u.id = r.document_id
             LEFT JOIN payment_verifications pv ON pv.donation_id = d.id
             WHERE d.reference_number = :ref LIMIT 1'
        );
        $stmt->execute([':ref' => $ref]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    public function createWithReceipt(array $donationData, array $uploadedFileMeta, ?int $userId): array
    {
        $pdo = $this->db();
        $refNum = 'DON-' . date('Y') . '-' . random_int(1000, 9999);
        $receiptCode = 'RCP-' . date('Y') . '-' . random_int(100, 9999);
        $sponsorshipId = !empty($donationData['sponsorship_case_id']) ? (int) $donationData['sponsorship_case_id'] : null;
        $initiativeId = ($sponsorshipId === null && !empty($donationData['initiative_id'])) ? (int) $donationData['initiative_id'] : null;

        $txRef = trim((string) ($donationData['transaction_reference'] ?? ''));
        $normTx = PaymentVerificationService::normalizeTxReference($txRef);
        if ($normTx === '') {
            throw new \DomainException('invalid_transaction_reference');
        }

        $lockName = PaymentVerificationService::txLockName($txRef);
        $lockAcquired = PaymentVerificationService::acquireTxLock($pdo, $lockName, 5);
        if (!$lockAcquired) {
            throw new \DomainException('lock_timeout');
        }

        try {
            $pdo->beginTransaction();
            try {
                $dupTxStmt = $pdo->prepare(
                    'SELECT id FROM donations
                     WHERE LOWER(TRIM(transaction_reference)) = :norm_tx
                       AND verification_status != "Rejected"
                     LIMIT 1 FOR UPDATE'
                );
                $dupTxStmt->execute([':norm_tx' => $normTx]);
                if ($dupTxStmt->fetch(PDO::FETCH_ASSOC)) {
                    throw new \DomainException('duplicate_transaction_reference');
                }

                if ($sponsorshipId !== null) {
                    $spStmt = $pdo->prepare(
                        'SELECT id, status, sponsor_user_id FROM sponsorships WHERE id = :sid LIMIT 1 FOR UPDATE'
                    );
                    $spStmt->execute([':sid' => $sponsorshipId]);
                    $spRow = $spStmt->fetch(PDO::FETCH_ASSOC);
                    if (!$spRow || (string) $spRow['status'] !== 'available') {
                        throw new \DomainException('sponsorship_unavailable');
                    }

                    $activeDonStmt = $pdo->prepare(
                        'SELECT id FROM donations
                         WHERE sponsorship_case_id = :sid
                           AND verification_status IN ("Pending", "Processing", "Requires Manual Review", "Approved")
                         LIMIT 1 FOR UPDATE'
                    );
                    $activeDonStmt->execute([':sid' => $sponsorshipId]);
                    if ($activeDonStmt->fetch(PDO::FETCH_ASSOC)) {
                        throw new \DomainException('sponsorship_unavailable');
                    }
                }

                $dStmt = $pdo->prepare(
                    'INSERT INTO donations (reference_number, donor_user_id, initiative_id, initiative_title_ar, initiative_title_en,
                     program_slug, sponsorship_case_id, donor_name, donor_email, donor_phone, donation_type, amount, currency,
                     payment_method, transaction_reference, payment_date, verification_status)
                     VALUES (:ref, :uid, :iid, :iar, :ien, :pslug, :scid, :dname, :demail, :dphone, :dtype, :amt, :cur, :pm, :tx, :pdate, "Pending")'
                );
                $dStmt->execute([
                    ':ref' => $refNum,
                    ':uid' => $userId,
                    ':iid' => $initiativeId,
                    ':iar' => $donationData['initiative_title_ar'],
                    ':ien' => $donationData['initiative_title_en'],
                    ':pslug' => $donationData['program_slug'] ?? 'general',
                    ':scid' => $sponsorshipId,
                    ':dname' => $donationData['donor_name'],
                    ':demail' => $donationData['donor_email'],
                    ':dphone' => $donationData['donor_phone'] ?? '',
                    ':dtype' => $donationData['donation_type'] ?? 'one_time',
                    ':amt' => (float) $donationData['amount'],
                    ':cur' => $donationData['currency'] ?? 'USD',
                    ':pm' => $donationData['payment_method'],
                    ':tx' => $txRef,
                    ':pdate' => $donationData['payment_date'],
                ]);
                $donationId = (int) $pdo->lastInsertId();

                $docStmt = $pdo->prepare(
                    'INSERT INTO uploaded_documents (owner_type, owner_id, original_filename, mime_type, file_size_bytes,
                     storage_provider, storage_key, checksum_sha256, uploaded_by_user_id)
                     VALUES ("donation_receipt", :oid, :orig, :mime, :sz, :prov, :skey, :chk, :uid)'
                );
                $docStmt->execute([
                    ':oid' => $donationId,
                    ':orig' => $uploadedFileMeta['original_filename'],
                    ':mime' => $uploadedFileMeta['mime_type'],
                    ':sz' => $uploadedFileMeta['file_size_bytes'],
                    ':prov' => $uploadedFileMeta['storage_provider'],
                    ':skey' => $uploadedFileMeta['storage_key'],
                    ':chk' => $uploadedFileMeta['checksum_sha256'],
                    ':uid' => $userId,
                ]);
                $documentId = (int) $pdo->lastInsertId();

                $recStmt = $pdo->prepare(
                    'INSERT INTO donation_receipts (receipt_code, donation_id, document_id, upload_status)
                     VALUES (:rc, :did, :docid, "uploaded")'
                );
                $recStmt->execute([':rc' => $receiptCode, ':did' => $donationId, ':docid' => $documentId]);
                $receiptId = (int) $pdo->lastInsertId();

                // Run local demo smart verification analysis
                $verifier = new PaymentVerificationService();
                $rules = $verifier->getRulesConfig();
                $analysis = $verifier->analyzeReceipt(
                    array_merge($donationData, ['id' => $donationId, 'transaction_reference' => $txRef]),
                    $uploadedFileMeta,
                    $rules
                );

                $initialStatus = (string) $analysis['status'];
                $verifiedAt = in_array($initialStatus, ['Approved', 'Rejected'], true) ? date('Y-m-d H:i:s') : null;

                $pvStmt = $pdo->prepare(
                    'INSERT INTO payment_verifications (receipt_id, receipt_code, donation_id, donor_name, execution_mode,
                     expected_amount, extracted_amount, currency, expected_reference, extracted_reference, submitted_date,
                     extracted_date, ocr_confidence, raw_extracted_text, rule_evaluation_json, status, verified_at)
                     VALUES (:rid, :rc, :did, :dname, :mode, :eamt, :xamt, :cur, :eref, :xref, :sdate, :xdate, :conf, :raw, :rules, :st, :vat)'
                );
                $pvStmt->execute([
                    ':rid' => $receiptId,
                    ':rc' => $receiptCode,
                    ':did' => $donationId,
                    ':dname' => $donationData['donor_name'],
                    ':mode' => $analysis['execution_mode'],
                    ':eamt' => $analysis['expected_amount'],
                    ':xamt' => $analysis['extracted_amount'],
                    ':cur' => $analysis['currency'],
                    ':eref' => $analysis['expected_reference'],
                    ':xref' => $analysis['extracted_reference'],
                    ':sdate' => $analysis['submitted_date'],
                    ':xdate' => $analysis['extracted_date'],
                    ':conf' => $analysis['ocr_confidence'],
                    ':raw' => $analysis['raw_extracted_text'],
                    ':rules' => $analysis['rule_evaluation_json'],
                    ':st' => $initialStatus,
                    ':vat' => $verifiedAt,
                ]);

                if ($initialStatus !== 'Pending') {
                    $pdo->prepare('UPDATE donations SET verification_status = :st, reviewed_at = :vat WHERE id = :id')
                        ->execute([':st' => $initialStatus, ':vat' => $verifiedAt, ':id' => $donationId]);
                }

                if ($initialStatus === 'Approved' && $initiativeId !== null) {
                    $pdo->prepare('UPDATE initiatives SET collected_amount = collected_amount + :amt WHERE id = :iid')
                        ->execute([':amt' => (float) $donationData['amount'], ':iid' => $initiativeId]);
                }

                if ($sponsorshipId !== null) {
                    if ($initialStatus === 'Rejected') {
                        // Preserve rejected donation/receipt for audit while keeping sponsorship available
                        $pdo->prepare(
                            'UPDATE sponsorships SET status = "available", sponsor_user_id = NULL, start_date = NULL, end_date = NULL WHERE id = :sid'
                        )->execute([':sid' => $sponsorshipId]);
                    } elseif ($initialStatus === 'Approved') {
                        $pdo->prepare(
                            'UPDATE sponsorships
                             SET status = "active",
                                 sponsor_user_id = :uid,
                                 start_date = COALESCE(start_date, CURDATE()),
                                 end_date = COALESCE(end_date, DATE_ADD(CURDATE(), INTERVAL 1 YEAR))
                             WHERE id = :sid'
                        )->execute([':uid' => $userId, ':sid' => $sponsorshipId]);
                    } else {
                        $pdo->prepare(
                            'UPDATE sponsorships
                             SET sponsor_user_id = :uid,
                                 status = "pending"
                             WHERE id = :sid AND status = "available"'
                        )->execute([':uid' => $userId, ':sid' => $sponsorshipId]);
                    }
                }

                $pdo->commit();
                return [
                    'donation_id' => $donationId,
                    'reference_number' => $refNum,
                    'receipt_code' => $receiptCode,
                    'verification_status' => $initialStatus,
                    'ocr_confidence' => $analysis['ocr_confidence'],
                ];
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
        } finally {
            if ($lockAcquired) {
                PaymentVerificationService::releaseTxLock($pdo, $lockName);
            }
        }
    }
}
