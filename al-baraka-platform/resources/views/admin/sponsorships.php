<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'إدارة كفالات الأيتام والدفعات', 'Orphan Sponsorships & Payments')) ?></h1>
  </div>
</div>

<?php if (\App\Services\PermissionService::can($currentUser, 'sponsorships:write')): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إضافة حالة كفالة عامة', 'Add Public Sponsorship Case')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/sponsorships')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'ربط بمستفيد (اختياري)', 'Link Beneficiary (Optional)')) ?></label>
        <select name="beneficiary_id" class="form-control">
          <option value="">—</option>
          <?php foreach ($beneficiaries as $b): ?>
            <option value="<?= (int) $b['id'] ?>"><?= e($b['beneficiary_code'] . ' — ' . $b['full_name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'نوع الكفالة', 'Type')) ?></label>
        <select name="sponsorship_type" class="form-control">
          <option value="comprehensive">Comprehensive / شاملة</option>
          <option value="educational">Educational / تعليمية</option>
          <option value="medical">Medical / صحية</option>
          <option value="nutritional">Nutritional / غذائية</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الفئة العمرية', 'Age Range')) ?></label>
        <input type="text" name="age_range" class="form-control" value="8–10" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المبلغ الشهري (USD)', 'Monthly Amount')) ?></label>
        <input type="number" name="monthly_amount" class="form-control" value="60" min="10" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'ملخص عام بدون اسم (AR)', 'Anonymized Summary (AR)')) ?></label>
        <input type="text" name="public_summary_ar" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'ملخص عام بدون اسم (EN)', 'Anonymized Summary (EN)')) ?></label>
        <input type="text" name="public_summary_en" class="form-control" required>
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'نشر حالة الكفالة', 'Publish Case')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الرمز', 'Case Code')) ?></th>
        <th><?= e(t($lang, 'النوع والمبلغ', 'Type & Amount')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'تسجيل دفعة شهرية', 'Log Monthly Payment')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($sponsorships as $sp): ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($sp['case_code']) ?></strong><br><span class="text-muted"><?= e($sp['beneficiary_name'] ?? '-') ?></span></td>
          <td class="tabular-nums"><?= e($sp['sponsorship_type']) ?> — <?= e(money_fmt($sp['monthly_amount'], $sp['currency'])) ?></td>
          <td><span class="badge <?= e(status_badge_class($sp['status'])) ?>"><?= e(status_label($sp['status'], $lang)) ?></span></td>
          <td>
            <?php if (\App\Services\PermissionService::can($currentUser, 'sponsorships:payments')): ?>
              <form method="post" action="<?= e(route_url('/admin/sponsorships/' . (int) $sp['id'] . '/payments')) ?>" class="flex-gap">
                <?= csrf_field() ?>
                <input type="text" name="billing_month" value="<?= date('Y-m') ?>" class="form-control" style="max-width:100px;padding:0.35rem;">
                <input type="number" name="amount" value="<?= (float) $sp['monthly_amount'] ?>" step="0.01" class="form-control" style="max-width:90px;padding:0.35rem;">
                <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تسجيل مدفوع', 'Mark Paid')) ?></button>
              </form>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
