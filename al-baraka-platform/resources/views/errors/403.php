<!DOCTYPE html>
<html lang="<?= e($lang ?? 'ar') ?>" dir="<?= ($lang ?? 'ar') === 'en' ? 'ltr' : 'rtl' ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>403 — Forbidden</title>
  <link rel="stylesheet" href="<?= e(asset_url('assets/css/style.css')) ?>">
</head>
<body>
<div class="container" style="max-width:600px;margin-block:5rem;">
  <div class="card card-body" style="text-align:center;">
    <h1 style="color:#a51d2a;margin-top:0;">403</h1>
    <h2><?= e(t($lang ?? 'ar', 'وصول مرفوض — صلاحيات غير كافية', 'Access Denied — Insufficient Permissions')) ?></h2>
    <p class="text-muted"><?= e(t($lang ?? 'ar', 'حسابك الحالي لا يملك صلاحية الوصول إلى هذا القسم أو العملية.', 'Your current role is not authorized to access this resource.')) ?></p>
    <div class="mt-2 flex-gap" style="justify-content:center;">
      <a class="btn btn-primary" href="<?= e(route_url('/')) ?>"><?= e(t($lang ?? 'ar', 'العودة للرئيسية', 'Back to Home')) ?></a>
      <a class="btn btn-outline" href="<?= e(route_url('/login')) ?>"><?= e(t($lang ?? 'ar', 'تسجيل الدخول', 'Sign In')) ?></a>
    </div>
  </div>
</div>
</body>
</html>
