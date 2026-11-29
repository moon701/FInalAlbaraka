<?php
$campNameMap = [];
foreach ($camps as $c) {
    $campNameMap[(int) $c['id']] = $lang === 'en' ? $c['name_en'] : $c['name_ar'];
}
$initNameMap = [];
foreach ($initiatives as $i) {
    $initNameMap[(int) $i['id']] = $lang === 'en' ? $i['title_en'] : $i['title_ar'];
}
$userNameMap = [];
foreach ($users as $uItem) {
    $userNameMap[(int) $uItem['id']] = $uItem['full_name'];
}
?>

<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'إدارة المستخدمين والأدوار (RBAC)', 'User Accounts & Role Assignments')) ?></h1>
    <p class="section-subtitle"><?= e(t($lang, 'تعيين الأدوار التسعة وتخصيص المخيمات والمبادرات وربط حسابات أولياء الأمور.', 'Provision users across all 9 roles and bind scoped camps, initiatives, and 1-to-1 guardian links.')) ?></p>
  </div>
</div>

<div class="card card-body mb-2">
  <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إضافة مستخدم جديد', 'Create User Account')) ?></h3>
  <form method="post" action="<?= e(route_url('/admin/users')) ?>" class="form-grid">
    <?= csrf_field() ?>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
      <input type="text" name="full_name" class="form-control" required>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email')) ?></label>
      <input type="email" name="email" class="form-control" required>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'الهاتف', 'Phone')) ?></label>
      <input type="text" name="phone" class="form-control">
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'كلمة المرور (8 أحرف فأكثر)', 'Password (8+ chars)')) ?></label>
      <input type="password" name="password" class="form-control" required minlength="8">
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'الدور الوظيفي', 'Role')) ?></label>
      <select name="role_id" class="form-control" required>
        <?php foreach ($roles as $r): ?>
          <option value="<?= (int) $r['id'] ?>"><?= e($lang === 'en' ? $r['name_en'] : $r['name_ar']) ?> (<?= e($r['slug']) ?>)</option>
        <?php endforeach; ?>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'ربط بملف وصي (لدور Guardian فقط — ربط 1:1)', 'Link Guardian (Guardian Role Only — 1:1)')) ?></label>
      <select name="guardian_id" class="form-control">
        <option value=""><?= e(t($lang, '— غير مرتبط —', '— None —')) ?></option>
        <?php foreach ($guardians as $g): ?>
          <?php
            $linkedUid = !empty($g['user_id']) ? (int) $g['user_id'] : null;
            $linkedLabel = $linkedUid !== null
                ? ' (' . t($lang, 'مرتبط بحساب: ', 'Linked to: ') . ($userNameMap[$linkedUid] ?? ('#' . $linkedUid)) . ')'
                : '';
          ?>
          <option value="<?= (int) $g['id'] ?>" <?= $linkedUid !== null ? 'disabled' : '' ?>>
            <?= e($g['guardian_code'] . ' — ' . $g['full_name'] . $linkedLabel) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'المخيمات المخصصة (لمدير المخيم)', 'Assigned Camps (Camp Manager)')) ?></label>
      <select name="camp_ids[]" class="form-control" multiple size="3">
        <?php foreach ($camps as $c): ?>
          <option value="<?= (int) $c['id'] ?>"><?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'المبادرات المخصصة (لمدير المبادرات)', 'Assigned Initiatives (Initiative Manager)')) ?></label>
      <select name="initiative_ids[]" class="form-control" multiple size="3">
        <?php foreach ($initiatives as $i): ?>
          <option value="<?= (int) $i['id'] ?>"><?= e($lang === 'en' ? $i['title_en'] : $i['title_ar']) ?></option>
        <?php endforeach; ?>
      </select>
    </div>
    <div class="form-group full">
      <button type="submit" class="btn btn-primary"><?= e(t($lang, 'إنشاء المستخدم', 'Create User')) ?></button>
    </div>
  </form>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th>ID</th>
        <th><?= e(t($lang, 'الاسم والبريد', 'Name & Email')) ?></th>
        <th><?= e(t($lang, 'الدور والنطاق المرتبط', 'Role & Linked Scope')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'الإدارة والتعديل', 'Manage & Edit')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($users as $usr): ?>
        <?php
          $uid = (int) $usr['id'];
          $editRowId = 'edit-user-' . $uid;
          $userCampIds = array_map('intval', $usr['camp_ids'] ?? []);
          $userInitIds = array_map('intval', $usr['initiative_ids'] ?? []);
        ?>
        <tr>
          <td class="tabular-nums">#<?= $uid ?></td>
          <td>
            <strong><?= e($usr['full_name']) ?></strong><br>
            <span class="text-muted"><?= e($usr['email']) ?></span>
            <?php if (!empty($usr['phone'])): ?>
              <br><small class="text-muted"><?= e($usr['phone']) ?></small>
            <?php endif; ?>
          </td>
          <td>
            <span class="badge badge-info"><?= e(role_label($usr['role_slug'], $lang)) ?></span>
            <?php if (!empty($usr['guardian_id'])): ?>
              <div class="mt-1">
                <small class="text-muted">
                  <?= e(t($lang, 'الوصي المرتبط:', 'Linked Guardian:')) ?>
                  <strong><?= e(($usr['guardian_code'] ?? ('#' . (int) $usr['guardian_id'])) . (!empty($usr['guardian_name']) ? ' — ' . $usr['guardian_name'] : '')) ?></strong>
                </small>
              </div>
            <?php endif; ?>
            <?php if (!empty($userCampIds)): ?>
              <div class="mt-1">
                <small class="text-muted">
                  <?= e(t($lang, 'المخيمات:', 'Camps:')) ?>
                  <?= e(implode('، ', array_map(static fn (int $cid) => $campNameMap[$cid] ?? ('#' . $cid), $userCampIds))) ?>
                </small>
              </div>
            <?php endif; ?>
            <?php if (!empty($userInitIds)): ?>
              <div class="mt-1">
                <small class="text-muted">
                  <?= e(t($lang, 'المبادرات:', 'Initiatives:')) ?>
                  <?= e(implode('، ', array_map(static fn (int $iid) => $initNameMap[$iid] ?? ('#' . $iid), $userInitIds))) ?>
                </small>
              </div>
            <?php endif; ?>
          </td>
          <td><span class="badge <?= e(status_badge_class($usr['status'])) ?>"><?= e(status_label($usr['status'], $lang)) ?></span></td>
          <td>
            <div class="flex-gap">
              <form method="post" action="<?= e(route_url('/admin/users/' . $uid)) ?>" class="flex-gap">
                <?= csrf_field() ?>
                <select name="role_id" class="form-control" style="max-width:165px;padding:0.35rem;">
                  <?php foreach ($roles as $r): ?>
                    <option value="<?= (int) $r['id'] ?>" <?= (int) $usr['role_id'] === (int) $r['id'] ? 'selected' : '' ?>><?= e(role_label($r['slug'], $lang)) ?></option>
                  <?php endforeach; ?>
                </select>
                <select name="status" class="form-control" style="max-width:115px;padding:0.35rem;">
                  <option value="active" <?= $usr['status'] === 'active' ? 'selected' : '' ?>><?= e(status_label('active', $lang)) ?></option>
                  <option value="inactive" <?= $usr['status'] === 'inactive' ? 'selected' : '' ?>><?= e(status_label('inactive', $lang)) ?></option>
                  <option value="suspended" <?= $usr['status'] === 'suspended' ? 'selected' : '' ?>><?= e(status_label('suspended', $lang)) ?></option>
                </select>
                <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'حفظ سريع', 'Quick Save')) ?></button>
              </form>
              <button type="button" class="btn btn-primary btn-sm" data-toggle-target="<?= e($editRowId) ?>">
                <?= e(t($lang, 'تعديل كامل', 'Full Edit')) ?>
              </button>
            </div>
          </td>
        </tr>
        <tr id="<?= e($editRowId) ?>" class="hidden">
          <td colspan="5" style="background:#f7fafd;">
            <div class="card card-body" style="margin:0.25rem 0;">
              <div class="flex-between mb-2">
                <h4 style="margin:0;color:#1a4f7a;">
                  <?= e(t($lang, 'تعديل بيانات المستخدم الكاملة: ', 'Full Edit User Account: ') . $usr['full_name']) ?>
                </h4>
                <button type="button" class="btn btn-outline btn-sm" data-toggle-target="<?= e($editRowId) ?>">
                  <?= e(t($lang, 'إغلاق', 'Close')) ?>
                </button>
              </div>
              <form method="post" action="<?= e(route_url('/admin/users/' . $uid)) ?>" class="form-grid">
                <?= csrf_field() ?>
                <input type="hidden" name="sync_camps" value="1">
                <input type="hidden" name="sync_initiatives" value="1">
                <input type="hidden" name="sync_guardian" value="1">

                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
                  <input type="text" name="full_name" class="form-control" value="<?= e($usr['full_name']) ?>" required>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email')) ?></label>
                  <input type="email" name="email" class="form-control" value="<?= e($usr['email']) ?>" required>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'الهاتف', 'Phone')) ?></label>
                  <input type="text" name="phone" class="form-control" value="<?= e((string) ($usr['phone'] ?? '')) ?>">
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'اللغة المفضلة', 'Preferred Language')) ?></label>
                  <select name="preferred_lang" class="form-control">
                    <option value="ar" <?= ($usr['preferred_lang'] ?? 'ar') === 'ar' ? 'selected' : '' ?>>العربية (ar)</option>
                    <option value="en" <?= ($usr['preferred_lang'] ?? 'ar') === 'en' ? 'selected' : '' ?>>English (en)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'الدور الوظيفي', 'Role')) ?></label>
                  <select name="role_id" class="form-control" required>
                    <?php foreach ($roles as $r): ?>
                      <option value="<?= (int) $r['id'] ?>" <?= (int) $usr['role_id'] === (int) $r['id'] ? 'selected' : '' ?>>
                        <?= e($lang === 'en' ? $r['name_en'] : $r['name_ar']) ?> (<?= e($r['slug']) ?>)
                      </option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'الحالة', 'Status')) ?></label>
                  <select name="status" class="form-control" required>
                    <option value="active" <?= $usr['status'] === 'active' ? 'selected' : '' ?>><?= e(status_label('active', $lang)) ?></option>
                    <option value="inactive" <?= $usr['status'] === 'inactive' ? 'selected' : '' ?>><?= e(status_label('inactive', $lang)) ?></option>
                    <option value="suspended" <?= $usr['status'] === 'suspended' ? 'selected' : '' ?>><?= e(status_label('suspended', $lang)) ?></option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'كلمة مرور جديدة (اختياري)', 'New Password (Optional)')) ?></label>
                  <input type="password" name="new_password" class="form-control" minlength="8" autocomplete="new-password"
                         placeholder="<?= e(t($lang, 'اتركه فارغًا للإبقاء على كلمة المرور الحالية', 'Leave blank to keep current password')) ?>">
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'ملف الوصي المرتبط (لدور Guardian فقط — ربط 1:1)', 'Linked Guardian (Guardian Role Only — 1:1)')) ?></label>
                  <select name="guardian_id" class="form-control">
                    <option value=""><?= e(t($lang, '— غير مرتبط / فك الربط —', '— None / Unlink —')) ?></option>
                    <?php foreach ($guardians as $g): ?>
                      <?php
                        $gid = (int) $g['id'];
                        $gLinkedUid = !empty($g['user_id']) ? (int) $g['user_id'] : null;
                        $isCurrentLink = ((int) ($usr['guardian_id'] ?? 0) === $gid) || ($gLinkedUid === $uid);
                        $isTakenByOther = ($gLinkedUid !== null && $gLinkedUid !== $uid);
                        $gSuffix = $isTakenByOther
                            ? ' (' . t($lang, 'مرتبط بمستخدم آخر: ', 'Linked to: ') . ($userNameMap[$gLinkedUid] ?? ('#' . $gLinkedUid)) . ')'
                            : '';
                      ?>
                      <option value="<?= $gid ?>" <?= $isCurrentLink ? 'selected' : '' ?> <?= $isTakenByOther ? 'disabled' : '' ?>>
                        <?= e($g['guardian_code'] . ' — ' . $g['full_name'] . $gSuffix) ?>
                      </option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'المخيمات المخصصة', 'Assigned Camps')) ?></label>
                  <select name="camp_ids[]" class="form-control" multiple size="4">
                    <?php foreach ($camps as $c): ?>
                      <option value="<?= (int) $c['id'] ?>" <?= in_array((int) $c['id'], $userCampIds, true) ? 'selected' : '' ?>>
                        <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
                      </option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label"><?= e(t($lang, 'المبادرات المخصصة', 'Assigned Initiatives')) ?></label>
                  <select name="initiative_ids[]" class="form-control" multiple size="4">
                    <?php foreach ($initiatives as $i): ?>
                      <option value="<?= (int) $i['id'] ?>" <?= in_array((int) $i['id'], $userInitIds, true) ? 'selected' : '' ?>>
                        <?= e($lang === 'en' ? $i['title_en'] : $i['title_ar']) ?>
                      </option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="form-group full flex-gap">
                  <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ التعديلات الكاملة', 'Save Full Changes')) ?></button>
                  <button type="button" class="btn btn-outline" data-toggle-target="<?= e($editRowId) ?>"><?= e(t($lang, 'إلغاء', 'Cancel')) ?></button>
                </div>
              </form>
            </div>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
