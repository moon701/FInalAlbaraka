<section class="hero-section">
  <div class="container hero-grid">
    <div>
      <span class="hero-kicker"><?= e(t($lang, 'الشفافية المؤسسية والرعاية الكريمة', 'Dignified Care & Financial Transparency')) ?></span>
      <h1 class="hero-title">
        <?= e(t($lang, 'مدينة البركة لرعاية الأيتام — شريان حياة وأمل متجدد', 'Al-Baraka Orphan Care City — A Sanctuary of Hope & Protection')) ?>
      </h1>
      <p class="hero-lead">
        <?= e(t($lang, 'منصة إنسانية متكاملة تربط برامج رعاية الأيتام والأسر المحتاجة بالمبادرات المجتمعية، مع توثيق مالي دقيق وتحقق ذكي من إيصالات التبرعات.', 'A unified humanitarian platform connecting orphan care programs and vulnerable families with community initiatives, complete with verified bank transfer auditing.')) ?>
      </p>
      <div class="flex-gap">
        <a href="<?= e(route_url('/donate')) ?>" class="btn btn-accent"><?= e(t($lang, 'ساهم بتبرع الآن', 'Donate Now')) ?></a>
        <a href="<?= e(route_url('/sponsorship')) ?>" class="btn btn-outline" style="background:#fff;"><?= e(t($lang, 'اكفل يتيمًا', 'Sponsor an Orphan')) ?></a>
      </div>
    </div>
    <div class="hero-media">
      <img src="<?= e(asset_url('assets/images/hero_albaraka_care_1795710651769.jpg')) ?>" alt="<?= e(t($lang, 'مدينة البركة لرعاية الأيتام', 'Al-Baraka Orphan Care City')) ?>">
    </div>
  </div>
</section>

<div class="container stats-band">
  <div class="grid-4">
    <div class="stat-card">
      <div class="stat-value tabular-nums"><?= (int) ($stats['beneficiaries'] ?? 0) ?></div>
      <div class="stat-label"><?= e(t($lang, 'مستفيد وطفل مكفول', 'Registered Beneficiaries')) ?></div>
    </div>
    <div class="stat-card">
      <div class="stat-value tabular-nums"><?= (int) ($stats['families'] ?? 0) ?></div>
      <div class="stat-label"><?= e(t($lang, 'أسرة متعففة مسجلة', 'Supported Families')) ?></div>
    </div>
    <div class="stat-card">
      <div class="stat-value tabular-nums"><?= (int) ($stats['initiatives_active'] ?? 0) ?></div>
      <div class="stat-label"><?= e(t($lang, 'مبادرة إنسانية نشطة', 'Active Initiatives')) ?></div>
    </div>
    <div class="stat-card">
      <div class="stat-value tabular-nums"><?= (int) ($stats['camps_active'] ?? 0) ?></div>
      <div class="stat-label"><?= e(t($lang, 'مراكز ومخيمات رعاية', 'Active Care Camps')) ?></div>
    </div>
  </div>
