<!DOCTYPE html>
<html lang="<?= e($lang) ?>" dir="<?= e($dir) ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e(t($lang, 'مدينة البركة لرعاية الأيتام | المنصة الإنسانية المتكاملة', 'Al-Baraka Orphan Care City | Humanitarian Platform')) ?></title>
  <meta name="description" content="<?= e(t($lang, 'منصة رقمية متكاملة لإدارة الرعاية الإنسانية وكفالة الأيتام والمبادرات والتحقق المالي من الإيصالات.', 'Integrated humanitarian management platform for orphan care, sponsorships, initiatives, and financial receipt verification.')) ?>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= e(asset_url('assets/css/style.css')) ?>">
</head>
<body>
<header class="site-header">
  <div class="container header-inner">
    <a href="<?= e(route_url('/')) ?>" class="brand-lockup">
      <div class="brand-mark">بركة</div>
      <div class="brand-text">
        <div class="brand-title"><?= e(t($lang, 'مدينة البركة لرعاية الأيتام', 'Al-Baraka Orphan Care City')) ?></div>
        <div class="brand-sub"><?= e(t($lang, 'مجمع الإيواء والرعاية الشاملة — غزة', 'Orphan Care & Family Support')) ?></div>
      </div>
    </a>

    <nav id="primary-nav-links" class="nav-links" aria-label="Main Navigation">
      <a href="<?= e(route_url('/')) ?>"><?= e(t($lang, 'الرئيسية', 'Home')) ?></a>
      <a href="<?= e(route_url('/about')) ?>"><?= e(t($lang, 'من نحن', 'About')) ?></a>
      <a href="<?= e(route_url('/initiatives')) ?>"><?= e(t($lang, 'المبادرات', 'Initiatives')) ?></a>
      <a href="<?= e(route_url('/sponsorship')) ?>"><?= e(t($lang, 'الكفالة', 'Sponsorship')) ?></a>
      <a href="<?= e(route_url('/programs')) ?>"><?= e(t($lang, 'البرامج', 'Programs')) ?></a>
      <a href="<?= e(route_url('/news')) ?>"><?= e(t($lang, 'الأخبار', 'News')) ?></a>
      <a href="<?= e(route_url('/volunteer')) ?>"><?= e(t($lang, 'التطوع', 'Volunteer')) ?></a>
      <a href="<?= e(route_url('/contact')) ?>"><?= e(t($lang, 'تواصل معنا', 'Contact')) ?></a>
    </nav>

    <div class="header-actions">
      <a class="btn btn-outline btn-sm" href="<?= e(route_url('/lang/' . ($lang === 'ar' ? 'en' : 'ar'))) ?>">
        <?= $lang === 'ar' ? 'EN' : 'عربي' ?>
      </a>
      <a class="btn btn-accent btn-sm" href="<?= e(route_url('/donate')) ?>">
        <?= e(t($lang, 'تبرع الآن', 'Donate')) ?>
      </a>
      <?php if (!empty($currentUser)): ?>
        <div style="position:relative;">
          <button type="button" id="notif-toggle-btn" class="btn btn-outline btn-sm" aria-label="<?= e(t($lang, 'الإشعارات', 'Notifications')) ?>">
            <?= e(t($lang, 'الإشعارات', 'Alerts')) ?> (<?= (int) ($unreadCount ?? 0) ?>)
          </button>
          <div id="notif-dropdown" class="card hidden" style="position:absolute;top:110%;inset-inline-end:0;width:320px;max-width:calc(100vw - 2rem);z-index:50;padding:0.85rem;text-align:start;">
            <div class="flex-between mb-2">
              <strong><?= e(t($lang, 'الإشعارات الحديثة', 'Notifications')) ?></strong>
              <?php if (($unreadCount ?? 0) > 0): ?>
                <form method="post" action="<?= e(route_url('/notifications/read-all')) ?>">
                  <?= csrf_field() ?>
                  <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تحديد الكل كمقروء', 'Mark all read')) ?></button>
                </form>
              <?php endif; ?>
            </div>
            <?php if (empty($notifications)): ?>
              <p class="text-muted" style="font-size:0.85rem;margin:0;"><?= e(t($lang, 'لا توجد إشعارات حاليًا.', 'No notifications yet.')) ?></p>
            <?php else: ?>
              <div style="display:flex;flex-direction:column;gap:0.5rem;max-height:280px;overflow-y:auto;">
                <?php foreach ($notifications as $n): ?>
                  <div style="padding:0.55rem;border-radius:6px;background:<?= empty($n['is_read']) ? '#eaf2f8' : '#f7f9fc' ?>;font-size:0.82rem;">
                    <div class="flex-between" style="gap:0.4rem;align-items:flex-start;">
                      <strong><?= e($lang === 'en' ? $n['title_en'] : $n['title_ar']) ?></strong>
                      <?php if (empty($n['is_read'])): ?>
                        <form method="post" action="<?= e(route_url('/notifications/' . (int) $n['id'] . '/read')) ?>" style="flex-shrink:0;">
                          <?= csrf_field() ?>
                          <button type="submit" class="btn btn-outline btn-sm" style="padding:0.15rem 0.45rem;font-size:0.72rem;"><?= e(t($lang, 'مقروء', 'Read')) ?></button>
                        </form>
                      <?php endif; ?>
                    </div>
                    <div class="text-muted" style="margin-top:0.2rem;"><?= e($lang === 'en' ? $n['body_en'] : $n['body_ar']) ?></div>
                    <?php if (!empty($n['created_at'])): ?>
                      <div class="text-muted" style="font-size:0.72rem;margin-top:0.2rem;"><?= e((string) $n['created_at']) ?></div>
                    <?php endif; ?>
                  </div>
                <?php endforeach; ?>
              </div>
            <?php endif; ?>
          </div>
        </div>
        <?php $isStaff = \App\Services\PermissionService::isStaffRole((string) $currentUser['role_slug']) && $currentUser['role_slug'] !== 'guardian'; ?>
        <a class="btn btn-primary btn-sm" href="<?= e(route_url($isStaff ? '/admin' : '/portal')) ?>">
          <?= e(t($lang, 'حسابي', 'Portal')) ?>
        </a>
      <?php else: ?>
        <a class="btn btn-outline btn-sm" href="<?= e(route_url('/login')) ?>">
          <?= e(t($lang, 'دخول', 'Sign In')) ?>
        </a>
      <?php endif; ?>
      <button type="button" id="mobile-nav-toggle" class="mobile-menu-btn" aria-label="Toggle Menu">☰</button>
    </div>
  </div>
