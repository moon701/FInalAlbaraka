<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Volunteer extends BaseModel
{
    protected string $table = 'volunteer_applications';

    public function applications(?string $status = null): array
    {
        $sql = 'SELECT * FROM volunteer_applications WHERE 1=1';
        $params = [];
        if ($status !== null && $status !== '' && $status !== 'all') {
            $sql .= ' AND status = :st';
            $params[':st'] = $status;
        }
        $sql .= ' ORDER BY id DESC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function activities(): array
    {
        return $this->db()->query('SELECT * FROM volunteer_activities ORDER BY scheduled_date ASC')->fetchAll(PDO::FETCH_ASSOC);
    }

    public function lookupByCodeOrEmail(string $q): array
    {
        $stmt = $this->db()->prepare(
            'SELECT application_code, full_name, areas_of_interest, availability, status, created_at
             FROM volunteer_applications
             WHERE application_code = :c OR LOWER(email) = LOWER(:e)
             ORDER BY id DESC'
        );
        $stmt->execute([':c' => trim($q), ':e' => trim($q)]);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function createApplication(array $data, ?int $userId): array
    {
        $code = 'VOL-' . date('Y') . '-' . str_pad((string) random_int(100, 9999), 4, '0', STR_PAD_LEFT);
        $stmt = $this->db()->prepare(
            'INSERT INTO volunteer_applications (application_code, user_id, full_name, phone, email, age,
             general_location, skills, areas_of_interest, previous_experience, availability, notes, status)
             VALUES (:code, :uid, :name, :phone, :email, :age, :loc, :skills, :area, :exp, :avail, :notes, "pending")'
        );
        $stmt->execute([
            ':code' => $code,
            ':uid' => $userId,
            ':name' => $data['full_name'],
            ':phone' => $data['phone'],
            ':email' => strtolower(trim($data['email'])),
            ':age' => max(16, min(85, (int) $data['age'])),
            ':loc' => $data['general_location'],
            ':skills' => $data['skills'],
            ':area' => $data['areas_of_interest'],
            ':exp' => $data['previous_experience'] ?? '',
            ':avail' => $data['availability'],
            ':notes' => $data['notes'] ?? '',
        ]);
        return ['id' => (int) $this->db()->lastInsertId(), 'application_code' => $code];
    }

    public function updateApplicationStatus(int $id, string $status, int $reviewerId): void
    {
        $pdo = $this->db();
        $pdo->prepare('UPDATE volunteer_applications SET status = :st, reviewed_by_user_id = :rid WHERE id = :id')
            ->execute([':st' => $status, ':rid' => $reviewerId, ':id' => $id]);

        if ($status === 'approved') {
            $row = $this->find($id);
            if ($row) {
                $chk = $pdo->prepare('SELECT id FROM volunteers WHERE volunteer_code = :c LIMIT 1');
                $chk->execute([':c' => $row['application_code']]);
                if (!$chk->fetchColumn()) {
                    $pdo->prepare(
                        'INSERT INTO volunteers (user_id, volunteer_code, full_name, phone, email, general_location, skills, status)
                         VALUES (:uid, :code, :name, :phone, :email, :loc, :skills, "active")'
                    )->execute([
                        ':uid' => $row['user_id'],
                        ':code' => $row['application_code'],
                        ':name' => $row['full_name'],
                        ':phone' => $row['phone'],
                        ':email' => $row['email'],
                        ':loc' => $row['general_location'],
                        ':skills' => $row['skills'],
                    ]);
                }
            }
        }
    }
}
