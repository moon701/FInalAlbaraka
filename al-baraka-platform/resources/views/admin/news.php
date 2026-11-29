<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'إدارة الأخبار والبيانات الإعلامية', 'News & Announcements Management')) ?></h1>
  </div>
</div>

<div class="card card-body mb-2">
  <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'نشر خبر جديد', 'Publish News Article')) ?></h3>
  <form method="post" action="<?= e(route_url('/admin/news')) ?>" class="form-grid">
    <?= csrf_field() ?>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'التصنيف (AR)', 'Category (AR)')) ?></label>
      <input type="text" name="category_ar" class="form-control" value="أخبار المؤسسة" required>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'التصنيف (EN)', 'Category (EN)')) ?></label>
      <input type="text" name="category_en" class="form-control" value="Organization News" required>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'العنوان (AR)', 'Title (AR)')) ?></label>
      <input type="text" name="title_ar" class="form-control" required>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'العنوان (EN)', 'Title (EN)')) ?></label>
      <input type="text" name="title_en" class="form-control" required>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'المحتوى (AR)', 'Content (AR)')) ?></label>
      <textarea name="content_ar" rows="3" class="form-control" required></textarea>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'المحتوى (EN)', 'Content (EN)')) ?></label>
      <textarea name="content_en" rows="3" class="form-control" required></textarea>
    </div>
    <div class="form-group full">
      <button type="submit" class="btn btn-primary"><?= e(t($lang, 'نشر الخبر', 'Publish')) ?></button>
    </div>
  </form>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'العنوان', 'Title')) ?></th>
        <th><?= e(t($lang, 'التصنيف', 'Category')) ?></th>
        <th><?= e(t($lang, 'الحالة', 'Status')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($articles as $a): ?>
        <tr>
          <td><strong><?= e($lang === 'en' ? $a['title_en'] : $a['title_ar']) ?></strong></td>
          <td><?= e($lang === 'en' ? $a['category_en'] : $a['category_ar']) ?></td>
          <td><span class="badge <?= e(status_badge_class($a['status'])) ?>"><?= e(status_label($a['status'], $lang)) ?></span></td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