</div>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 class="section-title"><?= e(t($lang, 'أبرز المبادرات الإنسانية', 'Featured Humanitarian Initiatives')) ?></h2>
        <p class="section-subtitle"><?= e(t($lang, 'برامج موثقة بميزانيات واضحة ونسب إنجاز محدثة.', 'Transparent campaigns with tracked funding goals and field outcomes.')) ?></p>
      </div>
      <a href="<?= e(route_url('/initiatives')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'عرض جميع المبادرات', 'View All Initiatives')) ?></a>
    </div>

    <div class="grid-3">
      <?php foreach (array_slice($initiatives, 0, 3) as $item): ?>
        <?php
          $pct = $item['target_amount'] > 0 ? min(100, (int) round(($item['collected_amount'] / $item['target_amount']) * 100)) : 0;
        ?>
        <article class="card">
          <img src="<?= e(asset_url((string) ($item['cover_image'] ?: 'assets/images/hero_albaraka_care_1795710651769.jpg'))) ?>" alt="<?= e($lang === 'en' ? $item['title_en'] : $item['title_ar']) ?>" style="height:190px;width:100%;object-fit:cover;">
          <div class="card-body">
            <span class="badge badge-info"><?= e($lang === 'en' ? $item['category_name_en'] : $item['category_name_ar']) ?></span>
            <h3 style="margin:0.55rem 0 0.45rem;font-size:1.08rem;color:#1a4f7a;"><?= e($lang === 'en' ? $item['title_en'] : $item['title_ar']) ?></h3>
            <p class="text-muted" style="font-size:0.88rem;margin:0 0 0.75rem;"><?= e(mb_substr($lang === 'en' ? $item['description_en'] : $item['description_ar'], 0, 125)) ?>...</p>
            <div class="progress-track"><div class="progress-fill" style="width:<?= $pct ?>%;"></div></div>
            <div class="flex-between" style="font-size:0.83rem;">
              <strong class="tabular-nums"><?= e(money_fmt($item['collected_amount'])) ?> / <?= e(money_fmt($item['target_amount'])) ?></strong>
              <span class="tabular-nums"><?= $pct ?>%</span>
            </div>
            <a href="<?= e(route_url('/donate?initiative=' . (int) $item['id'])) ?>" class="btn btn-primary btn-sm mt-2" style="width:100%;"><?= e(t($lang, 'تبرع للمبادرة', 'Donate to Initiative')) ?></a>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section section-soft">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 class="section-title"><?= e(t($lang, 'حالات متاحة لكفالة الأيتام', 'Available Orphan Sponsorship Cases')) ?></h2>
        <p class="section-subtitle"><?= e(t($lang, 'بيانات مشفرة تحفظ كرامة وخصوصية الأطفال مع متابعة شهرية منتظمة.', 'Privacy-preserving anonymized profiles safeguarding every child’s dignity.')) ?></p>
      </div>
      <a href="<?= e(route_url('/sponsorship')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'تصفح جميع الحالات', 'Browse All Cases')) ?></a>
    </div>

    <div class="grid-3">
      <?php foreach ($sponsorships as $sp): ?>
        <div class="card card-body">
          <div class="flex-between">
            <strong class="tabular-nums" style="color:#1a4f7a;"><?= e($sp['case_code']) ?></strong>
            <span class="badge badge-success"><?= e(money_fmt($sp['monthly_amount'], $sp['currency'])) ?> / <?= e(t($lang, 'شهر', 'mo')) ?></span>
          </div>
          <p class="text-muted" style="font-size:0.86rem;margin:0.65rem 0;">
            <?= e(t($lang, 'العمر:', 'Age:')) ?> <?= e($sp['age_range']) ?> · <?= e($lang === 'en' ? $sp['educational_level_en'] : $sp['educational_level_ar']) ?> · <?= e($lang === 'en' ? $sp['general_location_en'] : $sp['general_location_ar']) ?>
          </p>
          <p style="font-size:0.9rem;margin:0 0 1rem;"><?= e($lang === 'en' ? $sp['public_summary_en'] : $sp['public_summary_ar']) ?></p>
          <a href="<?= e(route_url('/donate?sponsorship=' . (int) $sp['id'])) ?>" class="btn btn-accent btn-sm" style="width:100%;"><?= e(t($lang, 'ابدأ الكفالة الآن', 'Start Sponsorship')) ?></a>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h2 class="section-title"><?= e(t($lang, 'أحدث أخبار مدينة البركة', 'Latest Field Reports & News')) ?></h2>
      </div>
      <a href="<?= e(route_url('/news')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'كل الأخبار', 'All News')) ?></a>
    </div>
    <div class="grid-3">
      <?php foreach ($news as $n): ?>
        <article class="card card-body">
          <span class="badge badge-neutral"><?= e($lang === 'en' ? $n['category_en'] : $n['category_ar']) ?></span>
          <h3 style="margin:0.55rem 0;font-size:1.05rem;color:#1a4f7a;"><?= e($lang === 'en' ? $n['title_en'] : $n['title_ar']) ?></h3>
          <p class="text-muted" style="font-size:0.88rem;margin:0;"><?= e($lang === 'en' ? $n['excerpt_en'] : $n['excerpt_ar']) ?></p>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>
