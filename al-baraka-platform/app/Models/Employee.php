<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Employee extends BaseModel
{
    protected string $table = 'employees';

    public function allScoped(?array $allowedCampIds = null): array
    {
        $sql = 'SELECT e.*, c.name_ar AS camp_name_ar, c.name_en AS camp_name_en
                FROM employees e
                LEFT JOIN camps c ON c.id = e.camp_id
                WHERE 1=1';
        if ($allowedCampIds !== null) {
            if (empty($allowedCampIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedCampIds));
            $sql .= " AND e.camp_id IN ($in)";
        }
        $sql .= ' ORDER BY e.id ASC';
        return $this->db()->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function create(array $data): int
    {
        $code = 'EMP-' . str_pad((string) random_int(10, 999), 3, '0', STR_PAD_LEFT);
        $stmt = $this->db()->prepare(
            'INSERT INTO employees (camp_id, employee_code, full_name, job_title, department, phone, email, employment_status, joining_date, assigned_role)
             VALUES (:cid, :code, :name, :job, :dept, :phone, :email, :st, :jdate, :role)'
        );
        $stmt->execute([
            ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
            ':code' => $code,
            ':name' => $data['full_name'],
            ':job' => $data['job_title'],
            ':dept' => $data['department'],
            ':phone' => $data['phone'],
            ':email' => strtolower(trim($data['email'])),
            ':st' => $data['employment_status'] ?? 'active',
            ':jdate' => $data['joining_date'] ?: date('Y-m-d'),
            ':role' => $data['assigned_role'] ?? 'data_entry',
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function updateEmployee(int $id, array $data): void
    {
        $stmt = $this->db()->prepare(
            'UPDATE employees SET camp_id = :cid, full_name = :name, job_title = :job, department = :dept,
             phone = :phone, email = :email, employment_status = :st, assigned_role = :role WHERE id = :id'
        );
        $stmt->execute([
            ':cid' => !empty($data['camp_id']) ? (int) $data['camp_id'] : null,
            ':name' => $data['full_name'],
            ':job' => $data['job_title'],
            ':dept' => $data['department'],
            ':phone' => $data['phone'],
            ':email' => strtolower(trim($data['email'])),
            ':st' => $data['employment_status'] ?? 'active',
            ':role' => $data['assigned_role'] ?? 'data_entry',
            ':id' => $id,
        ]);
    }
}
