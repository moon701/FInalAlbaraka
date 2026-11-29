<?php
$u = $currentUser;
$role = (string) ($u['role_slug'] ?? 'donor');
?>
<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'بوابة العضو الشخصية', 'Personal Member Portal')) ?></h1>
        <p class="section-subtitle"><?= e($u['full_name']) ?> — <span class="badge badge-info"><?= e(role_label($role, $lang)) ?></span></p>
      </div>
      <form method="post" action="<?= e(route_url('/logout')) ?>">
        <?= csrf_field() ?>
        <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تسجيل الخروج', 'Sign Out')) ?></button>
      </form>
    </div>

    <?php if ($role === 'guardian'): ?>
      <div class="grid-2 mb-2">
        <div class="card card-body">
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'بيانات الأسرة والأبناء المصرح بها', 'Authorized Family & Children')) ?></h3>
          <?php if (empty($guardianData['families'])): ?>
            <p class="text-muted"><?= e(t($lang, 'لا توجد بيانات أسرة مرتبطة بحسابك حاليًا.', 'No family linked to this guardian account yet.')) ?></p>
          <?php else: ?>
            <?php foreach ($guardianData['families'] as $fam): ?>
              <p><strong><?= e($fam['family_code']) ?> — <?= e($fam['head_name']) ?></strong><br>
              <span class="badge <?= e(status_badge_class($fam['humanitarian_status'])) ?>"><?= e(status_label($fam['humanitarian_status'], $lang)) ?></span>
              · <?= e($fam['general_location']) ?></p>
            <?php endforeach; ?>
          <?php endif; ?>
          <?php if (!empty($guardianData['children'])): ?>
            <h4 class="mt-2"><?= e(t($lang, 'الأطفال المسجلون', 'Registered Children')) ?></h4>
            <ul>
              <?php foreach ($guardianData['children'] as $child): ?>
                <li><?= e($child['full_name']) ?> (<?= e($child['beneficiary_code']) ?>) — <?= e($child['educational_level']) ?> — <span class="badge <?= e(status_badge_class($child['status'])) ?>"><?= e(status_label($child['status'], $lang)) ?></span></li>
              <?php endforeach; ?>
            </ul>
          <?php endif; ?>
        </div>

        <div class="card card-body">
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تقديم طلب دعم أو تحديث بيانات', 'Submit Support / Update Request')) ?></h3>
          <?php if (($guardianData['profile']['status'] ?? '') === 'archived'): ?>
            <div style="padding:0.75rem 0.9rem;border-radius:8px;border:1px solid #f0c36d;background:#fff8e6;color:#7a5600;font-size:0.9rem;">
              <?= e(t($lang, 'ملف الوصي الخاص بك مؤرشف حاليًا؛ يمكنك الاطلاع على بيانات الأسرة والأبناء وطلباتك السابقة، ولا يمكن إرسال طلبات دعم جديدة حتى تتم استعادة الملف من قبل الإدارة.', 'Your guardian profile is currently archived. You may view your historical family, children, and past requests, but new support requests cannot be submitted until your profile is restored.')) ?>
            </div>
          <?php else: ?>
            <form method="post" action="<?= e(route_url('/portal/guardian-requests')) ?>">
              <?= csrf_field() ?>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'نوع الطلب', 'Request Type')) ?></label>
                <select name="request_type" class="form-control">
                  <option value="assistance"><?= e(t($lang, 'مساعدة عينية / مالية', 'Assistance')) ?></option>
                  <option value="school_support"><?= e(t($lang, 'دعم دراسي', 'School Support')) ?></option>
                  <option value="medical_support"><?= e(t($lang, 'دعم صحي', 'Medical Support')) ?></option>
                  <option value="profile_update"><?= e(t($lang, 'تحديث بيانات', 'Profile Update')) ?></option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'عنوان الطلب', 'Subject')) ?></label>
                <input type="text" name="subject" class="form-control" required>
              </div>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'التفاصيل', 'Details')) ?></label>
                <textarea name="details" rows="3" class="form-control" required></textarea>
              </div>
              <button type="submit" class="btn btn-primary"><?= e(t($lang, 'إرسال الطلب', 'Submit Request')) ?></button>
            </form>
          <?php endif; ?>
          <?php if (!empty($guardianData['requests'])): ?>
            <h4 class="mt-3"><?= e(t($lang, 'طلباتك السابقة', 'Previous Requests')) ?></h4>
            <?php foreach ($guardianData['requests'] as $req): ?>
              <div style="border-top:1px solid #dde5ee;padding-top:0.5rem;margin-top:0.5rem;font-size:0.88rem;">
                <strong><?= e($req['subject']) ?></strong> — <span class="badge <?= e(status_badge_class($req['status'])) ?>"><?= e(status_label($req['status'], $lang)) ?></span>
                <?php if (!empty($req['staff_notes'])): ?><div class="text-muted"><?= e($req['staff_notes']) ?></div><?php endif; ?>
              </div>
            <?php endforeach; ?>
          <?php endif; ?>
        </div>
      </div>
    <?php endif; ?>

    <?php if (in_array($role, ['donor', 'sponsor'], true)): ?>
      <div class="card card-body mb-2">
        <div class="flex-between mb-2">
          <h3 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'تبرعاتي وإيصالات الدفع', 'My Donations & Payment Receipts')) ?></h3>
          <a href="<?= e(route_url('/donate')) ?>" class="btn btn-accent btn-sm"><?= e(t($lang, 'تبرع جديد', 'New Donation')) ?></a>
        </div>
        <?php if (empty($donations)): ?>
          <p class="text-muted"><?= e(t($lang, 'لم تقدم تبرعات مسجلة بهذا الحساب بعد.', 'No donations recorded under this account yet.')) ?></p>
        <?php else: ?>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th><?= e(t($lang, 'المرجع', 'Reference')) ?></th>
                  <th><?= e(t($lang, 'المبادرة', 'Initiative')) ?></th>
                  <th><?= e(t($lang, 'المبلغ', 'Amount')) ?></th>
                  <th><?= e(t($lang, 'حالة التحقق', 'Verification')) ?></th>
                  <th><?= e(t($lang, 'الإيصال', 'Receipt')) ?></th>
                </tr>
              </thead>
              <tbody>
                <?php foreach ($donations as $d): ?>
                  <tr>
                    <td class="tabular-nums"><strong><?= e($d['reference_number']) ?></strong></td>
                    <td><?= e($lang === 'en' ? $d['initiative_title_en'] : $d['initiative_title_ar']) ?></td>
                    <td class="tabular-nums"><?= e(money_fmt($d['amount'], $d['currency'])) ?></td>
                    <td><span class="badge <?= e(status_badge_class($d['verification_status'])) ?>"><?= e(status_label($d['verification_status'], $lang)) ?></span></td>
                    <td>
                      <?php if (!empty($d['document_id'])): ?>
                        <a class="btn btn-outline btn-sm" href="<?= e(route_url('/receipts/' . (int) $d['document_id'])) ?>"><?= e(t($lang, 'تنزيل الإيصال', 'Download')) ?></a>
                      <?php endif; ?>
                    </td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          </div>
        <?php endif; ?>
      </div>
    <?php endif; ?>

    <?php if ($role === 'sponsor'): ?>
      <div class="card card-body mb-2">
        <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'كفالاتي الشهرية', 'My Orphan Sponsorships')) ?></h3>
        <?php if (empty($sponsorships)): ?>
          <p class="text-muted"><?= e(t($lang, 'لا توجد حالات كفالة مرتبطة بحسابك حاليًا.', 'No active sponsorships linked to your account yet.')) ?></p>
        <?php else: ?>
          <?php foreach ($sponsorships as $sp): ?>
            <div style="border-bottom:1px solid #dde5ee;padding-bottom:0.75rem;margin-bottom:0.75rem;">
              <strong><?= e($sp['case_code']) ?></strong> — <?= e(money_fmt($sp['monthly_amount'], $sp['currency'])) ?>/mo
              <span class="badge <?= e(status_badge_class($sp['status'])) ?>"><?= e(status_label($sp['status'], $lang)) ?></span>
              <p class="text-muted" style="margin:0.3rem 0;"><?= e($lang === 'en' ? $sp['public_summary_en'] : $sp['public_summary_ar']) ?></p>
            </div>
          <?php endforeach; ?>
        <?php endif; ?>
      </div>
    <?php endif; ?>

    <?php if ($role === 'volunteer'): ?>
      <div class="card card-body mb-2">
        <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'طلبات التطوع والمهام الميدانية', 'My Volunteer Applications & Tasks')) ?></h3>
        <?php foreach ($volunteerApps as $va): ?>
          <p><strong><?= e($va['application_code']) ?></strong> — <?= e($va['areas_of_interest']) ?> — <span class="badge <?= e(status_badge_class($va['status'])) ?>"><?= e(status_label($va['status'], $lang)) ?></span></p>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>

    <div class="card card-body mb-2">
      <div class="flex-between mb-2">
        <div class="flex-gap">
          <h3 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'إشعاراتي والتنبيهات', 'My Notifications')) ?></h3>
          <?php if (($unreadCount ?? 0) > 0): ?>
            <span class="badge badge-warning"><?= (int) $unreadCount ?> <?= e(t($lang, 'غير مقروء', 'Unread')) ?></span>
          <?php endif; ?>
        </div>
        <?php if (($unreadCount ?? 0) > 0): ?>
          <form method="post" action="<?= e(route_url('/notifications/read-all')) ?>">
            <?= csrf_field() ?>
            <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تحديد الكل كمقروء', 'Mark all read')) ?></button>
          </form>
        <?php endif; ?>
      </div>
      <?php if (empty($notifications)): ?>
        <p class="text-muted" style="margin:0;"><?= e(t($lang, 'لا توجد إشعارات مسجلة لحسابك حاليًا.', 'No notifications recorded for your account yet.')) ?></p>
      <?php else: ?>
        <div style="display:flex;flex-direction:column;gap:0.65rem;">
          <?php foreach ($notifications as $n): ?>
            <div style="padding:0.75rem 0.9rem;border-radius:8px;border:1px solid #dde5ee;background:<?= empty($n['is_read']) ? '#eaf2f8' : '#f9fbfd' ?>;">
              <div class="flex-between" style="gap:0.75rem;align-items:flex-start;">
                <div>
                  <strong><?= e($lang === 'en' ? $n['title_en'] : $n['title_ar']) ?></strong>
                  <span class="badge <?= empty($n['is_read']) ? 'badge-info' : 'badge-neutral' ?>" style="margin-inline-start:0.4rem;">
                    <?= e(empty($n['is_read']) ? t($lang, 'جديد', 'Unread') : t($lang, 'مقروء', 'Read')) ?>
                  </span>
                </div>
                <?php if (empty($n['is_read'])): ?>
                  <form method="post" action="<?= e(route_url('/notifications/' . (int) $n['id'] . '/read')) ?>" style="flex-shrink:0;">
                    <?= csrf_field() ?>
                    <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تحديد كمقروء', 'Mark as read')) ?></button>
                  </form>
                <?php endif; ?>
              </div>
              <p class="text-muted" style="margin:0.35rem 0 0.25rem;font-size:0.9rem;"><?= e($lang === 'en' ? $n['body_en'] : $n['body_ar']) ?></p>
              <?php if (!empty($n['created_at'])): ?>
                <div class="text-muted" style="font-size:0.78rem;"><?= e((string) $n['created_at']) ?></div>
              <?php endif; ?>
            </div>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>

    <div class="grid-2">
      <div class="card card-body">
        <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تحديث الملف الشخصي', 'Profile Settings')) ?></h3>
        <form method="post" action="<?= e(route_url('/portal/profile')) ?>" class="form-grid">
          <?= csrf_field() ?>
          <input type="hidden" name="profile_action" value="profile">
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
            <input type="text" name="full_name" class="form-control" required value="<?= e($u['full_name']) ?>">
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'الهاتف', 'Phone')) ?></label>
            <input type="text" name="phone" class="form-control" value="<?= e($u['phone'] ?? '') ?>">
          </div>
          <div class="form-group full">
            <label class="form-label"><?= e(t($lang, 'اللغة المفضلة', 'Preferred Language')) ?></label>
            <select name="preferred_lang" class="form-control">
              <option value="ar" <?= ($u['preferred_lang'] ?? 'ar') === 'ar' ? 'selected' : '' ?>>العربية</option>
              <option value="en" <?= ($u['preferred_lang'] ?? 'ar') === 'en' ? 'selected' : '' ?>>English</option>
            </select>
          </div>
          <div class="form-group full">
            <button type="submit" class="btn btn-primary"><?= e(t($lang, 'حفظ التعديلات', 'Save Changes')) ?></button>
          </div>
        </form>
      </div>

      <div class="card card-body">
        <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تغيير كلمة المرور', 'Change Password')) ?></h3>
        <p class="text-muted" style="font-size:0.86rem;margin-top:0;">
          <?= e(t($lang, 'يتطلب تغيير كلمة المرور إدخال كلمتك الحالية للتحقق، وسيتم تحديث جلستك تلقائيًا بعد الحفظ.', 'Changing your password requires your current password and automatically refreshes your active session security token.')) ?>
        </p>
        <form method="post" action="<?= e(route_url('/portal/profile')) ?>">
          <?= csrf_field() ?>
          <input type="hidden" name="profile_action" value="password">
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'كلمة المرور الحالية', 'Current Password')) ?></label>
            <input type="password" name="current_password" class="form-control" required autocomplete="current-password">
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'كلمة المرور الجديدة (8 أحرف فأكثر)', 'New Password (min 8 characters)')) ?></label>
            <input type="password" name="new_password" class="form-control" required minlength="8" autocomplete="new-password">
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'تأكيد كلمة المرور الجديدة', 'Confirm New Password')) ?></label>
            <input type="password" name="confirm_password" class="form-control" required minlength="8" autocomplete="new-password">
          </div>
          <button type="submit" class="btn btn-accent"><?= e(t($lang, 'تحديث كلمة المرور', 'Update Password')) ?></button>
        </form>
      </div>
    </div>
  </div>
</section>
