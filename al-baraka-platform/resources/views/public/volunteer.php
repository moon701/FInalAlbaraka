<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'بوابة التطوع الميداني', 'Community Volunteering Portal')) ?></h1>
        <p class="section-subtitle"><?= e(t($lang, 'انضم إلى فرق مدينة البركة التطوعية أو استعلم عن حالة طلبك.', 'Apply to join Al-Baraka field teams or track your existing volunteer application.')) ?></p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card card-body">
        <h2 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تقديم طلب تطوع جديد', 'Submit Volunteer Application')) ?></h2>
        <form method="post" action="<?= e(route_url('/volunteer')) ?>">
          <?= csrf_field() ?>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
              <input type="text" name="full_name" class="form-control" required>
            </div>
            <div class="form-group">
              <label class="form-label"><?= e(t($lang, 'رقم الهاتف', 'Phone')) ?></label>
              <input type="text" name="phone" class="form-control" required>
            </div>
            <div class="form-group">
              <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email')) ?></label>
              <input type="email" name="email" class="form-control" required>
            </div>
            <div class="form-group">
              <label class="form-label"><?= e(t($lang, 'العمر (16+)', 'Age (16+)')) ?></label>
              <input type="number" name="age" min="16" max="85" class="form-control" required>
            </div>
            <div class="form-group">
              <label class="form-label"><?= e(t($lang, 'المنطقة', 'Location')) ?></label>
              <input type="text" name="general_location" class="form-control" required>
            </div>
            <div class="form-group">
              <label class="form-label"><?= e(t($lang, 'مجال الاهتمام', 'Area of Interest')) ?></label>
              <input type="text" name="areas_of_interest" class="form-control" required placeholder="<?= e(t($lang, 'التعليم / الإغاثة / الصحة', 'Education / Relief / Medical')) ?>">
            </div>
            <div class="form-group full">
              <label class="form-label"><?= e(t($lang, 'المهارات', 'Skills')) ?></label>
              <input type="text" name="skills" class="form-control" required>
            </div>
            <div class="form-group full">
              <label class="form-label"><?= e(t($lang, 'التفرغ المتاح', 'Availability')) ?></label>
              <input type="text" name="availability" class="form-control" required>
            </div>
            <div class="form-group full">
              <label class="form-label"><?= e(t($lang, 'الخبرة السابقة (اختياري)', 'Previous Experience (Optional)')) ?></label>
              <textarea name="previous_experience" rows="2" class="form-control"></textarea>
            </div>
            <div class="form-group full">
              <button type="submit" class="btn btn-primary" style="width:100%;"><?= e(t($lang, 'إرسال طلب التطوع', 'Submit Application')) ?></button>
            </div>
          </div>
        </form>
      </div>

      <div>
        <div class="card card-body mb-2">
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'الاستعلام عن حالة طلب التطوع', 'Track Application Status')) ?></h3>
          <form method="get" action="<?= e(route_url('/volunteer')) ?>" class="flex-gap">
            <input type="text" name="lookup" class="form-control" value="<?= e($lookupQuery) ?>" placeholder="VOL-2026-001 or email" style="flex:1;">
            <button type="submit" class="btn btn-outline"><?= e(t($lang, 'بحث', 'Search')) ?></button>
          </form>
          <?php if ($lookupQuery !== ''): ?>
            <div class="mt-2">
              <?php if (empty($lookupResults)): ?>
                <p class="text-muted"><?= e(t($lang, 'لم يُعثر على طلب مطابق.', 'No matching application found.')) ?></p>
              <?php else: ?>
                <?php foreach ($lookupResults as $res): ?>
                  <div style="border-top:1px solid #dde5ee;padding-top:0.5rem;margin-top:0.5rem;">
                    <strong><?= e($res['application_code']) ?></strong> — <?= e($res['full_name']) ?>
                    <span class="badge <?= e(status_badge_class($res['status'])) ?>"><?= e(status_label($res['status'], $lang)) ?></span>
                  </div>
                <?php endforeach; ?>
              <?php endif; ?>
            </div>
          <?php endif; ?>
        </div>

        <div class="card card-body">
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'الأنشطة والفرص التطوعية القادمة', 'Upcoming Field Activities')) ?></h3>
          <?php foreach ($activities as $act): ?>
            <div style="border-bottom:1px solid #dde5ee;padding-bottom:0.65rem;margin-bottom:0.65rem;">
              <strong><?= e($lang === 'en' ? $act['title_en'] : $act['title_ar']) ?></strong>
              <div class="text-muted" style="font-size:0.85rem;">
                <?= e($act['scheduled_date']) ?> · <?= e($lang === 'en' ? $act['location_en'] : $act['location_ar']) ?> · <span class="badge <?= e(status_badge_class($act['status'])) ?>"><?= e(status_label($act['status'], $lang)) ?></span>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    </div>
  </div>
</section>
