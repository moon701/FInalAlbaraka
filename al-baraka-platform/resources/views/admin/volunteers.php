<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'طلبات التطوع والمهام الميدانية', 'Volunteer Applications & Activities')) ?></h1>
  </div>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الرمز', 'Code')) ?></th>
        <th><?= e(t($lang, 'المتطوع', 'Applicant')) ?></th>
        <th><?= e(t($lang, 'المجال والمهارات', 'Interest & Skills')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'إجراء', 'Action')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($applications as $va): ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($va['application_code']) ?></strong></td>
          <td><?= e($va['full_name']) ?><br><span class="text-muted"><?= e($va['email']) ?> · <?= e($va['phone']) ?></span></td>
          <td><strong><?= e($va['areas_of_interest']) ?></strong><br><span class="text-muted"><?= e($va['skills']) ?></span></td>
          <td><span class="badge <?= e(status_badge_class($va['status'])) ?>"><?= e(status_label($va['status'], $lang)) ?></span></td>
          <td>
            <?php if (\App\Services\PermissionService::can($currentUser, 'volunteers:write')): ?>
              <form method="post" action="<?= e(route_url('/admin/volunteers/' . (int) $va['id'] . '/status')) ?>" class="flex-gap">
                <?= csrf_field() ?>
                <select name="status" class="form-control" style="max-width:130px;padding:0.35rem;">
                  <option value="pending" <?= $va['status'] === 'pending' ? 'selected' : '' ?>>Pending</option>
                  <option value="approved" <?= $va['status'] === 'approved' ? 'selected' : '' ?>>Approved</option>
                  <option value="waitlisted" <?= $va['status'] === 'waitlisted' ? 'selected' : '' ?>>Waitlisted</option>
                  <option value="rejected" <?= $va['status'] === 'rejected' ? 'selected' : '' ?>>Rejected</option>
                </select>
                <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'حفظ', 'Save')) ?></button>
              </form>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
