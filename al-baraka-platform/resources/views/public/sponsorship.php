<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'برنامج كفالة الأيتام', 'Orphan Sponsorship Program')) ?></h1>
        <p class="section-subtitle"><?= e(t($lang, 'تُعرض الحالات بترميز يحفظ الخصوصية الكاملة للطفل والأسرة.', 'Cases are anonymized publicly to protect every child’s privacy and dignity.')) ?></p>
      </div>
    </div>

    <div class="grid-3">
      <?php foreach ($cases as $sp): ?>
        <div class="card card-body">
          <div class="flex-between">
            <strong class="tabular-nums" style="color:#1a4f7a;"><?= e($sp['case_code']) ?></strong>
            <span class="badge <?= e(status_badge_class($sp['status'])) ?>"><?= e(status_label($sp['status'], $lang)) ?></span>
          </div>
          <p class="mt-1 mb-2" style="font-weight:700;color:#e07b39;" class="tabular-nums">
            <?= e(money_fmt($sp['monthly_amount'], $sp['currency'])) ?> / <?= e(t($lang, 'شهريًا', 'monthly')) ?>
          </p>
          <p class="text-muted" style="font-size:0.86rem;margin:0 0 0.6rem;">
            <?= e(t($lang, 'العمر:', 'Age:')) ?> <?= e($sp['age_range']) ?> · <?= e($sp['gender'] === 'female' ? t($lang, 'أنثى', 'Female') : t($lang, 'ذكر', 'Male')) ?> · <?= e($lang === 'en' ? $sp['educational_level_en'] : $sp['educational_level_ar']) ?>
          </p>
          <p style="font-size:0.9rem;"><?= e($lang === 'en' ? $sp['public_summary_en'] : $sp['public_summary_ar']) ?></p>
          <?php if ($sp['status'] === 'available'): ?>
            <a href="<?= e(route_url('/donate?sponsorship=' . (int) $sp['id'])) ?>" class="btn btn-primary btn-sm mt-2" style="width:100%;"><?= e(t($lang, 'اكفل هذه الحالة', 'Sponsor This Case')) ?></a>
          <?php else: ?>
            <span class="btn btn-outline btn-sm mt-2" style="width:100%;opacity:0.7;cursor:default;"><?= e(status_label($sp['status'], $lang)) ?></span>
          <?php endif; ?>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>
