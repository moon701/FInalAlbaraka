<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;

/**
 * Demo Smart Payment Verification Engine + Manual Finance Audit Workflow.
 * Evaluates amount, transaction reference, date tolerance, duplicate refs, and OCR confidence.
 * Modular design ready to swap in AWS Textract when credentials are provisioned.
 */
final class PaymentVerificationService implements VerificationEngineInterface
{
    public static function normalizeTxReference(string $txRef): string
    {
        $trimmed = trim($txRef);
        return function_exists('mb_strtolower') ? mb_strtolower($trimmed, 'UTF-8') : strtolower($trimmed);
    }

    public static function txLockName(string $txRef): string
    {
        return 'albaraka_tx_' . sha1(self::normalizeTxReference($txRef));
    }

    public static function acquireTxLock(\PDO $pdo, string $lockName, int $timeoutSeconds = 5): bool
    {
        $stmt = $pdo->prepare('SELECT GET_LOCK(:lname, :tout)');
        $stmt->bindValue(':lname', $lockName, \PDO::PARAM_STR);
        $stmt->bindValue(':tout', $timeoutSeconds, \PDO::PARAM_INT);
        $stmt->execute();
        return ((int) $stmt->fetchColumn()) === 1;
    }

    public static function releaseTxLock(\PDO $pdo, string $lockName): void
    {
        try {
            $stmt = $pdo->prepare('SELECT RELEASE_LOCK(:lname)');
            $stmt->execute([':lname' => $lockName]);
        } catch (\Throwable) {
            // Preserve caller state if lock release encounters a transport error
        }
    }

    public static function isAwsEngineImplemented(): bool
    {
        return false;
    }

    public function getRulesConfig(): array
    {
        $pdo = Database::getConnection();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM system_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $map[$r['setting_key']] = $r['setting_value'];
        }
        $requestedMode = (string) ($map['execution_mode'] ?? 'simulation_mode');
        $effectiveMode = ($requestedMode === 'aws_textract_lambda' && self::isAwsEngineImplemented())
            ? 'aws_textract_lambda'
            : 'simulation_mode';

