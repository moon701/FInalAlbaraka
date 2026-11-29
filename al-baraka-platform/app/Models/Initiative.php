<?php
declare(strict_types=1);

namespace App\Models;

use PDO;

final class Initiative extends BaseModel
{
    protected string $table = 'initiatives';

    public function categories(): array
    {
        return $this->db()->query('SELECT * FROM initiative_categories ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
    }

    public function allPublic(?string $categorySlug = null, ?string $status = null): array
    {
        $sql = 'SELECT i.*, ic.slug AS category_slug, ic.name_ar AS category_name_ar, ic.name_en AS category_name_en
                FROM initiatives i
                INNER JOIN initiative_categories ic ON ic.id = i.category_id
                WHERE i.status != "archived"';
        $params = [];
        if ($categorySlug !== null && $categorySlug !== '' && $categorySlug !== 'all') {
            $sql .= ' AND ic.slug = :cslug';
            $params[':cslug'] = $categorySlug;
        }
        if ($status !== null && $status !== '' && $status !== 'all') {
            $sql .= ' AND i.status = :st';
            $params[':st'] = $status;
        }
        $sql .= ' ORDER BY i.is_featured DESC, i.id ASC';
        $stmt = $this->db()->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    public function allScoped(?array $allowedInitiativeIds = null): array
    {
        $sql = 'SELECT i.*, ic.slug AS category_slug, ic.name_ar AS category_name_ar, ic.name_en AS category_name_en
                FROM initiatives i
                INNER JOIN initiative_categories ic ON ic.id = i.category_id';
        if ($allowedInitiativeIds !== null) {
            if (empty($allowedInitiativeIds)) {
                return [];
            }
            $in = implode(',', array_map('intval', $allowedInitiativeIds));
            $sql .= " WHERE i.id IN ($in)";
        }
        $sql .= ' ORDER BY i.id DESC';
        return $this->db()->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function create(array $data): int
    {
        $slug = strtolower(trim(preg_replace('/[^a-zA-Z0-9-]+/', '-', (string) ($data['title_en'] ?? 'initiative'))));
        $slug = trim($slug, '-') . '-' . random_int(10, 99);
        $stmt = $this->db()->prepare(
            'INSERT INTO initiatives (category_id, manager_user_id, slug, title_ar, title_en, description_ar, description_en,
             cover_image, target_amount, collected_amount, budget_amount, beneficiaries_target, beneficiaries_reached,
             location_ar, location_en, start_date, end_date, status, is_featured)
             VALUES (:cat, :mgr, :slug, :tar, :ten, :dar, :den, :img, :tamt, 0, :bamt, :btgt, :breach, :lar, :len, :sd, :ed, :st, :feat)'
        );
        $stmt->execute([
            ':cat' => (int) $data['category_id'],
            ':mgr' => !empty($data['manager_user_id']) ? (int) $data['manager_user_id'] : null,
            ':slug' => $slug,
            ':tar' => $data['title_ar'],
            ':ten' => $data['title_en'],
            ':dar' => $data['description_ar'],
            ':den' => $data['description_en'],
            ':img' => $data['cover_image'] ?: 'assets/images/hero_albaraka_care_1795710651769.jpg',
            ':tamt' => (float) $data['target_amount'],
            ':bamt' => (float) ($data['budget_amount'] ?: $data['target_amount']),
            ':btgt' => (int) ($data['beneficiaries_target'] ?? 100),
            ':breach' => (int) ($data['beneficiaries_reached'] ?? 0),
            ':lar' => $data['location_ar'],
            ':len' => $data['location_en'],
            ':sd' => $data['start_date'],
            ':ed' => $data['end_date'],
            ':st' => $data['status'] ?? 'active',
            ':feat' => !empty($data['is_featured']) ? 1 : 0,
        ]);
        return (int) $this->db()->lastInsertId();
    }

    public function updateInitiative(int $id, array $data): void
    {
        $stmt = $this->db()->prepare(
            'UPDATE initiatives SET category_id = :cat, title_ar = :tar, title_en = :ten, description_ar = :dar,
             description_en = :den, target_amount = :tamt, budget_amount = :bamt, beneficiaries_target = :btgt,
             beneficiaries_reached = :breach, location_ar = :lar, location_en = :len, start_date = :sd,
             end_date = :ed, status = :st, is_featured = :feat WHERE id = :id'
        );
        $stmt->execute([
            ':cat' => (int) $data['category_id'],
            ':tar' => $data['title_ar'],
            ':ten' => $data['title_en'],
            ':dar' => $data['description_ar'],
            ':den' => $data['description_en'],
            ':tamt' => (float) $data['target_amount'],
            ':bamt' => (float) ($data['budget_amount'] ?: $data['target_amount']),
            ':btgt' => (int) ($data['beneficiaries_target'] ?? 100),
            ':breach' => (int) ($data['beneficiaries_reached'] ?? 0),
            ':lar' => $data['location_ar'],
            ':len' => $data['location_en'],
            ':sd' => $data['start_date'],
            ':ed' => $data['end_date'],
            ':st' => $data['status'] ?? 'active',
            ':feat' => !empty($data['is_featured']) ? 1 : 0,
            ':id' => $id,
        ]);
    }
}
