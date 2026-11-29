<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'أخبار وتقارير مدينة البركة', 'News & Field Announcements')) ?></h1>
      </div>
    </div>
    <div class="grid-3">
      <?php foreach ($articles as $a): ?>
        <article class="card">
          <img src="<?= e(asset_url((string) ($a['cover_image'] ?: 'assets/images/hero_albaraka_care_1795710651769.jpg'))) ?>" alt="<?= e($lang === 'en' ? $a['title_en'] : $a['title_ar']) ?>" style="height:185px;width:100%;object-fit:cover;">
          <div class="card-body">
            <span class="badge badge-info"><?= e($lang === 'en' ? $a['category_en'] : $a['category_ar']) ?></span>
            <h3 style="margin:0.55rem 0;color:#1a4f7a;"><?= e($lang === 'en' ? $a['title_en'] : $a['title_ar']) ?></h3>
            <p class="text-muted" style="font-size:0.88rem;"><?= e($lang === 'en' ? $a['content_en'] : $a['content_ar']) ?></p>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>
