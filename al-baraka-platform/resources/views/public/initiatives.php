<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'المبادرات الإنسانية', 'Humanitarian Initiatives')) ?></h1>
        <p class="section-subtitle"><?= e(t($lang, 'تصفح المبادرات المصنفة وساهم مباشرة في تحقيق أهدافها.', 'Filter active campaigns by sector and contribute directly with verified bank transfers.')) ?></p>
      </div>
    </div>

    <form method="get" action="<?= e(route_url('/initiatives')) ?>" class="card card-body mb-2 flex-gap">
      <select name="category" class="form-control" style="max-width:240px;">
        <option value="all"><?= e(t($lang, 'جميع التصنيفات', 'All Categories')) ?></option>
        <?php foreach ($categories as $c): ?>
          <option value="<?= e($c['slug']) ?>" <?= $cat === $c['slug'] ? 'selected' : '' ?>>
            <?= e($lang === 'en' ? $c['name_en'] : $c['name_ar']) ?>
          </option>
        <?php endforeach; ?>
      </select>
      <select name="status" class="form-control" style="max-width:200px;">
        <option value="all"><?= e(t($lang, 'كل الحالات', 'All Statuses')) ?></option>
        <option value="active" <?= $status === 'active' ? 'selected' : '' ?>><?= e(status_label('active', $lang)) ?></option>
        <option value="completed" <?= $status === 'completed' ? 'selected' : '' ?>><?= e(status_label('completed', $lang)) ?></option>
      </select>
      <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'تصفية', 'Filter')) ?></button>
    </form>

    <div class="grid-3">
      <?php foreach ($initiatives as $item): ?>
        <?php $pct = $item['target_amount'] > 0 ? min(100, (int) round(($item['collected_amount'] / $item['target_amount']) * 100)) : 0; ?>
        <article class="card">
          <img src="<?= e(asset_url((string) ($item['cover_image'] ?: 'assets/images/hero_albaraka_care_1795710651769.jpg'))) ?>" alt="<?= e($lang === 'en' ? $item['title_en'] : $item['title_ar']) ?>" style="height:190px;width:100%;object-fit:cover;">
          <div class="card-body">
            <div class="flex-between">
              <span class="badge badge-info"><?= e($lang === 'en' ? $item['category_name_en'] : $item['category_name_ar']) ?></span>
              <span class="badge <?= e(status_badge_class($item['status'])) ?>"><?= e(status_label($item['status'], $lang)) ?></span>
            </div>
            <h3 style="margin:0.55rem 0;color:#1a4f7a;font-size:1.08rem;"><?= e($lang === 'en' ? $item['title_en'] : $item['title_ar']) ?></h3>
            <p class="text-muted" style="font-size:0.88rem;"><?= e($lang === 'en' ? $item['description_en'] : $item['description_ar']) ?></p>
            <div class="progress-track"><div class="progress-fill" style="width:<?= $pct ?>%;"></div></div>
            <div class="flex-between" style="font-size:0.83rem;">
              <strong class="tabular-nums"><?= e(money_fmt($item['collected_amount'])) ?> / <?= e(money_fmt($item['target_amount'])) ?></strong>
              <span><?= $pct ?>%</span>
            </div>
            <a href="<?= e(route_url('/donate?initiative=' . (int) $item['id'])) ?>" class="btn btn-accent btn-sm mt-2" style="width:100%;"><?= e(t($lang, 'ساهم في المبادرة', 'Support Initiative')) ?></a>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </div>
</section>
