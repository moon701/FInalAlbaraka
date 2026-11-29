<section class="section">
  <div class="container" style="max-width:980px;">
    <div class="grid-2">
      <div class="card card-body">
        <h2 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تسجيل الدخول إلى المنصة', 'Sign In to Al-Baraka')) ?></h2>
        <p class="text-muted"><?= e(t($lang, 'أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى حسابك أو لوحة الإدارة.', 'Enter your email and password to access your portal or staff workspace.')) ?></p>
        <form method="post" action="<?= e(route_url('/login')) ?>">
          <?= csrf_field() ?>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email Address')) ?></label>
            <input type="email" name="email" class="form-control" required placeholder="name@example.org">
          </div>
          <div class="form-group">
            <label class="form-label"><?= e(t($lang, 'كلمة المرور', 'Password')) ?></label>
            <input type="password" name="password" class="form-control" required>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;"><?= e(t($lang, 'تسجيل الدخول', 'Sign In')) ?></button>
        </form>
        <div class="flex-between mt-2" style="font-size:0.88rem;">
          <a href="<?= e(route_url('/forgot-password')) ?>" style="color:#1a4f7a;font-weight:700;"><?= e(t($lang, 'نسيت كلمة المرور؟', 'Forgot Password?')) ?></a>
          <a href="<?= e(route_url('/register')) ?>" style="color:#e07b39;font-weight:700;"><?= e(t($lang, 'إنشاء حساب جديد', 'Create Account')) ?></a>
        </div>
      </div>

      <div class="card card-body" style="background:#f9fbfd;">
        <?php if (empty($adminClaimed)): ?>
          <span class="badge badge-warning mb-2"><?= e(t($lang, 'التفعيل الأولي للنظام', 'First-Run Setup')) ?></span>
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'إنشاء حساب المدير العام الأول', 'Claim Initial Super Administrator')) ?></h3>
          <?php if (!empty($passcodeRequired)): ?>
            <p class="text-muted" style="font-size:0.88rem;">
              <?= e(t($lang, 'قاعدة البيانات جاهزة ولا تحتوي على مدير عام بعد. أنشئ حساب المشرف الأعلى مباشرة باستخدام رمز التفعيل المهيأ على الخادم، ويمكنك تفعيل حسابات تجربة الأدوار الأكاديمية التسعة معًا.', 'No Super Administrator exists yet. Claim your initial admin account using the server-configured bootstrap passcode, and optionally seed sandbox accounts for all 9 academic roles.')) ?>
            </p>
            <form method="post" action="<?= e(route_url('/bootstrap-admin')) ?>">
              <?= csrf_field() ?>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'الاسم الكامل للمدير العام', 'Super Admin Full Name')) ?></label>
                <input type="text" name="full_name" class="form-control" required placeholder="أمل إسماعيل">
              </div>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني الرسمي', 'Administrator Email')) ?></label>
                <input type="email" name="email" class="form-control" required placeholder="admin@albaraka.local">
              </div>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'كلمة المرور (8 أحرف فأكثر)', 'Password (min 8 chars)')) ?></label>
                <input type="password" name="password" class="form-control" required minlength="8">
              </div>
              <div class="form-group">
                <label class="form-label"><?= e(t($lang, 'رمز التفعيل الأولي (ADMIN_BOOTSTRAP_PASSCODE)', 'Bootstrap Passcode')) ?></label>
                <input type="password" name="bootstrap_passcode" class="form-control" required autocomplete="off">
              </div>
              <div class="form-group">
                <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.86rem;cursor:pointer;">
                  <input type="checkbox" name="seed_demo_roles" value="1" checked>
                  <span><?= e(t($lang, 'إنشاء حسابات تجريبية لبقية الأدوار الـ 8 (مدير المبادرات، مدير المخيم، المحاسب، مدخل البيانات، الوصي، المتبرع، الكفيل، المتطوع) بنفس كلمة المرور للتقييم الأكاديمي', 'Also create sandbox accounts for the other 8 roles with the same password for academic testing')) ?></span>
                </label>
              </div>
              <button type="submit" class="btn btn-accent" style="width:100%;"><?= e(t($lang, 'تفعيل حساب المدير العام والدخول', 'Activate Super Admin & Enter')) ?></button>
            </form>
          <?php else: ?>
            <div class="alert alert-warning" style="margin-bottom:0;">
              <strong><?= e(t($lang, 'التفعيل الأولي مقفل لحين ضبط رمز الحماية:', 'First-Run Setup Locked Until Passcode Is Set:')) ?></strong>
              <div style="margin-top:0.4rem;font-size:0.88rem;">
                <?= e(t($lang, 'لأسباب أمنية، لا يُسمح بإنشاء حساب المدير العام الأول بدون ضبط متغير البيئة ADMIN_BOOTSTRAP_PASSCODE على الخادم (مثلاً عبر SetEnv ADMIN_BOOTSTRAP_PASSCODE في إعدادات Apache / XAMPP أو متغيرات بيئة النظام).', 'For security, claiming the initial Super Administrator is disabled until ADMIN_BOOTSTRAP_PASSCODE is configured on the server (e.g., via SetEnv ADMIN_BOOTSTRAP_PASSCODE in Apache / XAMPP or system environment variables).')) ?>
              </div>
            </div>
          <?php endif; ?>
        <?php else: ?>
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'الأدوار التسعة في المنصة', 'Nine Platform Roles')) ?></h3>
          <p class="text-muted" style="font-size:0.88rem;">
            <?= e(t($lang, 'تم تأمين حساب المدير العام. تدعم المنصة 9 أدوار متخصصة بصلاحيات صارمة على مستوى الخادم وقاعدة البيانات:', 'Super Administrator is active. This platform enforces strict server-side RBAC across 9 roles:')) ?>
          </p>
          <ul style="font-size:0.85rem;color:#334455;padding-inline-start:1.25rem;line-height:1.8;">
            <li><?= e(role_label('super_admin', $lang)) ?></li>
            <li><?= e(role_label('initiative_manager', $lang)) ?></li>
            <li><?= e(role_label('camp_manager', $lang)) ?></li>
            <li><?= e(role_label('accountant', $lang)) ?></li>
            <li><?= e(role_label('data_entry', $lang)) ?></li>
            <li><?= e(role_label('guardian', $lang)) ?></li>
            <li><?= e(role_label('donor', $lang)) ?></li>
            <li><?= e(role_label('sponsor', $lang)) ?></li>
            <li><?= e(role_label('volunteer', $lang)) ?></li>
          </ul>
        <?php endif; ?>
      </div>
    </div>
  </div>
</section>
