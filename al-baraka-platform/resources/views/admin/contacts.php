<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'رسائل التواصل والشكاوى والمقترحات', 'Contact & Feedback Inbox')) ?></h1>
  </div>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'المرسل', 'Sender')) ?></th>
        <th><?= e(t($lang, 'الرسالة', 'Message')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'الرد والتحديث', 'Reply & Update')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($messages as $m): ?>
        <tr>
          <td><strong><?= e($m['sender_name']) ?></strong><br><span class="text-muted"><?= e($m['sender_email']) ?></span></td>
          <td><span class="badge badge-neutral"><?= e($m['category']) ?></span><br><?= e($m['message']) ?></td>
          <td><span class="badge <?= e(status_badge_class($m['status'])) ?>"><?= e(status_label($m['status'], $lang)) ?></span></td>
          <td>
            <?php if (\App\Services\PermissionService::can($currentUser, 'contacts:write')): ?>
              <form method="post" action="<?= e(route_url('/admin/contacts/' . (int) $m['id'] . '/reply')) ?>" class="flex-gap">
                <?= csrf_field() ?>
                <select name="status" class="form-control" style="max-width:130px;padding:0.35rem;">
                  <option value="new" <?= $m['status'] === 'new' ? 'selected' : '' ?>>New</option>
                  <option value="in_progress" <?= $m['status'] === 'in_progress' ? 'selected' : '' ?>>In Progress</option>
                  <option value="resolved" <?= $m['status'] === 'resolved' ? 'selected' : '' ?>>Resolved</option>
                </select>
                <input type="text" name="admin_reply" value="<?= e($m['admin_reply'] ?? '') ?>" placeholder="<?= e(t($lang, 'الرد الإداري', 'Reply')) ?>" class="form-control" style="max-width:200px;padding:0.35rem;">
                <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'حفظ', 'Save')) ?></button>
              </form>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
