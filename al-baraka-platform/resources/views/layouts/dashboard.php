<?php
use App\Services\PermissionService;

$u = $currentUser ?? [];
?>
<!DOCTYPE html>
<html lang="<?= e($lang) ?>" dir="<?= e($dir) ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= e(t($lang, 'لوحة الإدارة والعمليات — مدينة البركة', 'Operations Dashboard — Al-Baraka')) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= e(asset_url('assets/css/style.css')) ?>">
</head>
<body>
<div class="dash-shell">
  <aside id="dash-sidebar" class="dash-sidebar no-print">
    <div style="padding:0.5rem 0.65rem 1rem;border-bottom:1px solid rgba(255,255,255,0.14);margin-bottom:0.5rem;">
      <div style="font-weight:800;font-size:1.05rem;color:#fff;"><?= e(t($lang, 'مدينة البركة', 'Al-Baraka City')) ?></div>
      <div style="font-size:0.78rem;color:#9fc0de;"><?= e(role_label((string) ($u['role_slug'] ?? ''), $lang)) ?></div>
    </div>

    <a class="dash-nav-link" href="<?= e(route_url('/admin')) ?>"><?= e(t($lang, 'نظرة عامة', 'Dashboard Overview')) ?></a>

    <?php if (PermissionService::can($u, 'users:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/users')) ?>"><?= e(t($lang, 'المستخدمون والصلاحيات', 'Users & RBAC')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'camps:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/camps')) ?>"><?= e(t($lang, 'المخيمات والأنشطة', 'Camps & Activities')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'beneficiaries:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/beneficiaries')) ?>"><?= e(t($lang, 'سجل المستفيدين', 'Beneficiaries')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'families:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/families')) ?>"><?= e(t($lang, 'الأسر والأعضاء', 'Families')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'guardians:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/guardians')) ?>"><?= e(t($lang, 'الأوصياء', 'Guardians')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'guardian_requests:manage')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/guardian-requests')) ?>"><?= e(t($lang, 'طلبات الأوصياء', 'Guardian Requests')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'initiatives:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/initiatives')) ?>"><?= e(t($lang, 'المبادرات الإنسانية', 'Initiatives')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'sponsorships:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/sponsorships')) ?>"><?= e(t($lang, 'كفالة الأيتام', 'Sponsorships')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'employees:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/employees')) ?>"><?= e(t($lang, 'فريق العمل', 'Employees')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'donations:read') || PermissionService::can($u, 'donations:read_scoped')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/donations')) ?>"><?= e(t($lang, 'التبرعات المالية', 'Donations')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'verifications:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/verifications')) ?>"><?= e(t($lang, 'التحقق من الإيصالات', 'Receipt Verification')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'reports:view')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/reports')) ?>"><?= e(t($lang, 'التقارير والتصدير', 'Reports & Exports')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'news:write')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/news')) ?>"><?= e(t($lang, 'الأخبار والبيانات', 'News')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'volunteers:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/volunteers')) ?>"><?= e(t($lang, 'المتطوعون', 'Volunteers')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'contacts:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/contacts')) ?>"><?= e(t($lang, 'رسائل التواصل', 'Contact Messages')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'audit:read')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/audit')) ?>"><?= e(t($lang, 'سجل التدقيق', 'Audit Logs')) ?></a>
    <?php endif; ?>
    <?php if (PermissionService::can($u, 'settings:manage')): ?>
      <a class="dash-nav-link" href="<?= e(route_url('/admin/settings')) ?>"><?= e(t($lang, 'الإعدادات والتكامل', 'System Settings')) ?></a>
    <?php endif; ?>

    <div style="margin-top:auto;padding-top:1rem;border-top:1px solid rgba(255,255,255,0.14);">
      <a class="dash-nav-link" href="<?= e(route_url('/')) ?>"><?= e(t($lang, 'عرض الموقع العام', 'Public Website')) ?></a>
      <form method="post" action="<?= e(route_url('/logout')) ?>" style="margin-top:0.4rem;">
        <?= csrf_field() ?>
        <button type="submit" class="btn btn-outline btn-sm" style="width:100%;"><?= e(t($lang, 'تسجيل الخروج', 'Sign Out')) ?></button>
      </form>
    </div>
  </aside>

  <div class="dash-main">
    <header class="dash-topbar no-print">
      <div class="flex-gap">
        <button type="button" id="dash-sidebar-toggle" class="mobile-menu-btn">☰</button>
        <div>
          <strong style="color:#1a4f7a;"><?= e($u['full_name'] ?? '') ?></strong>
          <span class="badge badge-info" style="margin-inline-start:0.4rem;"><?= e(role_label((string) ($u['role_slug'] ?? ''), $lang)) ?></span>
        </div>
      </div>

      <div class="flex-gap" style="position:relative;">
        <button type="button" id="notif-toggle-btn" class="btn btn-outline btn-sm">
          <?= e(t($lang, 'الإشعارات', 'Alerts')) ?> (<?= (int) ($unreadCount ?? 0) ?>)
        </button>
        <div id="notif-dropdown" class="card hidden" style="position:absolute;top:110%;inset-inline-end:0;width:320px;z-index:50;padding:0.85rem;">
          <div class="flex-between mb-2">
            <strong><?= e(t($lang, 'الإشعارات الحديثة', 'Notifications')) ?></strong>
            <form method="post" action="<?= e(route_url('/notifications/read-all')) ?>">
              <?= csrf_field() ?>
              <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تحديد كمقروء', 'Mark all read')) ?></button>
            </form>
          </div>
          <?php if (empty($notifications)): ?>
            <p class="text-muted" style="font-size:0.85rem;margin:0;"><?= e(t($lang, 'لا توجد إشعارات حاليًا.', 'No notifications yet.')) ?></p>
          <?php else: ?>
            <div style="display:flex;flex-direction:column;gap:0.5rem;max-height:260px;overflow-y:auto;">
              <?php foreach ($notifications as $n): ?>
                <div style="padding:0.5rem;border-radius:6px;background:<?= empty($n['is_read']) ? '#eaf2f8' : '#f7f9fc' ?>;font-size:0.82rem;">
                  <strong><?= e($lang === 'en' ? $n['title_en'] : $n['title_ar']) ?></strong>
                  <div class="text-muted"><?= e($lang === 'en' ? $n['body_en'] : $n['body_ar']) ?></div>
                </div>
              <?php endforeach; ?>
            </div>
          <?php endif; ?>
        </div>

        <a class="btn btn-outline btn-sm" href="<?= e(route_url('/lang/' . ($lang === 'ar' ? 'en' : 'ar'))) ?>">
          <?= $lang === 'ar' ? 'EN' : 'عربي' ?>
        </a>
      </div>
    </header>

    <div class="dash-content">
      <?php if (!empty($flash)): ?>
        <div class="alert alert-<?= e($flash['type']) ?>"><?= e($flash['message']) ?></div>
      <?php endif; ?>
      <?= $content ?>
    </div>
  </div>
</div>

<script src="<?= e(asset_url('assets/js/app.js')) ?>"></script>
<script src="<?= e(asset_url('assets/js/dashboard.js')) ?>"></script>
</body>
</html>
