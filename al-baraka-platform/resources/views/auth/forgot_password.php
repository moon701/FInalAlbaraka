<section class="section">
  <div class="container" style="max-width:620px;">
    <div class="card card-body">
      <h2 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'استعادة كلمة المرور', 'Reset Password')) ?></h2>
      <?php if (!empty($demoResetToken)): ?>
        <div class="alert alert-info">
          <strong><?= e(t($lang, 'رمز الاستعادة في الوضع التجريبي (Demo Mode):', 'Demo Mode Reset Token:')) ?></strong><br>
          <code style="word-break:break-all;"><?= e($demoResetToken) ?></code>
        </div>
      <?php endif; ?>
      <form method="post" action="<?= e(route_url('/forgot-password')) ?>" class="mb-2">
        <?= csrf_field() ?>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, '1. طلب رمز إعادة التعيين عبر البريد الإلكتروني', '1. Request Reset Token via Email')) ?></label>
          <div class="flex-gap">
            <input type="email" name="email" class="form-control" required placeholder="user@example.org" style="flex:1;">
            <button type="submit" class="btn btn-outline"><?= e(t($lang, 'توليد الرمز', 'Issue Token')) ?></button>
          </div>
        </div>
      </form>
      <hr style="border:none;border-top:1px solid #dde5ee;margin-block:1.25rem;">
      <form method="post" action="<?= e(route_url('/reset-password')) ?>">
        <?= csrf_field() ?>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, '2. رمز إعادة التعيين', '2. Reset Token')) ?></label>
          <input type="text" name="token" class="form-control" required value="<?= e($demoResetToken ?? '') ?>">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'كلمة المرور الجديدة (8 أحرف فأكثر)', 'New Password (min 8 chars)')) ?></label>
          <input type="password" name="new_password" class="form-control" required minlength="8">
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><?= e(t($lang, 'تحديث كلمة المرور', 'Update Password')) ?></button>
      </form>
    </div>
  </div>
</section>
