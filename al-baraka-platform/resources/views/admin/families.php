<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'سجل الأسر المتعففة وأفرادها', 'Families & Household Members')) ?></h1>
    <p class="section-subtitle"><?= e(t($lang, 'إدارة ملفات الأسر والأوصياء والأفراد والوثائق مع منع التكرار وصون السجلات التاريخية.', 'Manage families, guardians, household members, and private documents while preserving historical records.')) ?></p>
  </div>
  <form method="get" action="<?= e(route_url('/admin/families')) ?>" class="flex-gap">
    <input type="text" name="q" value="<?= e($q) ?>" class="form-control" placeholder="<?= e(t($lang, 'بحث بالرمز أو رب الأسرة...', 'Search code / head...')) ?>" style="max-width:200px;">
    <select name="camp_id" class="form-control" style="max-width:155px;">
      <option value=""><?= e(t($lang, 'كل المخيمات', 'All Camps')) ?></option>
      <?php foreach ($camps as $c): ?>
        <option value="<?= (int) $c['id'] ?>" <?= (int) $campId === (int) $c['id'] ? 'selected' : '' ?>>
          <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
        </option>
      <?php endforeach; ?>
    </select>
    <select name="humanitarian_status" class="form-control" style="max-width:150px;">
      <option value="all" <?= $humanitarianStatus === 'all' ? 'selected' : '' ?>><?= e(t($lang, 'كل الاحتياجات', 'All Needs')) ?></option>
      <option value="critical" <?= $humanitarianStatus === 'critical' ? 'selected' : '' ?>><?= e(status_label('critical', $lang)) ?></option>
      <option value="high_need" <?= $humanitarianStatus === 'high_need' ? 'selected' : '' ?>><?= e(status_label('high_need', $lang)) ?></option>
      <option value="stable" <?= $humanitarianStatus === 'stable' ? 'selected' : '' ?>><?= e(status_label('stable', $lang)) ?></option>
      <option value="supported" <?= $humanitarianStatus === 'supported' ? 'selected' : '' ?>><?= e(status_label('supported', $lang)) ?></option>
    </select>
    <select name="archived" class="form-control" style="max-width:140px;">
      <option value="all" <?= $archived === 'all' ? 'selected' : '' ?>><?= e(t($lang, 'الكل', 'All')) ?></option>
      <option value="0" <?= $archived === '0' ? 'selected' : '' ?>><?= e(t($lang, 'النشطة فقط', 'Active Only')) ?></option>
      <option value="1" <?= $archived === '1' ? 'selected' : '' ?>><?= e(t($lang, 'المؤرشفة فقط', 'Archived Only')) ?></option>
    </select>
    <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تصفية', 'Filter')) ?></button>
    <a href="<?= e(route_url('/admin/families')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'إعادة ضبط', 'Reset')) ?></a>
  </form>
</div>

