<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class PaymentVerification extends BaseModel
{
    protected string $table = 'payment_verifications';

    public function allWithDetails(?string $statusFilter = null): array
    {
        $sql = 'SELECT pv.*, d.reference_number, d.payment_method, d.donor_email,
                       r.document_id, u.original_filename, u.storage_key, u.mime_type,
                       rev.full_name AS reviewer_name
                FROM payment_verifications pv
                INNER JOIN donations d ON d.id = pv.donation_id
                INNER JOIN donation_receipts r ON r.id = pv.receipt_id
                INNER JOIN uploaded_documents u ON u.id = r.document_id
                LEFT JOIN users rev ON rev.id = pv.reviewer_user_id
                WHERE 1=1';
        $params = [];
        if ($statusFilter !== null && $statusFilter !== '' && $statusFilter !== 'all') {
            $sql .= ' AND pv.status = :st';
            $params[':st'] = $statusFilter;
        }
        $sql .= ' ORDER BY FIELD(pv.status, "Requires Manual Review", "Pending", "Processing", "Approved", "Rejected"), pv.id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function findDocumentForDownload(int $documentId): ?array
    {
        $stmt = $this->db()->prepare(
            'SELECT u.*, d.donor_user_id
             FROM uploaded_documents u
             LEFT JOIN donations d ON (u.owner_type = "donation_receipt" AND d.id = u.owner_id)
             WHERE u.id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $documentId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }
}