        return [
            'execution_mode' => $effectiveMode,
            'min_ocr_confidence' => (float) ($map['min_ocr_confidence'] ?? 85),
            'date_tolerance_days' => (int) ($map['date_tolerance_days'] ?? 3),
            'auto_approve_exact_match' => ($map['auto_approve_exact_match'] ?? '0') === '1',
        ];
    }

    public function analyzeReceipt(array $donation, array $document, array $rulesConfig): array
    {
        $filenameLower = strtolower((string) ($document['original_filename'] ?? ''));
        $expectedAmount = (float) ($donation['amount'] ?? 0);
        $expectedRef = trim((string) ($donation['transaction_reference'] ?? ''));
        $normRef = self::normalizeTxReference($expectedRef);
        $submittedDate = (string) ($donation['payment_date'] ?? date('Y-m-d'));
        $currency = (string) ($donation['currency'] ?? 'USD');

        // Duplicate transaction reference detection across non-Rejected donations (normalized)
        $pdo = Database::getConnection();
        $dupStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM donations
             WHERE LOWER(TRIM(transaction_reference)) = :norm_tx
               AND id != :did
               AND verification_status != "Rejected"'
        );
        $dupStmt->execute([':norm_tx' => $normRef, ':did' => (int) $donation['id']]);
        $noDuplicate = ((int) $dupStmt->fetchColumn()) === 0;

        // Deterministic academic demo simulation rules triggered by filename hints or hash
        $isVoidHint = str_contains($filenameLower, 'void') || str_contains($filenameLower, 'reject') || str_contains($filenameLower, 'fake');
        $isReviewHint = str_contains($filenameLower, 'blur') || str_contains($filenameLower, 'review') || str_contains($filenameLower, 'partial');

        if ($isVoidHint) {
            $extractedAmount = 0.00;
            $extractedRef = 'VOID-000000';
            $extractedDate = $submittedDate;
            $confidence = 88.50;
        } elseif ($isReviewHint) {
            $extractedAmount = $expectedAmount;
            $extractedRef = strlen($expectedRef) > 2 ? substr($expectedRef, 0, -1) . '?' : $expectedRef . '?';
            $extractedDate = $submittedDate;
            $confidence = 74.20;
        } else {
            $extractedAmount = $expectedAmount;
            $extractedRef = $expectedRef;
            $extractedDate = $submittedDate;
            $confidence = 95.40;
        }

        $amountMatches = abs($extractedAmount - $expectedAmount) < 0.01;
        $refMatches = strcasecmp($extractedRef, $expectedRef) === 0;
        $dateDiffDays = abs((int) round((strtotime($extractedDate) - strtotime($submittedDate)) / 86400));
        $dateOk = $dateDiffDays <= (int) ($rulesConfig['date_tolerance_days'] ?? 3);
        $confidenceOk = $confidence >= (float) ($rulesConfig['min_ocr_confidence'] ?? 85);

        $ruleChecks = [
            'amountMatches' => $amountMatches,
            'referenceMatches' => $refMatches,
            'dateWithinTolerance' => $dateOk,
            'confidenceAboveThreshold' => $confidenceOk,
            'noDuplicateReference' => $noDuplicate,
        ];

        $status = 'Pending';
        if ($isVoidHint || !$amountMatches || !$noDuplicate) {
            $status = !$noDuplicate || $isVoidHint ? 'Rejected' : 'Requires Manual Review';
        } elseif (!$refMatches || !$dateOk || !$confidenceOk) {
            $status = 'Requires Manual Review';
        } elseif (!empty($rulesConfig['auto_approve_exact_match'])) {
            $status = 'Approved';
        }

        $rawText = implode("\n", [
            '[DEMO LOCAL RECEIPT VERIFICATION ENGINE]',
            'PAYMENT METHOD: ' . ($donation['payment_method'] ?? 'Bank Transfer'),
            'EXPECTED REF: ' . $expectedRef . ' | EXTRACTED REF: ' . $extractedRef,
            'AMOUNT: ' . number_format($extractedAmount, 2) . ' ' . $currency,
            'DATE: ' . $extractedDate,
            'OCR CONFIDENCE: ' . number_format($confidence, 2) . '%',
        ]);

        return [
            'execution_mode' => $rulesConfig['execution_mode'] ?? 'simulation_mode',
            'expected_amount' => $expectedAmount,
            'extracted_amount' => $extractedAmount,
            'currency' => $currency,
            'expected_reference' => $expectedRef,
            'extracted_reference' => $extractedRef,
            'submitted_date' => $submittedDate,
            'extracted_date' => $extractedDate,
            'ocr_confidence' => $confidence,
            'raw_extracted_text' => $rawText,
            'rule_evaluation_json' => json_encode($ruleChecks, JSON_UNESCAPED_UNICODE),
            'status' => $status,
        ];
    }

    public function applyFinanceDecision(int $verificationId, string $newStatus, string $notes, array $reviewer): array
    {
        $allowed = ['Pending', 'Processing', 'Approved', 'Rejected', 'Requires Manual Review'];
        if (!in_array($newStatus, $allowed, true)) {
            return ['ok' => false, 'error' => 'invalid_status'];
        }

        $pdo = Database::getConnection();
        $cleanNotes = trim($notes);
        $reviewerId = (int) $reviewer['id'];
        $row = null;
        $oldStatus = '';
        $statusChanged = false;

        $lockName = null;
        $lockAcquired = false;
        $initialTxNorm = null;

        if ($newStatus === 'Approved') {
            $preStmt = $pdo->prepare(
                'SELECT d.transaction_reference
                 FROM payment_verifications pv
                 INNER JOIN donations d ON d.id = pv.donation_id
                 WHERE pv.id = :id LIMIT 1'
            );
            $preStmt->execute([':id' => $verificationId]);
            $preRow = $preStmt->fetch(\PDO::FETCH_ASSOC);
            if (!$preRow) {
                return ['ok' => false, 'error' => 'not_found'];
            }
            $initialTxNorm = self::normalizeTxReference((string) $preRow['transaction_reference']);
            $lockName = self::txLockName((string) $preRow['transaction_reference']);
            $lockAcquired = self::acquireTxLock($pdo, $lockName, 5);
            if (!$lockAcquired) {
                return ['ok' => false, 'error' => 'lock_timeout'];
            }
        }

        try {
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare(
                    'SELECT pv.*, d.donor_user_id, d.initiative_id, d.sponsorship_case_id, d.amount,
                            d.reference_number, d.transaction_reference, d.verification_status AS old_don_status
                     FROM payment_verifications pv
                     INNER JOIN donations d ON d.id = pv.donation_id
                     WHERE pv.id = :id LIMIT 1 FOR UPDATE'
                );
                $stmt->execute([':id' => $verificationId]);
                $row = $stmt->fetch(\PDO::FETCH_ASSOC);
                if (!$row) {
                    $pdo->rollBack();
                    return ['ok' => false, 'error' => 'not_found'];
                }

                if ($initialTxNorm !== null && self::normalizeTxReference((string) $row['transaction_reference']) !== $initialTxNorm) {
                    $pdo->rollBack();
                    return ['ok' => false, 'error' => 'concurrent_state_changed'];
                }

                // Prevent conflict-of-interest self-approval unless Super Admin
                if ((int) ($row['donor_user_id'] ?? 0) === $reviewerId && ($reviewer['role_slug'] ?? '') !== 'super_admin') {
                    $pdo->rollBack();
                    return ['ok' => false, 'error' => 'self_approval_forbidden'];
                }

                $oldStatus = (string) $row['old_don_status'];
                $oldPvStatus = (string) $row['status'];
                $statusChanged = ($oldStatus !== $newStatus) || ($oldPvStatus !== $newStatus);

                if (!$statusChanged) {
                    $pdo->prepare(
                        'UPDATE payment_verifications SET reviewer_user_id = :rid, reviewer_notes = :notes WHERE id = :id'
                    )->execute([
                        ':rid' => $reviewerId,
                        ':notes' => $cleanNotes,
                        ':id' => $verificationId,
                    ]);

                    $pdo->prepare(
                        'UPDATE donations SET reviewed_by_user_id = :rid, review_notes = :notes WHERE id = :did'
                    )->execute([
                        ':rid' => $reviewerId,
                        ':notes' => $cleanNotes,
                        ':did' => (int) $row['donation_id'],
                    ]);

                    $pdo->commit();
                    return ['ok' => true, 'unchanged' => true];
                }

                $this->syncLinkedRecords($pdo, $row, $oldStatus, $newStatus);

                $verifiedAt = in_array($newStatus, ['Approved', 'Rejected'], true) ? date('Y-m-d H:i:s') : null;

                $pdo->prepare(
                    'UPDATE payment_verifications
                     SET status = :st, reviewer_user_id = :rid, reviewer_notes = :notes, verified_at = :vat
                     WHERE id = :id'
                )->execute([
                    ':st' => $newStatus,
                    ':rid' => $reviewerId,
                    ':notes' => $cleanNotes,
                    ':vat' => $verifiedAt,
                    ':id' => $verificationId,
                ]);

                $pdo->prepare(
                    'UPDATE donations
                     SET verification_status = :st, reviewed_by_user_id = :rid, reviewed_at = :vat, review_notes = :notes
                     WHERE id = :did'
                )->execute([
                    ':st' => $newStatus,
                    ':rid' => $reviewerId,
                    ':vat' => $verifiedAt,
                    ':notes' => $cleanNotes,
                    ':did' => (int) $row['donation_id'],
                ]);

                $pdo->commit();
            } catch (\DomainException $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                return ['ok' => false, 'error' => $e->getMessage()];
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                return ['ok' => false, 'error' => 'db_error'];
            }
        } finally {
            if ($lockAcquired && $lockName !== null) {
                self::releaseTxLock($pdo, $lockName);
            }
        }

        // Notify donor if registered user (outside transaction & lock)
        if (!empty($row['donor_user_id'])) {
            $notif = new NotificationService();
            $notif->send(
                (int) $row['donor_user_id'],
                'تحديث حالة التحقق من التبرع ' . $row['reference_number'],
                'Donation Verification Update: ' . $row['reference_number'],
                'أصبحت حالة مراجعة الإيصال: ' . status_label($newStatus, 'ar') . ($cleanNotes !== '' ? ' — ملاحظة: ' . $cleanNotes : ''),
                'Your receipt verification status is now: ' . $newStatus . ($cleanNotes !== '' ? ' — Note: ' . $cleanNotes : ''),
                'donation',
                $row['donation_id']
            );
        }

        AuditService::log($reviewer, 'PAYMENT_VERIFICATION_DECISION', 'payment_verification', $verificationId, "Status changed {$oldStatus} -> {$newStatus}");
        return ['ok' => true, 'unchanged' => false];
    }

    public function reprocessVerification(int $verificationId, array $actor): array
    {
        $pdo = Database::getConnection();
        $oldStatus = '';
        $newStatus = '';

        $preStmt = $pdo->prepare(
            'SELECT pv.status AS pv_status, d.transaction_reference, d.verification_status AS don_status
             FROM payment_verifications pv
             INNER JOIN donations d ON d.id = pv.donation_id
             WHERE pv.id = :id LIMIT 1'
        );
        $preStmt->execute([':id' => $verificationId]);
        $preRow = $preStmt->fetch(\PDO::FETCH_ASSOC);
        if (!$preRow) {
            return ['ok' => false, 'error' => 'not_found'];
        }
        if (in_array((string) $preRow['don_status'], ['Approved', 'Rejected'], true)
            || in_array((string) $preRow['pv_status'], ['Approved', 'Rejected'], true)) {
            return ['ok' => false, 'error' => 'finalized_cannot_reprocess'];
        }

        $initialTxNorm = self::normalizeTxReference((string) $preRow['transaction_reference']);
        $lockName = self::txLockName((string) $preRow['transaction_reference']);
        $lockAcquired = self::acquireTxLock($pdo, $lockName, 5);
        if (!$lockAcquired) {
            return ['ok' => false, 'error' => 'lock_timeout'];
        }

        try {
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare(
                    'SELECT pv.*, d.donor_user_id, d.initiative_id, d.sponsorship_case_id, d.amount, d.currency,
                            d.transaction_reference, d.payment_date, d.payment_method, d.reference_number,
                            d.verification_status AS old_don_status, u.original_filename
                     FROM payment_verifications pv
                     INNER JOIN donations d ON d.id = pv.donation_id
                     INNER JOIN donation_receipts r ON r.id = pv.receipt_id
                     INNER JOIN uploaded_documents u ON u.id = r.document_id
                     WHERE pv.id = :id LIMIT 1 FOR UPDATE'
                );
                $stmt->execute([':id' => $verificationId]);
                $row = $stmt->fetch(\PDO::FETCH_ASSOC);
                if (!$row) {
                    $pdo->rollBack();
                    return ['ok' => false, 'error' => 'not_found'];
                }

                if (self::normalizeTxReference((string) $row['transaction_reference']) !== $initialTxNorm) {
                    $pdo->rollBack();
                    return ['ok' => false, 'error' => 'concurrent_state_changed'];
                }

                $oldStatus = (string) $row['old_don_status'];
                $oldPvStatus = (string) $row['status'];
                if (in_array($oldStatus, ['Approved', 'Rejected'], true) || in_array($oldPvStatus, ['Approved', 'Rejected'], true)) {
                    $pdo->rollBack();
                    return ['ok' => false, 'error' => 'finalized_cannot_reprocess'];
                }

                $rules = $this->getRulesConfig();
                $analysis = $this->analyzeReceipt(
                    [
                        'id' => $row['donation_id'],
                        'amount' => $row['amount'],
                        'currency' => $row['currency'],
                        'transaction_reference' => $row['transaction_reference'],
                        'payment_date' => $row['payment_date'],
                        'payment_method' => $row['payment_method'],
                    ],
                    ['original_filename' => $row['original_filename']],
                    $rules
                );

                $newStatus = (string) $analysis['status'];
                $verifiedAt = in_array($newStatus, ['Approved', 'Rejected'], true) ? date('Y-m-d H:i:s') : null;

                if ($oldStatus !== $newStatus) {
                    $this->syncLinkedRecords($pdo, $row, $oldStatus, $newStatus);
                }

                $pdo->prepare(
                    'UPDATE payment_verifications
                     SET extracted_amount = :xa, extracted_reference = :xr, extracted_date = :xd,
                         ocr_confidence = :conf, raw_extracted_text = :raw, rule_evaluation_json = :rules,
                         status = :st, verified_at = :vat
                     WHERE id = :id'
                )->execute([
                    ':xa' => $analysis['extracted_amount'],
                    ':xr' => $analysis['extracted_reference'],
                    ':xd' => $analysis['extracted_date'],
                    ':conf' => $analysis['ocr_confidence'],
                    ':raw' => $analysis['raw_extracted_text'],
                    ':rules' => $analysis['rule_evaluation_json'],
                    ':st' => $newStatus,
                    ':vat' => $verifiedAt,
                    ':id' => $verificationId,
                ]);

                $pdo->prepare(
                    'UPDATE donations SET verification_status = :st, reviewed_at = :vat WHERE id = :did'
                )->execute([
                    ':st' => $newStatus,
                    ':vat' => $verifiedAt,
                    ':did' => (int) $row['donation_id'],
                ]);

                $pdo->commit();
            } catch (\DomainException $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                return ['ok' => false, 'error' => $e->getMessage()];
            } catch (\Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                return ['ok' => false, 'error' => 'db_error'];
            }
        } finally {
            if ($lockAcquired) {
                self::releaseTxLock($pdo, $lockName);
            }
        }

        AuditService::log($actor, 'PAYMENT_REPROCESSED', 'payment_verification', $verificationId, "Re-ran smart verification: {$oldStatus} -> {$newStatus}");
        return ['ok' => true, 'old_status' => $oldStatus, 'new_status' => $newStatus];
    }

    private function syncLinkedRecords(\PDO $pdo, array $row, string $oldStatus, string $newStatus): void
    {
        $amount = (float) $row['amount'];
        $donationId = (int) $row['donation_id'];
        $donorUserId = !empty($row['donor_user_id']) ? (int) $row['donor_user_id'] : null;

        // Guard against approving two donations carrying the same normalized transaction_reference
        if ($newStatus === 'Approved') {
            $normTx = self::normalizeTxReference((string) ($row['transaction_reference'] ?? ''));
            if ($normTx !== '') {
                $dupApprovedStmt = $pdo->prepare(
                    'SELECT id FROM donations
                     WHERE LOWER(TRIM(transaction_reference)) = :norm_tx
                       AND id != :did
                       AND verification_status = "Approved"
                     LIMIT 1 FOR UPDATE'
                );
                $dupApprovedStmt->execute([':norm_tx' => $normTx, ':did' => $donationId]);
                if ($dupApprovedStmt->fetch(\PDO::FETCH_ASSOC)) {
                    throw new \DomainException('duplicate_transaction_reference');
                }
            }
        }

        // Adjust initiative collected_amount safely when transitioning to/from Approved
        if (!empty($row['initiative_id'])) {
            if ($oldStatus !== 'Approved' && $newStatus === 'Approved') {
                $pdo->prepare('UPDATE initiatives SET collected_amount = collected_amount + :amt WHERE id = :iid')
                    ->execute([':amt' => $amount, ':iid' => (int) $row['initiative_id']]);
            } elseif ($oldStatus === 'Approved' && $newStatus !== 'Approved') {
                $pdo->prepare('UPDATE initiatives SET collected_amount = GREATEST(0, collected_amount - :amt) WHERE id = :iid')
                    ->execute([':amt' => $amount, ':iid' => (int) $row['initiative_id']]);
            }
        }

        // Synchronize linked sponsorship lifecycle atomically under row lock
        if (empty($row['sponsorship_case_id'])) {
            return;
        }

        $sponsorshipId = (int) $row['sponsorship_case_id'];
        $spStmt = $pdo->prepare(
            'SELECT id, status, sponsor_user_id, start_date, end_date
             FROM sponsorships WHERE id = :sid LIMIT 1 FOR UPDATE'
        );
        $spStmt->execute([':sid' => $sponsorshipId]);
        $sp = $spStmt->fetch(\PDO::FETCH_ASSOC);
        if (!$sp) {
            return;
        }

        $otherApprovedStmt = $pdo->prepare(
            'SELECT id, donor_user_id FROM donations
             WHERE sponsorship_case_id = :sid AND id != :did AND verification_status = "Approved"
             ORDER BY id DESC LIMIT 1 FOR UPDATE'
        );
        $otherApprovedStmt->execute([':sid' => $sponsorshipId, ':did' => $donationId]);
        $otherApproved = $otherApprovedStmt->fetch(\PDO::FETCH_ASSOC) ?: null;

        $otherPendingStmt = $pdo->prepare(
            'SELECT id, donor_user_id FROM donations
             WHERE sponsorship_case_id = :sid AND id != :did
               AND verification_status IN ("Pending", "Processing", "Requires Manual Review")
             ORDER BY id DESC LIMIT 1 FOR UPDATE'
        );
        $otherPendingStmt->execute([':sid' => $sponsorshipId, ':did' => $donationId]);
        $otherPending = $otherPendingStmt->fetch(\PDO::FETCH_ASSOC) ?: null;

        if ($newStatus === 'Approved') {
            if ($otherApproved || (string) $sp['status'] === 'completed' || ((string) $sp['status'] === 'active' && $oldStatus !== 'Approved')) {
                throw new \DomainException('sponsorship_already_approved');
            }

            $pdo->prepare(
                'UPDATE sponsorships
                 SET status = "active",
                     sponsor_user_id = :uid,
                     start_date = COALESCE(start_date, CURDATE()),
                     end_date = COALESCE(end_date, DATE_ADD(CURDATE(), INTERVAL 1 YEAR))
                 WHERE id = :sid'
            )->execute([
                ':uid' => $donorUserId,
                ':sid' => $sponsorshipId,
            ]);
            return;
        }

        if ($newStatus === 'Rejected') {
            if ($otherApproved) {
                $approvedSponsorId = !empty($otherApproved['donor_user_id']) ? (int) $otherApproved['donor_user_id'] : null;
                $pdo->prepare(
                    'UPDATE sponsorships
                     SET status = "active",
                         sponsor_user_id = :uid,
                         start_date = COALESCE(start_date, CURDATE()),
                         end_date = COALESCE(end_date, DATE_ADD(CURDATE(), INTERVAL 1 YEAR))
                     WHERE id = :sid'
                )->execute([
                    ':uid' => $approvedSponsorId,
                    ':sid' => $sponsorshipId,
                ]);
            } elseif ($otherPending) {
                $pendingSponsorId = !empty($otherPending['donor_user_id']) ? (int) $otherPending['donor_user_id'] : null;
                $pdo->prepare(
                    'UPDATE sponsorships
                     SET status = "pending",
                         sponsor_user_id = :uid,
                         start_date = NULL,
                         end_date = NULL
                     WHERE id = :sid'
                )->execute([
                    ':uid' => $pendingSponsorId,
                    ':sid' => $sponsorshipId,
                ]);
            } else {
                $pdo->prepare(
                    'UPDATE sponsorships
                     SET status = "available",
                         sponsor_user_id = NULL,
                         start_date = NULL,
                         end_date = NULL
                     WHERE id = :sid'
                )->execute([':sid' => $sponsorshipId]);
            }
            return;
        }

        // Pending / Processing / Requires Manual Review (including reversal from Approved)
        if ($otherApproved) {
            $approvedSponsorId = !empty($otherApproved['donor_user_id']) ? (int) $otherApproved['donor_user_id'] : null;
            $pdo->prepare(
                'UPDATE sponsorships
                 SET status = "active",
                     sponsor_user_id = :uid,
                     start_date = COALESCE(start_date, CURDATE()),
                     end_date = COALESCE(end_date, DATE_ADD(CURDATE(), INTERVAL 1 YEAR))
                 WHERE id = :sid'
            )->execute([
                ':uid' => $approvedSponsorId,
                ':sid' => $sponsorshipId,
            ]);
        } else {
            $pdo->prepare(
                'UPDATE sponsorships
                 SET status = "pending",
                     sponsor_user_id = :uid,
                     start_date = NULL,
                     end_date = NULL
                 WHERE id = :sid'
            )->execute([
                ':uid' => $donorUserId,
                ':sid' => $sponsorshipId,
            ]);
        }
    }
}
