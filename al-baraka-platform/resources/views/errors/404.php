<!DOCTYPE html>
<html lang="<?= e($lang ?? 'ar') ?>" dir="<?= ($lang ?? 'ar') === 'en' ? 'ltr' : 'rtl' ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>404 — Not Found</title>
  <link rel="stylesheet" href="<?= e(asset_url('assets/css/style.css')) ?>">
</head>
<body>
<div class="container" style="max-width:600px;margin-block:5rem;">
  <div class="card card-body" style="text-align:center;">
    <h1 style="color:#1a4f7a;margin-top:0;">404</h1>
    <h2><?= e(t($lang ?? 'ar', 'الصفحة غير موجودة', 'Page Not Found')) ?></h2>
    <p class="text-muted"><?= e(t($lang ?? 'ar', 'الرابط المطلوب غير متوفر أو تم نقله.', 'The requested page could not be found.')) ?></p>
    <a class="btn btn-primary mt-2" href="<?= e(route_url('/')) ?>"><?= e(t($lang ?? 'ar', 'العودة للرئيسية', 'Return Home')) ?></a>
  </div>
</div>
</body>
</html>
