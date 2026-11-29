<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class News extends BaseModel
{
    protected string $table = 'news';

    public function published(): array
    {
        return $this->db()->query(
            'SELECT * FROM news WHERE status = "published" ORDER BY is_featured DESC, published_at DESC'
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    public function allAdmin(): array
    {
        return $this->db()->query('SELECT * FROM news ORDER BY id DESC')->fetchAll(PDO::FETCH_ASSOC);
    }

    public function create(array $data, int $authorId): int
    {
        $slug = strtolower(trim(preg_replace('/[^a-zA-Z0-9-]+/', '-', (string) ($data['title_en'] ?? 'news'))));
        $slug = trim($slug, '-') . '-' . random_int(10, 99);
        $stmt = $this->db()->prepare(
            'INSERT INTO news (slug, category_ar, category_en, title_ar, title_en, excerpt_ar, excerpt_en,
             content_ar, content_en, cover_image, is_featured, status, published_at, author_user_id)
             VALUES (:slug, :car, :cen, :tar, :ten, :ear, :een, :xar, :xen, :img, :feat, :st, NOW(), :uid)'
        );
        $stmt->execute([
            ':slug' => $slug,
            ':car' => $data['category_ar'],
            ':cen' => $data['category_en'],
            ':tar' => $data['title_ar'],
            ':ten' => $data['title_en'],
            ':ear' => $data['excerpt_ar'],
            ':een' => $data['excerpt_en'],
            ':xar' => $data['content_ar'],
            ':xen' => $data['content_en'],
            ':img' => $data['cover_image'] ?: 'assets/images/hero_albaraka_care_1795710651769.jpg',
            ':feat' => !empty($data['is_featured']) ? 1 : 0,
            ':st' => $data['status'] ?? 'published',
            ':uid' => $authorId,
        ]);
        return (int) $this->db()->lastInsertId();
    }
}
