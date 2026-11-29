<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Sponsorship extends BaseModel
{
    protected string $table = 'sponsorships';

    public function allPublic(): array
    {
        return $this->db()->query(
            'SELECT s.id, s.case_code, s.sponsorship_type, s.age_range, s.gender,
                    s.educational_level_ar, s.educational_level_en,
                    s.general_location_ar, s.general_location_en,
                    s.monthly_amount, s.currency, s.status,
                    s.public_summary_ar, s.public_summary_en
             FROM sponsorships s
             ORDER BY FIELD(s.status, "available", "pending", "active", "completed"), s.id ASC'
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    public function allAdmin(): array
    {
        return $this->db()->query(
            'SELECT s.*, b.full_name AS beneficiary_name, u.full_name AS sponsor_name, u.email AS sponsor_email
             FROM sponsorships s
             LEFT JOIN beneficiaries b ON b.id = s.beneficiary_id
             LEFT JOIN users u ON u.id = s.sponsor_user_id
             ORDER BY s.id DESC'
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    public function forSponsorUser(int $userId): array
    {
        $stmt = $this->db()->prepare(
            'SELECT s.* FROM sponsorships s WHERE s.sponsor_user_id = :uid ORDER BY s.id DESC'
        );
        $stmt->execute([':uid' => $userId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) {
            $pStmt = $this->db()->prepare('SELECT * FROM sponsorship_payments WHERE sponsorship_id = :sid ORDER BY billing_month DESC');
            $pStmt->execute([':sid' => $r['id']]);
            $r['payments'] = $pStmt->fetchAll(PDO::FETCH_ASSOC);
        }
        return $rows;
    }

    public function create(array $data): int
    {
        $code = 'ALBK-ORP-' . random_int(110, 999);
        $stmt = $this->db()->prepare(
            'INSERT INTO sponsorships (case_code, beneficiary_id, sponsor_user_id, sponsorship_type, age_range, gender,
             educational_level_ar, educational_level_en, general_location_ar, general_location_en,
             monthly_amount, currency, status, public_summary_ar, public_summary_en, progress_note_ar, progress_note_en)
             VALUES (:code, :bid, :suid, :stype, :age, :gen, :eduar, :eduen, :locar, :locen, :amt, :cur, :st, :sar, :sen, :par, :pen)'
        );
        $stmt->execute([
            ':code' => $code,
            ':bid' => !empty($data['beneficiary_id']) ? (int) $data['beneficiary_id'] : null,
            ':suid' => !empty($data['sponsor_user_id']) ? (int) $data['sponsor_user_id'] : null,
            ':stype' => $data['sponsorship_type'] ?? 'comprehensive',
            ':age' => $data['age_range'],
            ':gen' => $data['gender'] ?? 'male',
            ':eduar' => $data['educational_level_ar'],
            ':eduen' => $data['educational_level_en'],
            ':locar' => $data['general_location_ar'],
            ':locen' => $data['general_location_en'],
            ':amt' => (float) $data['monthly_amount'],
            ':cur' => $data['currency'] ?? 'USD',
            ':st' => $data['status'] ?? 'available',
            ':sar' => $data['public_summary_ar'],
            ':sen' => $data['public_summary_en'],
            ':par' => $data['progress_note_ar'] ?? null,
            ':pen' => $data['progress_note_en'] ?? null,
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function recordPayment(int $sponsorshipId, string $billingMonth, float $amount, string $status): int
    {
        $stmt = $this->db()->prepare(
            'INSERT INTO sponsorship_payments (sponsorship_id, billing_month, amount, status, paid_at)
             VALUES (:sid, :bm, :amt, :st, :pat)'
        );
        $stmt->execute([
            ':sid' => $sponsorshipId,
            ':bm' => $billingMonth,
            ':amt' => $amount,
            ':st' => $status,
            ':pat' => $status === 'paid' ? date('Y-m-d H:i:s') : null,
        ]);
        return (int) $this->db()->lastInsertId();
    }
}
