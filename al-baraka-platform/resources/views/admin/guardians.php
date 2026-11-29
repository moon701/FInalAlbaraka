<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'سجل الأوصياء وأولياء الأمور', 'Legal Guardians Registry')) ?></h1>
    <p class="section-subtitle"><?= e(t($lang, 'تحديث بيانات الأوصياء وأرشفتهم مع عرض الحسابات المرتبطة وصون ربط 1:1 والسجلات التاريخية.', 'Edit and archive guardians while displaying linked 1:1 portal accounts and preserving historical links.')) ?></p>
  </div>
  <form method="get" action="<?= e(route_url('/admin/guardians')) ?>" class="flex-gap">
    <input type="text" name="q" value="<?= e($q) ?>" class="form-control" placeholder="<?= e(t($lang, 'بحث بالاسم أو الهوية أو الهاتف...', 'Search name / ID / phone...')) ?>" style="max-width:210px;">
    <select name="camp_id" class="form-control" style="max-width:155px;">
      <option value=""><?= e(t($lang, 'كل المخيمات', 'All Camps')) ?></option>
      <?php foreach ($camps as $c): ?>
        <option value="<?= (int) $c['id'] ?>" <?= (int) $campId === (int) $c['id'] ? 'selected' : '' ?>>
          <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
        </option>
      <?php endforeach; ?>
    </select>
    <select name="status" class="form-control" style="max-width:150px;">
      <option value="all" <?= $status === 'all' ? 'selected' : '' ?>><?= e(t($lang, 'كل الحالات', 'All Statuses')) ?></option>
      <option value="non_archived" <?= $status === 'non_archived' ? 'selected' : '' ?>><?= e(t($lang, 'غير المؤرشفين', 'Non-Archived')) ?></option>
      <option value="active" <?= $status === 'active' ? 'selected' : '' ?>><?= e(status_label('active', $lang)) ?></option>
      <option value="pending_review" <?= $status === 'pending_review' ? 'selected' : '' ?>><?= e(status_label('pending_review', $lang)) ?></option>
      <option value="archived" <?= $status === 'archived' ? 'selected' : '' ?>><?= e(status_label('archived', $lang)) ?></option>
    </select>
    <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تصفية', 'Filter')) ?></button>
    <a href="<?= e(route_url('/admin/guardians')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'إعادة ضبط', 'Reset')) ?></a>
  </form>
</div>

