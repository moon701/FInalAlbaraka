<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'سجل التدقيق الأمني والعمليات', 'Immutable System Audit Logs')) ?></h1>
  </div>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الوقت', 'Timestamp')) ?></th>
        <th><?= e(t($lang, 'المستخدم والدور', 'Actor & Role')) ?></th>
        <th><?= e(t($lang, 'الحدث', 'Action')) ?></th>
        <th><?= e(t($lang, 'الكيان', 'Entity')) ?></th>
        <th><?= e(t($lang, 'التفاصيل', 'Details')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($logs as $l): ?>
        <tr>
          <td class="tabular-nums"><?= e($l['created_at']) ?></td>
          <td><strong><?= e($l['actor_name']) ?></strong><br><span class="text-muted"><?= e($l['actor_role']) ?></span></td>
          <td><span class="badge badge-info"><?= e($l['action']) ?></span></td>
          <td class="tabular-nums"><?= e($l['entity_type']) ?> #<?= e($l['entity_id']) ?></td>
          <td><?= e($l['details']) ?></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
