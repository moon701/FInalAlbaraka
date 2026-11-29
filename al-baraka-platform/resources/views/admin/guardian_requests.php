<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'طلبات الأوصياء وأولياء الأمور', 'Guardian Assistance Requests')) ?></h1>
  </div>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الوصي', 'Guardian')) ?></th>
        <th><?= e(t($lang, 'الموضوع والتفاصيل', 'Subject & Details')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'مراجعة وتحديث', 'Review & Update')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($requests as $req): ?>
        <tr>
          <td><strong><?= e($req['guardian_name']) ?></strong><br><span class="text-muted tabular-nums"><?= e($req['guardian_code']) ?></span></td>
          <td><strong><?= e($req['subject']) ?></strong><br><span class="text-muted"><?= e($req['details']) ?></span></td>
          <td><span class="badge <?= e(status_badge_class($req['status'])) ?>"><?= e(status_label($req['status'], $lang)) ?></span></td>
          <td>
            <form method="post" action="<?= e(route_url('/admin/guardian-requests/' . (int) $req['id'])) ?>" class="flex-gap">
              <?= csrf_field() ?>
              <select name="status" class="form-control" style="max-width:130px;padding:0.35rem;">
                <option value="pending" <?= $req['status'] === 'pending' ? 'selected' : '' ?>><?= e(status_label('pending', $lang)) ?></option>
                <option value="in_review" <?= $req['status'] === 'in_review' ? 'selected' : '' ?>><?= e(status_label('in_review', $lang)) ?></option>
                <option value="approved" <?= $req['status'] === 'approved' ? 'selected' : '' ?>><?= e(status_label('approved', $lang)) ?></option>
                <option value="rejected" <?= $req['status'] === 'rejected' ? 'selected' : '' ?>><?= e(status_label('rejected', $lang)) ?></option>
              </select>
              <input type="text" name="staff_notes" class="form-control" value="<?= e($req['staff_notes'] ?? '') ?>" placeholder="<?= e(t($lang, 'ملاحظة الفريق', 'Staff note')) ?>" style="max-width:210px;padding:0.35rem;">
              <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'حفظ', 'Save')) ?></button>
            </form>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
