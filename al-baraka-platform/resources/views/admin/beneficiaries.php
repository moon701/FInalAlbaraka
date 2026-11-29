<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'سجل المستفيدين والأيتام', 'Beneficiaries Registry')) ?></h1>
    <p class="section-subtitle"><?= e(t($lang, 'تسجيل وتحديث البيانات والأرشفة والوثائق مع منع التكرار وصون السجلات التاريخية.', 'Register, edit, archive, and manage beneficiary documents with duplicate prevention and historical preservation.')) ?></p>
  </div>
  <form method="get" action="<?= e(route_url('/admin/beneficiaries')) ?>" class="flex-gap">
    <input type="text" name="q" value="<?= e($q) ?>" class="form-control" placeholder="<?= e(t($lang, 'بحث بالاسم أو الهوية أو الرمز...', 'Search name / ID / code...')) ?>" style="max-width:210px;">
    <select name="family_id" class="form-control" style="max-width:170px;">
      <option value=""><?= e(t($lang, 'كل الأسر', 'All Families')) ?></option>
      <?php foreach ($families as $f): ?>
        <option value="<?= (int) $f['id'] ?>" <?= (int) $familyId === (int) $f['id'] ? 'selected' : '' ?>>
          <?= e($f['family_code'] . ' — ' . $f['head_name']) ?>
        </option>
      <?php endforeach; ?>
    </select>
    <select name="camp_id" class="form-control" style="max-width:160px;">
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
      <option value="sponsored" <?= $status === 'sponsored' ? 'selected' : '' ?>><?= e(status_label('sponsored', $lang)) ?></option>
      <option value="graduated" <?= $status === 'graduated' ? 'selected' : '' ?>><?= e(status_label('graduated', $lang)) ?></option>
      <option value="archived" <?= $status === 'archived' ? 'selected' : '' ?>><?= e(status_label('archived', $lang)) ?></option>
    </select>
    <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تصفية', 'Filter')) ?></button>
    <a href="<?= e(route_url('/admin/beneficiaries')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'إعادة ضبط', 'Reset')) ?></a>
  </form>
</div>