</header>

<main>
  <?php if (!empty($flash)): ?>
    <div class="container mt-2">
      <div class="alert alert-<?= e($flash['type']) ?>"><?= e($flash['message']) ?></div>
    </div>
  <?php endif; ?>
  <?= $content ?>
</main>

<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div>
        <h3 style="margin-top:0;color:#fff;"><?= e(t($lang, 'مدينة البركة لرعاية الأيتام', 'Al-Baraka Orphan Care City')) ?></h3>
        <p style="font-size:0.9rem;color:#c5d5e6;">
          <?= e(t($lang, 'مؤسسة إنسانية شاملة لرعاية الأيتام والأسر المحتاجة، تلتزم بالحوكمة والشفافية المالية والتحقق الدقيق من التبرعات.', 'A comprehensive humanitarian sanctuary for orphan care and family support, committed to financial transparency and verified aid delivery.')) ?>
        </p>
      </div>
      <div>
        <h4 style="margin-top:0;color:#fff;"><?= e(t($lang, 'روابط سريعة', 'Quick Links')) ?></h4>
        <div style="display:flex;flex-direction:column;gap:0.4rem;font-size:0.9rem;">
          <a href="<?= e(route_url('/initiatives')) ?>"><?= e(t($lang, 'المبادرات الإنسانية', 'Humanitarian Initiatives')) ?></a>
          <a href="<?= e(route_url('/sponsorship')) ?>"><?= e(t($lang, 'كفالة الأيتام', 'Orphan Sponsorship')) ?></a>
          <a href="<?= e(route_url('/donate')) ?>"><?= e(t($lang, 'التبرع ورفع الإيصال', 'Donate & Upload Receipt')) ?></a>
          <a href="<?= e(route_url('/volunteer')) ?>"><?= e(t($lang, 'بوابة المتطوعين', 'Volunteering Portal')) ?></a>
        </div>
      </div>
      <div>
        <h4 style="margin-top:0;color:#fff;"><?= e(t($lang, 'التواصل والحوكمة', 'Contact & Governance')) ?></h4>
        <div style="display:flex;flex-direction:column;gap:0.4rem;font-size:0.9rem;">
          <a href="<?= e(route_url('/about')) ?>"><?= e(t($lang, 'من نحن والهيكلية', 'About & Governance')) ?></a>
          <a href="<?= e(route_url('/contact')) ?>"><?= e(t($lang, 'تواصل معنا والشكاوى', 'Contact & Feedback')) ?></a>
          <a href="<?= e(route_url('/login')) ?>"><?= e(t($lang, 'دخول الأعضاء والمشرفين', 'Member & Staff Sign In')) ?></a>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© <?= date('Y') ?> <?= e(t($lang, 'مدينة البركة لرعاية الأيتام — جميع الحقوق محفوظة', 'Al-Baraka Orphan Care City — All rights reserved')) ?></span>
      <span><?= e(t($lang, 'تعمل المنصة بتقنيات PHP 8 OOP و MySQL 8 (الوضع التجريبي الآمن)', 'Powered by Native PHP 8 OOP & MySQL 8 (Secure Demo Mode)')) ?></span>
    </div>
  </div>
