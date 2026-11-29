<?php $u = $currentUser; ?>
<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'إدارة المخيمات والأنشطة الميدانية', 'Camps & Field Activities')) ?></h1>
  </div>
</div>

<?php if (\App\Services\PermissionService::can($u, 'camps:write') && $u['role_slug'] === 'super_admin'): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إضافة مخيم أو مركز رعاية جديد', 'Add New Care Camp')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/camps')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الاسم بالعربية', 'Name (AR)')) ?></label>
        <input type="text" name="name_ar" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الاسم بالإنجليزية', 'Name (EN)')) ?></label>
        <input type="text" name="name_en" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الموقع (AR)', 'Location (AR)')) ?></label>
        <input type="text" name="location_ar" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الموقع (EN)', 'Location (EN)')) ?></label>
        <input type="text" name="location_en" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'السعة الاستيعابية', 'Capacity')) ?></label>
        <input type="number" name="capacity" class="form-control" value="200" min="10">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'مدير المخيم', 'Camp Manager')) ?></label>
        <select name="manager_user_id" class="form-control">
          <option value="">—</option>
          <?php foreach ($managers as $m): ?>
            <option value="<?= (int) $m['id'] ?>"><?= e($m['full_name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ المخيم', 'Create Camp')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<div class="table-wrap mb-2">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الرمز', 'Code')) ?></th>
        <th><?= e(t($lang, 'المخيم', 'Camp')) ?></th>
        <th><?= e(t($lang, 'الموقع', 'Location')) ?></th>
        <th><?= e(t($lang, 'المستفيدون / الأسر', 'Beneficiaries / Families')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($camps as $c): ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($c['camp_code']) ?></strong></td>
          <td><?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?></td>
          <td><?= e($lang === 'en' ? $c['location_en'] : $c['location_ar']) ?></td>
          <td class="tabular-nums"><?= (int) $c['beneficiary_count'] ?> / <?= (int) $c['family_count'] ?></td>
          <td><span class="badge <?= e(status_badge_class($c['status'])) ?>"><?= e(status_label($c['status'], $lang)) ?></span></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>

<?php if (\App\Services\PermissionService::can($u, 'camp_activities:write')): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تسجيل نشاط ميداني جديد', 'Record Camp Field Activity')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/camp-activities')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المخيم', 'Camp')) ?></label>
        <select name="camp_id" class="form-control" required>
          <?php foreach ($camps as $c): ?>
            <option value="<?= (int) $c['id'] ?>"><?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'التاريخ', 'Date')) ?></label>
        <input type="date" name="activity_date" class="form-control" required value="<?= date('Y-m-d') ?>">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'عنوان النشاط (AR)', 'Activity Title (AR)')) ?></label>
        <input type="text" name="title_ar" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'عنوان النشاط (EN)', 'Activity Title (EN)')) ?></label>
        <input type="text" name="title_en" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'عدد المشاركين', 'Participants')) ?></label>
        <input type="number" name="participants_count" class="form-control" value="50">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الحالة', 'Status')) ?></label>
        <select name="status" class="form-control">
          <option value="planned"><?= e(status_label('planned', $lang)) ?></option>
          <option value="completed"><?= e(status_label('completed', $lang)) ?></option>
        </select>
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-accent"><?= e(t($lang, 'إضافة النشاط', 'Save Activity')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'المخيم', 'Camp')) ?></th>
        <th><?= e(t($lang, 'النشاط', 'Activity')) ?></th>
        <th><?= e(t($lang, 'التاريخ', 'Date')) ?></th>
        <th><?= e(t($lang, 'المشاركون', 'Participants')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($activities as $act): ?>
        <tr>
          <td><?= e($lang === 'en' ? $act['camp_name_en'] : $act['camp_name_ar']) ?></td>
          <td><?= e($lang === 'en' ? $act['title_en'] : $act['title_ar']) ?></td>
          <td class="tabular-nums"><?= e($act['activity_date']) ?></td>
          <td class="tabular-nums"><?= (int) $act['participants_count'] ?></td>
          <td><span class="badge <?= e(status_badge_class($act['status'])) ?>"><?= e(status_label($act['status'], $lang)) ?></span></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