<?php if (\App\Services\PermissionService::can($currentUser, 'beneficiaries:write')): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تسجيل مستفيد جديد', 'Register New Beneficiary')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/beneficiaries')) ?>" class="form-grid">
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
        <label class="form-label"><?= e(t($lang, 'تاريخ الميلاد', 'Date of Birth')) ?></label>
        <input type="date" name="date_of_birth" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الجنس', 'Gender')) ?></label>
        <select name="gender" class="form-control">
          <option value="male"><?= e(t($lang, 'ذكر', 'Male')) ?></option>
          <option value="female"><?= e(t($lang, 'أنثى', 'Female')) ?></option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'المرحلة الدراسية', 'Educational Level')) ?></label>
        <input type="text" name="educational_level" class="form-control" required>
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
        <label class="form-label"><?= e(t($lang, 'الأسرة / الوصي', 'Family / Guardian')) ?></label>
        <div class="flex-gap">
          <select name="family_id" class="form-control" style="flex:1;">
            <option value=""><?= e(t($lang, 'الأسرة', 'Family')) ?></option>
            <?php foreach ($families as $f): ?>
              <option value="<?= (int) $f['id'] ?>">
                <?= e($f['family_code'] . ' — ' . $f['head_name'] . (!empty($f['archived']) ? ' (' . t($lang, 'مؤرشفة', 'Archived') . ')' : '')) ?>
              </option>
            <?php endforeach; ?>
          </select>
          <select name="guardian_id" class="form-control" style="flex:1;">
            <option value=""><?= e(t($lang, 'الوصي', 'Guardian')) ?></option>
            <?php foreach ($guardians as $g): ?>
              <option value="<?= (int) $g['id'] ?>">
                <?= e($g['guardian_code'] . ' — ' . $g['full_name'] . ($g['status'] === 'archived' ? ' (' . t($lang, 'مؤرشف', 'Archived') . ')' : '')) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </div>
      </div>
      <div class="form-group full">
        <label class="form-label"><?= e(t($lang, 'ملاحظات', 'Notes')) ?></label>
        <input type="text" name="notes" class="form-control" maxlength="1000">
      </div>
      <div class="form-group full">
        <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.88rem;">
          <input type="checkbox" name="is_orphan" value="1" checked>
          <span><?= e(t($lang, 'طفل يتيم مستحق لبرامج الكفالة', 'Orphan child eligible for sponsorship')) ?></span>
        </label>
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ المستفيد', 'Register Beneficiary')) ?></button>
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
        <th><?= e(t($lang, 'الأسرة والوصي', 'Family & Guardian')) ?></th>
        <th><?= e(t($lang, 'التعليم / المخيم', 'Education / Camp')) ?></th>
        <th><?= e(t($lang, 'الوثائق', 'Documents')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
        <th><?= e(t($lang, 'الإدارة', 'Actions')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php if (empty($beneficiaries)): ?>
        <tr>
          <td colspan="7" class="text-muted"><?= e(t($lang, 'لا توجد سجلات مطابقة لمعايير البحث.', 'No beneficiaries match your filter criteria.')) ?></td>
        </tr>
      <?php endif; ?>
      <?php foreach ($beneficiaries as $b): ?>
        <?php
          $bid = (int) $b['id'];
          $editRowId = 'edit-ben-' . $bid;
          $docsRowId = 'docs-ben-' . $bid;
          $benDocs = $documentsByBeneficiary[$bid] ?? [];
          $canWriteBen = \App\Services\PermissionService::can($currentUser, 'beneficiaries:write');
        ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($b['beneficiary_code']) ?></strong></td>
          <td>
            <strong><?= e($b['full_name']) ?></strong><br>
            <span class="text-muted tabular-nums"><?= e($b['national_id']) ?></span><br>
            <small class="text-muted tabular-nums"><?= e($b['date_of_birth']) ?> · <?= e($b['gender'] === 'female' ? t($lang, 'أنثى', 'Female') : t($lang, 'ذكر', 'Male')) ?></small>
          </td>
          <td>
            <?php if (!empty($b['family_code'])): ?>
              <div><small><?= e($b['family_code'] . ' — ' . ($b['family_head'] ?? '')) ?></small></div>
            <?php else: ?>
              <div><small class="text-muted"><?= e(t($lang, 'بدون أسرة مرتبطة', 'No family linked')) ?></small></div>
            <?php endif; ?>
            <?php if (!empty($b['guardian_name'])): ?>
              <div><small class="text-muted"><?= e(t($lang, 'الوصي:', 'Guardian:')) ?> <?= e(($b['guardian_code'] ?? '') . ' ' . $b['guardian_name']) ?></small></div>
            <?php endif; ?>
          </td>
          <td>
            <?= e($b['educational_level']) ?><br>
            <small class="text-muted"><?= e($lang === 'en' ? ($b['camp_name_en'] ?? $b['general_location']) : ($b['camp_name_ar'] ?? $b['general_location'])) ?></small>
          </td>
          <td>
            <button type="button" class="btn btn-outline btn-sm" data-toggle-target="<?= e($docsRowId) ?>">
              <?= e(t($lang, 'الوثائق', 'Docs')) ?> (<?= count($benDocs) ?>)
            </button>
          </td>
          <td><span class="badge <?= e(status_badge_class($b['status'])) ?>"><?= e(status_label($b['status'], $lang)) ?></span></td>
          <td>
            <div class="flex-gap">
              <?php if ($canWriteBen): ?>
                <button type="button" class="btn btn-primary btn-sm" data-toggle-target="<?= e($editRowId) ?>">
                  <?= e(t($lang, 'تعديل', 'Edit')) ?>
                </button>
                <?php if (in_array((string) $b['status'], ['active', 'sponsored'], true)): ?>
                  <form method="post" action="<?= e(route_url('/admin/beneficiaries/' . $bid . '/archive')) ?>">
                    <?= csrf_field() ?>
                    <button type="submit" class="btn btn-outline btn-sm" data-confirm="<?= e(t($lang, 'تأكيد أرشفة ملف المستفيد؟ ستبقى الكفالات والسجلات التاريخية محفوظة.', 'Archive this beneficiary? Historical sponsorships and links will be preserved.')) ?>">
                      <?= e(t($lang, 'أرشفة', 'Archive')) ?>
                    </button>
                  </form>
                <?php elseif ($b['status'] === 'archived'): ?>
                  <form method="post" action="<?= e(route_url('/admin/beneficiaries/' . $bid . '/restore')) ?>">
                    <?= csrf_field() ?>
                    <button type="submit" class="btn btn-outline btn-sm" data-confirm="<?= e(t($lang, 'تأكيد استعادة ملف المستفيد من الأرشيف؟', 'Restore this beneficiary from archive?')) ?>">
                      <?= e(t($lang, 'استعادة', 'Restore')) ?>
                    </button>
                  </form>
                <?php endif; ?>
              <?php endif; ?>
            </div>
          </td>
        </tr>

        <?php if ($canWriteBen): ?>
          <tr id="<?= e($editRowId) ?>" class="hidden">
            <td colspan="7" style="background:#f7fafd;">
              <div class="card card-body" style="margin:0.25rem 0;">
                <div class="flex-between mb-2">
                  <h4 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'تعديل بيانات المستفيد: ', 'Edit Beneficiary: ') . $b['beneficiary_code'] . ' — ' . $b['full_name']) ?></h4>
                  <button type="button" class="btn btn-outline btn-sm" data-toggle-target="<?= e($editRowId) ?>"><?= e(t($lang, 'إغلاق', 'Close')) ?></button>
                </div>
                <form method="post" action="<?= e(route_url('/admin/beneficiaries/' . $bid)) ?>" class="form-grid">
                  <?= csrf_field() ?>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
                    <input type="text" name="full_name" class="form-control" value="<?= e($b['full_name']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'رقم الهوية الوطنية', 'National ID')) ?></label>
                    <input type="text" name="national_id" class="form-control" value="<?= e($b['national_id']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'تاريخ الميلاد', 'Date of Birth')) ?></label>
                    <input type="date" name="date_of_birth" class="form-control" value="<?= e($b['date_of_birth']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الجنس', 'Gender')) ?></label>
                    <select name="gender" class="form-control">
                      <option value="male" <?= $b['gender'] === 'male' ? 'selected' : '' ?>><?= e(t($lang, 'ذكر', 'Male')) ?></option>
                      <option value="female" <?= $b['gender'] === 'female' ? 'selected' : '' ?>><?= e(t($lang, 'أنثى', 'Female')) ?></option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'المرحلة الدراسية', 'Educational Level')) ?></label>
                    <input type="text" name="educational_level" class="form-control" value="<?= e($b['educational_level']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'المنطقة', 'Location')) ?></label>
                    <input type="text" name="general_location" class="form-control" value="<?= e($b['general_location']) ?>" required>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'المخيم', 'Camp')) ?></label>
                    <select name="camp_id" class="form-control">
                      <?php if ($currentUser['role_slug'] !== 'camp_manager'): ?><option value="">—</option><?php endif; ?>
                      <?php foreach ($camps as $c): ?>
                        <option value="<?= (int) $c['id'] ?>" <?= (int) ($b['camp_id'] ?? 0) === (int) $c['id'] ? 'selected' : '' ?>>
                          <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
                        </option>
                      <?php endforeach; ?>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الحالة', 'Status')) ?></label>
                    <select name="status" class="form-control">
                      <option value="active" <?= $b['status'] === 'active' ? 'selected' : '' ?>><?= e(status_label('active', $lang)) ?></option>
                      <option value="sponsored" <?= $b['status'] === 'sponsored' ? 'selected' : '' ?>><?= e(status_label('sponsored', $lang)) ?></option>
                      <option value="graduated" <?= $b['status'] === 'graduated' ? 'selected' : '' ?>><?= e(status_label('graduated', $lang)) ?></option>
                      <option value="archived" <?= $b['status'] === 'archived' ? 'selected' : '' ?>><?= e(status_label('archived', $lang)) ?></option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الأسرة', 'Family')) ?></label>
                    <select name="family_id" class="form-control">
                      <option value="">—</option>
                      <?php foreach ($families as $f): ?>
                        <option value="<?= (int) $f['id'] ?>" <?= (int) ($b['family_id'] ?? 0) === (int) $f['id'] ? 'selected' : '' ?>>
                          <?= e($f['family_code'] . ' — ' . $f['head_name']) ?>
                        </option>
                      <?php endforeach; ?>
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label"><?= e(t($lang, 'الوصي', 'Guardian')) ?></label>
                    <select name="guardian_id" class="form-control">
                      <option value="">—</option>
                      <?php foreach ($guardians as $g): ?>
                        <option value="<?= (int) $g['id'] ?>" <?= (int) ($b['guardian_id'] ?? 0) === (int) $g['id'] ? 'selected' : '' ?>>
                          <?= e($g['guardian_code'] . ' — ' . $g['full_name']) ?>
                        </option>
                      <?php endforeach; ?>
                    </select>
                  </div>
                  <div class="form-group full">
                    <label class="form-label"><?= e(t($lang, 'ملاحظات', 'Notes')) ?></label>
                    <input type="text" name="notes" class="form-control" value="<?= e((string) ($b['notes'] ?? '')) ?>" maxlength="1000">
                  </div>
                  <div class="form-group full">
                    <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.88rem;">
                      <input type="checkbox" name="is_orphan" value="1" <?= !empty($b['is_orphan']) ? 'checked' : '' ?>>
                      <span><?= e(t($lang, 'طفل يتيم مستحق لبرامج الكفالة', 'Orphan child eligible for sponsorship')) ?></span>
                    </label>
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

        <tr id="<?= e($docsRowId) ?>" class="hidden">
          <td colspan="7" style="background:#f9fbfd;">
            <div class="card card-body" style="margin:0.25rem 0;">
              <div class="flex-between mb-2">
                <h4 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'وثائق المستفيد الخاصة: ', 'Private Beneficiary Documents: ') . $b['full_name']) ?></h4>
                <button type="button" class="btn btn-outline btn-sm" data-toggle-target="<?= e($docsRowId) ?>"><?= e(t($lang, 'إغلاق', 'Close')) ?></button>
              </div>
              <?php if (empty($benDocs)): ?>
                <p class="text-muted" style="margin:0.25rem 0 0.75rem;"><?= e(t($lang, 'لا توجد وثائق مرفوعة لهذا المستفيد بعد.', 'No documents uploaded for this beneficiary yet.')) ?></p>
              <?php else: ?>
                <ul style="margin:0 0 0.85rem;padding-inline-start:1.15rem;font-size:0.88rem;">
                  <?php foreach ($benDocs as $doc): ?>
                    <li style="margin-bottom:0.4rem;">
                      <strong><?= e($doc['original_filename']) ?></strong>
                      <span class="text-muted tabular-nums">(<?= e($doc['mime_type']) ?> · <?= number_format(((int) $doc['file_size_bytes']) / 1024, 1) ?> KB · <?= e($doc['created_at']) ?>)</span>
                      — <a href="<?= e(route_url('/admin/documents/' . (int) $doc['id'] . '/download')) ?>" class="btn btn-outline btn-sm" style="padding:0.2rem 0.55rem;"><?= e(t($lang, 'تنزيل', 'Download')) ?></a>
                      <a href="<?= e(route_url('/admin/documents/' . (int) $doc['id'] . '/download?inline=1')) ?>" class="btn btn-outline btn-sm" style="padding:0.2rem 0.55rem;"><?= e(t($lang, 'معاينة', 'Preview')) ?></a>
                    </li>
                  <?php endforeach; ?>
                </ul>
              <?php endif; ?>

              <?php if ($canWriteBen): ?>
                <form method="post" action="<?= e(route_url('/admin/documents')) ?>" enctype="multipart/form-data" class="flex-gap">
                  <?= csrf_field() ?>
                  <input type="hidden" name="owner_type" value="beneficiary_doc">
                  <input type="hidden" name="owner_id" value="<?= $bid ?>">
                  <input type="file" name="document_file" class="form-control" accept=".pdf,.jpg,.jpeg,.png" required style="max-width:340px;">
                  <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'رفع وثيقة جديدة (PDF/JPG/PNG)', 'Upload Private Document')) ?></button>
                </form>
              <?php endif; ?>
            </div>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