<?php $canWriteFamilies = \App\Services\PermissionService::can($currentUser, 'families:write'); ?>
<?php if ($canWriteFamilies): ?>
  <div class="card card-body mb-2">
    <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إضافة ملف أسرة جديد', 'Register Family Household')) ?></h3>
    <form method="post" action="<?= e(route_url('/admin/families')) ?>" class="form-grid">
      <?= csrf_field() ?>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'اسم رب الأسرة', 'Family Head Name')) ?></label>
        <input type="text" name="head_name" class="form-control" required>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'الحالة الإنسانية', 'Humanitarian Status')) ?></label>
        <select name="humanitarian_status" class="form-control">
          <option value="critical"><?= e(status_label('critical', $lang)) ?></option>
          <option value="high_need" selected><?= e(status_label('high_need', $lang)) ?></option>
          <option value="stable"><?= e(status_label('stable', $lang)) ?></option>
          <option value="supported"><?= e(status_label('supported', $lang)) ?></option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'عدد الأفراد / الأطفال', 'Family Size / Children')) ?></label>
        <div class="flex-gap">
          <input type="number" name="family_size" class="form-control" value="4" min="1">
          <input type="number" name="children_count" class="form-control" value="2" min="0">
        </div>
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
        <label class="form-label"><?= e(t($lang, 'الوصي المسؤول', 'Guardian')) ?></label>
        <select name="guardian_id" class="form-control">
          <option value="">—</option>
          <?php foreach ($guardians as $g): ?>
            <option value="<?= (int) $g['id'] ?>"><?= e($g['guardian_code'] . ' — ' . $g['full_name']) ?></option>
          <?php endforeach; ?>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'وضع السكن', 'Housing Condition')) ?></label>
        <input type="text" name="housing_condition" class="form-control" maxlength="200">
      </div>
      <div class="form-group">
        <label class="form-label"><?= e(t($lang, 'سجل المساعدات السابقة', 'Assistance History')) ?></label>
        <input type="text" name="assistance_history" class="form-control" maxlength="255">
      </div>
      <div class="form-group full">
        <label class="form-label"><?= e(t($lang, 'ملاحظات الأسرة', 'Family Notes')) ?></label>
        <input type="text" name="notes" class="form-control" maxlength="1000">
      </div>
      <div class="form-group full">
        <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ الأسرة', 'Register Family')) ?></button>
      </div>
    </form>
  </div>
<?php endif; ?>

<?php if (empty($families)): ?>
  <div class="card card-body text-muted"><?= e(t($lang, 'لا توجد أسر مطابقة لمعايير التصفية.', 'No families match your filter criteria.')) ?></div>
<?php endif; ?>

