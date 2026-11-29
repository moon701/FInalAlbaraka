<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'إدارة المبادرات الإنسانية', 'Humanitarian Initiatives Management')) ?></h1>
  </div>
</div>

<?php if (\App\Services\PermissionService::can($currentUser, 'initiatives:write')): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إضافة مبادرة إنسانية جديدة', 'Create New Initiative')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/initiatives')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'التصنيف', 'Category')) ?></label>
        <select name="category_id" class="form-control">
          <?php foreach ($categories as $c): ?>
            <option value="<?= (int) $c['id'] ?>"><?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المبلغ المستهدف (USD)', 'Target Amount (USD)')) ?></label>
        <input type="number" name="target_amount" step="0.01" min="10" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'العنوان (AR)', 'Title (AR)')) ?></label>
        <input type="text" name="title_ar" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'العنوان (EN)', 'Title (EN)')) ?></label>
        <input type="text" name="title_en" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الوصف (AR)', 'Description (AR)')) ?></label>
        <textarea name="description_ar" rows="2" class="form-control" required></textarea>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الوصف (EN)', 'Description (EN)')) ?></label>
        <textarea name="description_en" rows="2" class="form-control" required></textarea>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'تاريخ البدء / الانتهاء', 'Start & End Dates')) ?></label>
        <div class="flex-gap">
          <input type="date" name="start_date" class="form-control" value="<?= date('Y-m-d') ?>">
          <input type="date" name="end_date" class="form-control" value="<?= date('Y-m-d', strtotime('+90 days')) ?>">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المستهدفون من المستفيدين', 'Target Beneficiaries')) ?></label>
        <input type="number" name="beneficiaries_target" class="form-control" value="200">
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'إطلاق المبادرة', 'Publish Initiative')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'المبادرة', 'Initiative')) ?></th>
        <th><?= e(t($lang, 'التصنيف', 'Category')) ?></th>
        <th><?= e(t($lang, 'المحصل / المستهدف', 'Collected / Target')) ?></th>
        <th><?= e(t($lang, 'المستفيدون', 'Beneficiaries')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($initiatives as $i): ?>
        <tr>
          <td><strong><?= e($lang === 'en' ? $i['title_en'] : $i['title_ar']) ?></strong></td>
          <td><?= e($lang === 'en' ? $i['category_name_en'] : $i['category_name_ar']) ?></td>
          <td class="tabular-nums"><?= e(money_fmt($i['collected_amount'])) ?> / <?= e(money_fmt($i['target_amount'])) ?></td>
          <td class="tabular-nums"><?= (int) $i['beneficiaries_reached'] ?> / <?= (int) $i['beneficiaries_target'] ?></td>
          <td><span class="badge <?= e(status_badge_class($i['status'])) ?>"><?= e(status_label($i['status'], $lang)) ?></span></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
