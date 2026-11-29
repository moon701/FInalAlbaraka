<section class="section">
  <div class="container" style="max-width:560px;">
    <div class="card card-body">
      <h2 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تسجيل حساب جديد', 'Create Platform Account')) ?></h2>
      <p class="text-muted"><?= e(t($lang, 'أنشئ حسابًا كمتبرع أو كفيل يتيم أو متطوع. يتم تعيين الأدوار الإدارية داخليًا عبر المدير العام.', 'Register as a Donor, Sponsor, or Volunteer. Administrative roles are provisioned internally by the General Manager.')) ?></p>
      <form method="post" action="<?= e(route_url('/register')) ?>">
        <?= csrf_field() ?>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
          <input type="text" name="full_name" class="form-control" required>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email Address')) ?></label>
          <input type="email" name="email" class="form-control" required>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'رقم الهاتف', 'Phone Number')) ?></label>
          <input type="text" name="phone" class="form-control" placeholder="+970-59-...">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'نوع الحساب', 'Account Role')) ?></label>
          <select name="role" class="form-control">
            <option value="donor"><?= e(role_label('donor', $lang)) ?></option>
            <option value="sponsor"><?= e(role_label('sponsor', $lang)) ?></option>
            <option value="volunteer"><?= e(role_label('volunteer', $lang)) ?></option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'كلمة المرور (8 أحرف على الأقل)', 'Password (min 8 chars)')) ?></label>
          <input type="password" name="password" class="form-control" required minlength="8">
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;"><?= e(t($lang, 'إنشاء الحساب', 'Create Account')) ?></button>
      </form>
      <p class="mt-2" style="font-size:0.88rem;text-align:center;">
        <a href="<?= e(route_url('/login')) ?>" style="color:#1a4f7a;font-weight:700;"><?= e(t($lang, 'لديك حساب بالفعل؟ تسجيل الدخول', 'Already have an account? Sign In')) ?></a>
      </p>
    </div>
  </div>
</section>