<?php $canWriteGuardians = \App\Services\PermissionService::can($currentUser, 'guardians:write'); ?>
<?php if ($canWriteGuardians): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تسجيل وصي جديد', 'Register Guardian')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/guardians')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
        <input type="text" name="full_name" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'رقم الهوية الوطنية', 'National ID')) ?></label>
        <input type="text" name="national_id" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'رقم الهاتف', 'Phone')) ?></label>
        <input type="text" name="phone" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'هاتف بديل', 'Alt Phone')) ?></label>
        <input type="text" name="alt_phone" class="form-control">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'صلة القرابة', 'Relationship')) ?></label>
        <input type="text" name="relationship" class="form-control" required placeholder="الأم / الجد">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المنطقة', 'Location')) ?></label>
        <input type="text" name="general_location" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المخيم', 'Camp')) ?></label>
        <select name="camp_id" class="form-control">
          <?php if ($currentUser['role_slug'] !== 'camp_manager'): ?><option value="">—</option><?php endif; ?>
          <?php foreach ($camps as $c): ?>
            <option value="<?= (int) $c['id'] ?>"><?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الحالة', 'Status')) ?></label>
        <select name="status" class="form-control">
          <option value="active"><?= e(status_label('active', $lang)) ?></option>
          <option value="pending_review"><?= e(status_label('pending_review', $lang)) ?></option>
        </select>
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ الوصي', 'Save Guardian')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'الرمز', 'Code')) ?></th>
        <th><?= e(t($lang, 'الاسم والهوية', 'Name & ID')) ?></th>
        <th><?= e(t($lang, 'الهاتف والمخيم', 'Phone & Camp')) ?></th>
        <th><?= e(t($lang, 'حساب البوابة المرتبط (1:1)', 'Linked User Account (1:1)')) ?></th>
        <th><?= e(t($lang, 'الأبناء / الأسر', 'Children / Families')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'الإدارة', 'Actions')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php if (empty($guardians)): ?>
        <tr>
          <td colspan="7" class="text-muted"><?= e(t($lang, 'لا توجد سجلات أوصياء مطابقة للبحث.', 'No guardian records match your filter criteria.')) ?></td>
        </tr>
      <?php endif; ?>
      <?php foreach ($guardians as $g): ?>
        <?php
          $gid = (int) $g['id'];
          $editRowId = 'edit-guardian-' . $gid;
        ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($g['guardian_code']) ?></strong></td>
          <td>
            <strong><?= e($g['full_name']) ?></strong><br>
            <span class="text-muted tabular-nums"><?= e($g['national_id']) ?></span><br>
            <small class="text-muted"><?= e($g['relationship']) ?></small>
          </td>
          <td>
            <span class="tabular-nums"><?= e($g['phone']) ?></span>
            <?php if (!empty($g['alt_phone'])): ?>
              <br><small class="text-muted tabular-nums"><?= e($g['alt_phone']) ?></small>
            <?php endif; ?>
            <br><small class="text-muted"><?= e($lang === 'en' ? ($g['camp_name_en'] ?? $g['general_location']) : ($g['camp_name_ar'] ?? $g['general_location'])) ?></small>
          </td>
          <td>
            <?php if (!empty($g['linked_user_id'])): ?>
              <div><strong>#<?= (int) $g['linked_user_id'] ?> — <?= e((string) $g['linked_user_name']) ?></strong></div>
              <small class="text-muted"><?= e((string) $g['linked_user_email']) ?></small><br>
              <span class="badge <?= e(status_badge_class((string) ($g['linked_user_status'] ?? 'active'))) ?>"><?= e(status_label((string) ($g['linked_user_status'] ?? 'active'), $lang)) ?></span>
            <?php else: ?>
              <span class="text-muted"><?= e(t($lang, 'غير مرتبط بحساب بوابة', 'No portal account linked')) ?></span>
            <?php endif; ?>
          </td>
          <td class="tabular-nums">
            <?= e(t($lang, 'الأبناء:', 'Children:')) ?> <?= (int) $g['children_count'] ?><br>
            <small class="text-muted"><?= e(t($lang, 'الأسر:', 'Families:')) ?> <?= (int) ($g['families_count'] ?? 0) ?> · <?= e(t($lang, 'الطلبات:', 'Requests:')) ?> <?= (int) ($g['requests_count'] ?? 0) ?></small>
          </td>
          <td><span class="badge <?= e(status_badge_class($g['status'])) ?>"><?= e(status_label($g['status'], $lang)) ?></span></td>
          <td>
            <div class="flex-gap">
              <?php if ($canWriteGuardians): ?>
                <button type="button" class="btn btn-primary btn-sm" data-toggle-target="<?= e($editRowId) ?>">
                  <?= e(t($lang, 'تعديل', 'Edit')) ?>
                </button>
                <?php if ($g['status'] === 'active'): ?>
                  <form method="post" action="<?= e(route_url('/admin/guardians/' . $gid . '/archive')) ?>">
                    <?= csrf_field() ?>
                    <button type="submit" class="btn btn-outline btn-sm" data-confirm="<?= e(t($lang, 'تأكيد أرشفة ملف الوصي؟ تبقى ارتباطاته بالأسر والأبناء والحساب محفوظة.', 'Archive this guardian? Linked families, beneficiaries, requests, and user account link will remain intact.')) ?>">
                      <?= e(t($lang, 'أرشفة', 'Archive')) ?>
                    </button>
                  </form>
                <?php elseif ($g['status'] === 'archived'): ?>
                  <form method="post" action="<?= e(route_url('/admin/guardians/' . $gid . '/restore')) ?>">
                    <?= csrf_field() ?>
                    <button type="submit" class="btn btn-outline btn-sm" data-confirm="<?= e(t($lang, 'تأكيد استعادة ملف الوصي للحالة النشطة؟', 'Restore this guardian to active status?')) ?>">
                      <?= e(t($lang, 'استعادة', 'Restore')) ?>
                    </button>
                  </form>
                <?php endif; ?>
              <?php endif; ?>
            </div>
          </td>
        </tr>

        <?php if ($canWriteGuardians): ?>
          <tr id="<?= e($editRowId) ?>" class="hidden">
            <td colspan="7" style="background:#f7fafd;">
              <div class="card card-body" style="margin:0.25rem 0;">
                <div class="flex-between mb-2">
                  <div>
                    <h4 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'تعديل بيانات الوصي: ', 'Edit Guardian: ') . $g['guardian_code'] . ' — ' . $g['full_name']) ?></h4>
                    <?php if (!empty($g['linked_user_id'])): ?>
                      <small class="text-muted"><?= e(t($lang, 'ربط 1:1 بحساب البوابة (#', '1:1 portal link preserved (#') . (int) $g['linked_user_id'] . ' — ' . $g['linked_user_email'] . ')') ?></small>
                    <?php endif; ?>
                  </div>
                  <button type="button" class="btn btn-outline btn-sm" data-toggle-target="<?= e($editRowId) ?>"><?= e(t($lang, 'إغلاق', 'Close')) ?></button>
                </div>
                <form method="post" action="<?= e(route_url('/admin/guardians/' . $gid)) ?>" class="form-grid">
                  <?= csrf_field() ?>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
                    <input type="text" name="full_name" class="form-control" value="<?= e($g['full_name']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'رقم الهوية الوطنية', 'National ID')) ?></label>
                    <input type="text" name="national_id" class="form-control" value="<?= e($g['national_id']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'رقم الهاتف', 'Phone')) ?></label>
                    <input type="text" name="phone" class="form-control" value="<?= e($g['phone']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'هاتف بديل', 'Alt Phone')) ?></label>
                    <input type="text" name="alt_phone" class="form-control" value="<?= e((string) ($g['alt_phone'] ?? '')) ?>">
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'صلة القرابة', 'Relationship')) ?></label>
                    <input type="text" name="relationship" class="form-control" value="<?= e($g['relationship']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'المنطقة', 'Location')) ?></label>
                    <input type="text" name="general_location" class="form-control" value="<?= e($g['general_location']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'المخيم', 'Camp')) ?></label>
                    <select name="camp_id" class="form-control">
                      <?php if ($currentUser['role_slug'] !== 'camp_manager'): ?><option value="">—</option><?php endif; ?>
                      <?php foreach ($camps as $c): ?>
                        <option value="<?= (int) $c['id'] ?>" <?= (int) ($g['camp_id'] ?? 0) === (int) $c['id'] ? 'selected' : '' ?>>
                          <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
                        </option>
                      <?php endforeach; ?>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الحالة', 'Status')) ?></label>
                    <select name="status" class="form-control">
                      <option value="active" <?= $g['status'] === 'active' ? 'selected' : '' ?>><?= e(status_label('active', $lang)) ?></option>
                      <option value="pending_review" <?= $g['status'] === 'pending_review' ? 'selected' : '' ?>><?= e(status_label('pending_review', $lang)) ?></option>
                      <option value="archived" <?= $g['status'] === 'archived' ? 'selected' : '' ?>><?= e(status_label('archived', $lang)) ?></option>
                    </select>
                  </div>
                  <div class="form-group full flex-gap">
                    <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ التعديلات', 'Save Changes')) ?></button>
                    <button type="button" class="btn btn-outline" data-toggle-target="<?= e($editRowId) ?>"><?= e(t($lang, 'إلغاء', 'Cancel')) ?></button>
                  </div>
                </form>
              </div>
            </td>
          </tr>
        <?php endif; ?>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