<div class="grid-2">
  <?php foreach ($families as $fam): ?>
    <?php
      $fid = (int) $fam['id'];
      $editFamId = 'edit-family-' . $fid;
      $famDocs = $documentsByFamily[$fid] ?? [];
      $isArchived = !empty($fam['archived']);
    ?>
    <div class="card card-body">
      <div class="flex-between">
        <div>
          <strong class="tabular-nums" style="color:#1a4f7a;"><?= e($fam['family_code']) ?> — <?= e($fam['head_name']) ?></strong>
          <?php if ($isArchived): ?>
            <span class="badge badge-neutral"><?= e(status_label('archived', $lang)) ?></span>
          <?php endif; ?>
        </div>
        <span class="badge <?= e(status_badge_class($fam['humanitarian_status'])) ?>"><?= e(status_label($fam['humanitarian_status'], $lang)) ?></span>
      </div>

      <p class="text-muted" style="font-size:0.86rem;margin:0.45rem 0;">
        <?= e($lang === 'en' ? ($fam['camp_name_en'] ?? $fam['general_location']) : ($fam['camp_name_ar'] ?? $fam['general_location'])) ?>
        · <?= e($fam['general_location']) ?>
        · <?= e(t($lang, 'الأفراد:', 'Size:')) ?> <?= (int) $fam['family_size'] ?>
        · <?= e(t($lang, 'الأطفال:', 'Children:')) ?> <?= (int) $fam['children_count'] ?>
        <?php if (!empty($fam['housing_condition'])): ?>
          · <?= e($fam['housing_condition']) ?>
        <?php endif; ?>
      </p>

      <?php if (!empty($fam['assistance_history']) || !empty($fam['notes'])): ?>
        <div class="text-muted" style="font-size:0.82rem;margin-bottom:0.5rem;">
          <?php if (!empty($fam['assistance_history'])): ?>
            <div><?= e(t($lang, 'سجل المساعدات:', 'Assistance:')) ?> <?= e($fam['assistance_history']) ?></div>
          <?php endif; ?>
          <?php if (!empty($fam['notes'])): ?>
            <div><?= e(t($lang, 'ملاحظات:', 'Notes:')) ?> <?= e($fam['notes']) ?></div>
          <?php endif; ?>
        </div>
      <?php endif; ?>

      <div style="background:#f5f7fa;border:1px solid #dde5ee;border-radius:6px;padding:0.55rem 0.75rem;margin-bottom:0.65rem;font-size:0.84rem;">
        <strong><?= e(t($lang, 'بيانات الوصي المرتبط:', 'Linked Guardian:')) ?></strong>
        <?php if (!empty($fam['guardian_id'])): ?>
          <div class="mt-1">
            <span class="tabular-nums"><strong><?= e(($fam['guardian_code'] ?? '') . ' — ' . ($fam['guardian_name'] ?? '')) ?></strong></span>
            <?php if (!empty($fam['guardian_status'])): ?>
              <span class="badge <?= e(status_badge_class($fam['guardian_status'])) ?>"><?= e(status_label($fam['guardian_status'], $lang)) ?></span>
            <?php endif; ?>
            <br>
            <small class="text-muted tabular-nums">
              <?= e(t($lang, 'الهاتف:', 'Phone:')) ?> <?= e((string) ($fam['guardian_phone'] ?? '—')) ?>
              · <?= e(t($lang, 'الهوية:', 'ID:')) ?> <?= e((string) ($fam['guardian_national_id'] ?? '—')) ?>
            </small>
          </div>
        <?php else: ?>
          <span class="text-muted"><?= e(t($lang, 'لا يوجد وصي معين', 'No guardian assigned')) ?></span>
        <?php endif; ?>
      </div>

      <?php if (!empty($fam['beneficiaries'])): ?>
        <div style="margin-bottom:0.65rem;font-size:0.84rem;">
          <strong><?= e(t($lang, 'الأيتام/المستفيدون المسجلون بالأسرة:', 'Linked Beneficiaries:')) ?></strong>
          <ul style="padding-inline-start:1.15rem;margin:0.3rem 0;">
            <?php foreach ($fam['beneficiaries'] as $fb): ?>
              <li>
                <span class="tabular-nums"><?= e($fb['beneficiary_code']) ?></span> — <?= e($fb['full_name']) ?>
                <span class="badge <?= e(status_badge_class($fb['status'])) ?>"><?= e(status_label($fb['status'], $lang)) ?></span>
              </li>
            <?php endforeach; ?>
          </ul>
        </div>
      <?php endif; ?>

      <div style="margin-bottom:0.65rem;">
        <strong style="font-size:0.85rem;"><?= e(t($lang, 'أفراد الأسرة:', 'Household Members:')) ?> (<?= count($fam['members']) ?>)</strong>
        <?php if (!empty($fam['members'])): ?>
          <ul style="font-size:0.85rem;padding-inline-start:1.15rem;margin:0.4rem 0;">
            <?php foreach ($fam['members'] as $m): ?>
              <?php
                $mid = (int) $m['id'];
                $editMemberId = 'edit-member-' . $mid;
              ?>
              <li style="margin-bottom:0.45rem;">
                <div class="flex-between">
                  <span>
                    <strong><?= e($m['member_name']) ?></strong>
                    (<?= e($m['relationship']) ?><?= $m['age'] !== null ? ', ' . (int) $m['age'] : '' ?>)
                    <?php if (!empty($m['beneficiary_code'])): ?>
                      <span class="badge badge-info tabular-nums"><?= e($m['beneficiary_code']) ?></span>
                    <?php endif; ?>
                    <?php if (!empty($m['health_notes'])): ?>
                      <br><small class="text-muted"><?= e($m['health_notes']) ?></small>
                    <?php endif; ?>
                  </span>
                  <?php if ($canWriteFamilies): ?>
                    <span class="flex-gap">
                      <button type="button" class="btn btn-outline btn-sm" style="padding:0.2rem 0.5rem;" data-toggle-target="<?= e($editMemberId) ?>">
                        <?= e(t($lang, 'تعديل', 'Edit')) ?>
                      </button>
                      <form method="post" action="<?= e(route_url('/admin/families/' . $fid . '/members/' . $mid . '/remove')) ?>">
                        <?= csrf_field() ?>
                        <button type="submit" class="btn btn-outline btn-sm" style="padding:0.2rem 0.5rem;" data-confirm="<?= e(t($lang, 'إزالة ارتباط الفرد من الأسرة؟ لن يتم حذف ملف المستفيد أو الكفالات التاريخية.', 'Unlink member from this family? Historical beneficiary and sponsorship records will remain intact.')) ?>">
                          <?= e(t($lang, 'فصل', 'Unlink')) ?>
                        </button>
                      </form>
                    </span>
                  <?php endif; ?>
                </div>
                <?php if ($canWriteFamilies): ?>
                  <form id="<?= e($editMemberId) ?>" method="post" action="<?= e(route_url('/admin/families/' . $fid . '/members/' . $mid)) ?>" class="hidden flex-gap mt-1" style="background:#f9fbfd;padding:0.45rem;border:1px solid #dde5ee;border-radius:6px;">
                    <?= csrf_field() ?>
                    <input type="text" name="member_name" value="<?= e($m['member_name']) ?>" class="form-control" required style="flex:1;min-width:120px;padding:0.3rem;">
                    <input type="text" name="relationship" value="<?= e($m['relationship']) ?>" class="form-control" required style="max-width:105px;padding:0.3rem;">
                    <input type="number" name="age" value="<?= $m['age'] !== null ? (int) $m['age'] : '' ?>" min="0" max="120" class="form-control" placeholder="<?= e(t($lang, 'العمر', 'Age')) ?>" style="max-width:70px;padding:0.3rem;">
                    <input type="text" name="health_notes" value="<?= e((string) ($m['health_notes'] ?? '')) ?>" class="form-control" placeholder="<?= e(t($lang, 'ملاحظات صحية', 'Health notes')) ?>" style="flex:1;min-width:110px;padding:0.3rem;">
                    <select name="beneficiary_id" class="form-control" style="max-width:170px;padding:0.3rem;">
                      <option value=""><?= e(t($lang, 'بدون ربط مستفيد', 'No beneficiary link')) ?></option>
                      <?php foreach ($beneficiaries as $ben): ?>
                        <option value="<?= (int) $ben['id'] ?>" <?= (int) ($m['beneficiary_id'] ?? 0) === (int) $ben['id'] ? 'selected' : '' ?>>
                          <?= e($ben['beneficiary_code'] . ' — ' . $ben['full_name']) ?>
                        </option>
                      <?php endforeach; ?>
                    </select>
                    <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'حفظ', 'Save')) ?></button>
                  </form>
                <?php endif; ?>
              </li>
            <?php endforeach; ?>
          </ul>
        <?php else: ?>
          <p class="text-muted" style="font-size:0.83rem;margin:0.25rem 0;"><?= e(t($lang, 'لا يوجد أفراد مسجلون بعد.', 'No household members added yet.')) ?></p>
        <?php endif; ?>
      </div>

      <?php if ($canWriteFamilies): ?>
        <form method="post" action="<?= e(route_url('/admin/families/' . $fid . '/members')) ?>" class="flex-gap mt-1" style="margin-bottom:0.75rem;">
          <?= csrf_field() ?>
          <input type="text" name="member_name" class="form-control" placeholder="<?= e(t($lang, 'اسم الفرد', 'Member name')) ?>" required style="flex:1;min-width:120px;padding:0.35rem;">
          <input type="text" name="relationship" class="form-control" placeholder="<?= e(t($lang, 'الصلة', 'Relation')) ?>" required style="max-width:105px;padding:0.35rem;">
          <input type="number" name="age" min="0" max="120" class="form-control" placeholder="<?= e(t($lang, 'العمر', 'Age')) ?>" style="max-width:75px;padding:0.35rem;">
          <input type="text" name="health_notes" class="form-control" placeholder="<?= e(t($lang, 'ملاحظة صحية', 'Health note')) ?>" style="max-width:130px;padding:0.35rem;">
          <select name="beneficiary_id" class="form-control" style="max-width:165px;padding:0.35rem;">
            <option value=""><?= e(t($lang, 'ربط بمستفيد (اختياري)', 'Link beneficiary (opt.)')) ?></option>
            <?php foreach ($beneficiaries as $ben): ?>
              <option value="<?= (int) $ben['id'] ?>"><?= e($ben['beneficiary_code'] . ' — ' . $ben['full_name']) ?></option>
            <?php endforeach; ?>
          </select>
          <button type="submit" class="btn btn-outline btn-sm">+ <?= e(t($lang, 'إضافة فرد', 'Add Member')) ?></button>
        </form>
      <?php endif; ?>

      <div style="border-top:1px solid #dde5ee;padding-top:0.65rem;margin-top:0.5rem;">
        <strong style="font-size:0.85rem;"><?= e(t($lang, 'وثائق الأسرة الخاصة:', 'Private Family Documents:')) ?> (<?= count($famDocs) ?>)</strong>
        <?php if (!empty($famDocs)): ?>
          <ul style="margin:0.35rem 0 0.55rem;padding-inline-start:1.15rem;font-size:0.83rem;">
            <?php foreach ($famDocs as $doc): ?>
              <li style="margin-bottom:0.3rem;">
                <?= e($doc['original_filename']) ?>
                <span class="text-muted tabular-nums">(<?= number_format(((int) $doc['file_size_bytes']) / 1024, 1) ?> KB)</span>
                <a href="<?= e(route_url('/admin/documents/' . (int) $doc['id'] . '/download')) ?>" class="btn btn-outline btn-sm" style="padding:0.15rem 0.45rem;"><?= e(t($lang, 'تنزيل', 'Download')) ?></a>
                <a href="<?= e(route_url('/admin/documents/' . (int) $doc['id'] . '/download?inline=1')) ?>" class="btn btn-outline btn-sm" style="padding:0.15rem 0.45rem;"><?= e(t($lang, 'معاينة', 'Preview')) ?></a>
              </li>
            <?php endforeach; ?>
          </ul>
        <?php endif; ?>
        <?php if ($canWriteFamilies): ?>
          <form method="post" action="<?= e(route_url('/admin/documents')) ?>" enctype="multipart/form-data" class="flex-gap" style="margin-bottom:0.75rem;">
            <?= csrf_field() ?>
            <input type="hidden" name="owner_type" value="family_doc">
            <input type="hidden" name="owner_id" value="<?= $fid ?>">
            <input type="file" name="document_file" class="form-control" accept=".pdf,.jpg,.jpeg,.png" required style="flex:1;padding:0.3rem;">
            <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'رفع وثيقة', 'Upload Doc')) ?></button>
          </form>
        <?php endif; ?>
      </div>

      <?php if ($canWriteFamilies): ?>
        <div class="flex-between" style="border-top:1px solid #dde5ee;padding-top:0.65rem;">
          <button type="button" class="btn btn-primary btn-sm" data-toggle-target="<?= e($editFamId) ?>">
            <?= e(t($lang, 'تعديل بيانات الأسرة', 'Edit Family')) ?>
          </button>
          <?php if (!$isArchived): ?>
            <form method="post" action="<?= e(route_url('/admin/families/' . $fid . '/archive')) ?>">
              <?= csrf_field() ?>
              <button type="submit" class="btn btn-outline btn-sm" data-confirm="<?= e(t($lang, 'تأكيد أرشفة ملف الأسرة؟ تبقى سجلات الأيتام والأفراد والوثائق محفوظة.', 'Archive this family? Linked beneficiaries, members, and documents remain intact.')) ?>">
                <?= e(t($lang, 'أرشفة الأسرة', 'Archive Family')) ?>
              </button>
            </form>
          <?php else: ?>
            <form method="post" action="<?= e(route_url('/admin/families/' . $fid . '/restore')) ?>">
              <?= csrf_field() ?>
              <button type="submit" class="btn btn-outline btn-sm" data-confirm="<?= e(t($lang, 'استعادة ملف الأسرة من الأرشيف؟', 'Restore this family from archive?')) ?>">
                <?= e(t($lang, 'استعادة الأسرة', 'Restore Family')) ?>
              </button>
            </form>
          <?php endif; ?>
        </div>

        <form id="<?= e($editFamId) ?>" method="post" action="<?= e(route_url('/admin/families/' . $fid)) ?>" class="hidden form-grid mt-2" style="background:#f7fafd;padding:0.85rem;border:1px solid #dde5ee;border-radius:6px;">
          <?= csrf_field() ?>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'اسم رب الأسرة', 'Family Head Name')) ?></label>
            <input type="text" name="head_name" class="form-control" value="<?= e($fam['head_name']) ?>" required>
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'الحالة الإنسانية', 'Humanitarian Status')) ?></label>
            <select name="humanitarian_status" class="form-control">
              <option value="critical" <?= $fam['humanitarian_status'] === 'critical' ? 'selected' : '' ?>><?= e(status_label('critical', $lang)) ?></option>
              <option value="high_need" <?= $fam['humanitarian_status'] === 'high_need' ? 'selected' : '' ?>><?= e(status_label('high_need', $lang)) ?></option>
              <option value="stable" <?= $fam['humanitarian_status'] === 'stable' ? 'selected' : '' ?>><?= e(status_label('stable', $lang)) ?></option>
              <option value="supported" <?= $fam['humanitarian_status'] === 'supported' ? 'selected' : '' ?>><?= e(status_label('supported', $lang)) ?></option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'عدد الأفراد / الأطفال', 'Family Size / Children')) ?></label>
            <div class="flex-gap">
              <input type="number" name="family_size" class="form-control" value="<?= (int) $fam['family_size'] ?>" min="1">
              <input type="number" name="children_count" class="form-control" value="<?= (int) $fam['children_count'] ?>" min="0">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'المنطقة', 'Location')) ?></label>
            <input type="text" name="general_location" class="form-control" value="<?= e($fam['general_location']) ?>" required>
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'المخيم', 'Camp')) ?></label>
            <select name="camp_id" class="form-control">
              <?php if ($currentUser['role_slug'] !== 'camp_manager'): ?><option value="">—</option><?php endif; ?>
              <?php foreach ($camps as $c): ?>
                <option value="<?= (int) $c['id'] ?>" <?= (int) ($fam['camp_id'] ?? 0) === (int) $c['id'] ? 'selected' : '' ?>>
                  <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'الوصي المسؤول', 'Guardian')) ?></label>
            <select name="guardian_id" class="form-control">
              <option value="">—</option>
              <?php foreach ($guardians as $g): ?>
                <option value="<?= (int) $g['id'] ?>" <?= (int) ($fam['guardian_id'] ?? 0) === (int) $g['id'] ? 'selected' : '' ?>>
                  <?= e($g['guardian_code'] . ' — ' . $g['full_name']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'وضع السكن', 'Housing Condition')) ?></label>
            <input type="text" name="housing_condition" class="form-control" value="<?= e((string) ($fam['housing_condition'] ?? '')) ?>" maxlength="200">
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'سجل المساعدات السابقة', 'Assistance History')) ?></label>
            <input type="text" name="assistance_history" class="form-control" value="<?= e((string) ($fam['assistance_history'] ?? '')) ?>" maxlength="255">
          </div>
          <div class="form-group full">
            <label class="form-label"><?= e(t($lang, 'ملاحظات', 'Notes')) ?></label>
            <input type="text" name="notes" class="form-control" value="<?= e((string) ($fam['notes'] ?? '')) ?>" maxlength="1000">
          </div>
          <div class="form-group full flex-gap">
            <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'حفظ تعديلات الأسرة', 'Save Family Changes')) ?></button>
            <button type="button" class="btn btn-outline btn-sm" data-toggle-target="<?= e($editFamId) ?>"><?= e(t($lang, 'إلغاء', 'Cancel')) ?></button>
          </div>
        </form>
      <?php endif; ?>
    </div>
  <?php endforeach; ?>
</div>
