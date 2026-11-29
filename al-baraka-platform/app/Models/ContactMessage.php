<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class ContactMessage extends BaseModel
{
    protected string $table = 'contact_messages';

    public function allMessages(): array
    {
        return $this->db()->query('SELECT * FROM contact_messages ORDER BY id DESC')->fetchAll(PDO::FETCH_ASSOC);
    }

    public function create(array $data): int
    {
        $stmt = $this->db()->prepare(
            'INSERT INTO contact_messages (category, sender_name, sender_email, sender_phone, message, status)
             VALUES (:cat, :name, :email, :phone, :msg, "new")'
        );
        $stmt->execute([
            ':cat' => $data['category'] ?? 'general',
            ':name' => $data['sender_name'],
            ':email' => strtolower(trim($data['sender_email'])),
            ':phone' => $data['sender_phone'] ?? '',
            ':msg' => $data['message'],
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function reply(int $id, string $status, string $reply): void
    {
        $stmt = $this->db()->prepare(
            'UPDATE contact_messages SET status = :st, admin_reply = :rep WHERE id = :id'
        );
        $stmt->execute([':st' => $status, ':rep' => $reply, ':id' => $id]);
    }
}