</footer>

<button type="button" id="assistant-fab" class="assistant-fab no-print" aria-expanded="false" aria-controls="assistant-panel">
  <?= e(t($lang, 'المساعد الذكي', 'Smart Assistant')) ?>
</button>
<section id="assistant-panel" class="assistant-panel no-print" dir="<?= e($dir) ?>" lang="<?= e($lang) ?>" aria-label="<?= e(t($lang, 'المساعد الذكي – مدينة البركة', 'Smart Assistant — Al-Baraka City')) ?>">
  <div class="assistant-header">
    <strong><?= e(t($lang, 'المساعد الذكي – مدينة البركة', 'Smart Assistant — Al-Baraka')) ?></strong>
    <button type="button" id="assistant-close" class="assistant-close-btn" aria-label="<?= e(t($lang, 'إغلاق', 'Close')) ?>">×</button>
  </div>
  <div id="assistant-messages" class="assistant-messages" aria-live="polite">
    <div class="assistant-msg bot" dir="<?= e($dir) ?>">
      <?= e(t($lang, 'مرحبًا! أنا المساعد الذكي لمدينة البركة. اسألني بالعربية أو الإنجليزية عن التبرع ورفع الإيصال، حالات مراجعة الإيصالات، كفالة الأيتام، المبادرات، التطوع، أو التواصل معنا.', 'Hello! I am the Al-Baraka Smart Assistant. Ask me in Arabic or English about donating & receipt upload, receipt review statuses, orphan sponsorship, initiatives, volunteering, or contacting us.')) ?>
    </div>
  </div>
  <div class="assistant-prompts" aria-label="<?= e(t($lang, 'أسئلة سريعة', 'Quick prompts')) ?>">
    <button type="button" class="assistant-prompt-btn" data-prompt="<?= e(t($lang, 'كيف أتبرع وأرفع إيصال الدفع؟', 'How do I donate and upload a receipt?')) ?>">
      <?= e(t($lang, 'كيف أتبرع وأرفع إيصال الدفع؟', 'How do I donate & upload receipt?')) ?>
    </button>
    <button type="button" class="assistant-prompt-btn" data-prompt="<?= e(t($lang, 'ما هي حالات مراجعة الإيصالات؟', 'What are the receipt verification statuses?')) ?>">
      <?= e(t($lang, 'حالات مراجعة الإيصالات', 'Receipt statuses')) ?>
    </button>
    <button type="button" class="assistant-prompt-btn" data-prompt="<?= e(t($lang, 'كيف أكفل يتيمًا؟', 'How can I sponsor an orphan?')) ?>">
      <?= e(t($lang, 'كفالة الأيتام', 'Orphan sponsorship')) ?>
    </button>
    <button type="button" class="assistant-prompt-btn" data-prompt="<?= e(t($lang, 'ما هي المبادرات النشطة؟', 'What are the active initiatives?')) ?>">
      <?= e(t($lang, 'المبادرات النشطة', 'Active initiatives')) ?>
    </button>
  </div>
  <form id="assistant-form" class="assistant-form" data-endpoint="<?= e(route_url('/api/public/assistant')) ?>">
    <input type="text" id="assistant-input" class="form-control" maxlength="600" placeholder="<?= e(t($lang, 'اكتب سؤالك...', 'Ask a question...')) ?>" required>
    <button type="submit" id="assistant-submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'إرسال', 'Send')) ?></button>
  </form>
</section>

<script src="<?= e(asset_url('assets/js/app.js')) ?>"></script>
<script src="<?= e(asset_url('assets/js/assistant.js')) ?>"></script>
<script src="<?= e(asset_url('assets/js/donations.js')) ?>"></script>
</body>
</html>
