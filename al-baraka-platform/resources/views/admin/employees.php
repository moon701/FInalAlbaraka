<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'دليل الموظفين والكادر الإداري', 'Staff & Employees Directory')) ?></h1>
  </div>
</div>

<?php if (\App\Services\PermissionService::can($currentUser, 'employees:write') || \App\Services\PermissionService::can($currentUser, 'employees:camp_write')): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إضافة موظف جديد', 'Add Staff Member')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/employees')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
        <input type="text" name="full_name" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'البريد الوظيفي', 'Work Email')) ?></label>
        <input type="email" name="email" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المسمى الوظيفي', 'Job Title')) ?></label>
        <input type="text" name="job_title" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'القسم', 'Department')) ?></label>
        <input type="text" name="department" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الهاتف', 'Phone')) ?></label>
        <input type="text" name="phone" class="form-control">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المخيم (لموظفي المخيمات)', 'Camp')) ?></label>
        <select name="camp_id" class="form-control">
          <?php if ($currentUser['role_slug'] !== 'camp_manager'): ?><option value="">—</option><?php endif; ?>
          <?php foreach ($camps as $c): ?>
            <option value="<?= (int) $c['id'] ?>"><?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ الموظف', 'Save Employee')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الرمز', 'Code')) ?></th>
        <th><?= e(t($lang, 'الموظف', 'Employee')) ?></th>
        <th><?= e(t($lang, 'المسمى والقسم', 'Title & Dept')) ?></th>
        <th><?= e(t($lang, 'المخيم', 'Camp')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($employees as $emp): ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($emp['employee_code']) ?></strong></td>
          <td><?= e($emp['full_name']) ?><br><span class="text-muted"><?= e($emp['email']) ?></span></td>
          <td><?= e($emp['job_title']) ?><br><span class="text-muted"><?= e($emp['department']) ?></span></td>
          <td><?= e($lang === 'en' ? ($emp['camp_name_en'] ?? 'HQ') : ($emp['camp_name_ar'] ?? 'الإدارة العامة')) ?></td>
          <td><span class="badge <?= e(status_badge_class($emp['employment_status'])) ?>"><?= e(status_label($emp['employment_status'], $lang)) ?></span></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
