<?php $u = $currentUser; ?>
<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'التقارير الإدارية والمالية والتصدير', 'Scoped Reports & CSV / Print Exports')) ?></h1>
  </div>
  <button type="button" data-print-report class="btn btn-outline btn-sm no-print"><?= e(t($lang, 'طباعة / حفظ PDF', 'Print / Save PDF')) ?></button>
</div>

<div class="grid-4 mb-2">
  <div class="stat-card"><div class="stat-value tabular-nums"><?= (int) $summary['beneficiaries_total'] ?></div><div class="stat-label"><?= e(t($lang, 'المستفيدون', 'Beneficiaries')) ?></div></div>
  <div class="stat-card"><div class="stat-value tabular-nums"><?= (int) $summary['families_total'] ?></div><div class="stat-label"><?= e(t($lang, 'الأسر', 'Families')) ?></div></div>
  <div class="stat-card"><div class="stat-value tabular-nums"><?= (int) $summary['initiatives_total'] ?></div><div class="stat-label"><?= e(t($lang, 'المبادرات', 'Initiatives')) ?></div></div>
  <div class="stat-card"><div class="stat-value tabular-nums"><?= e(money_fmt($summary['donations_approved_total'])) ?></div><div class="stat-label"><?= e(t($lang, 'التبرعات المعتمدة', 'Approved Donations')) ?></div></div>
</div>

<div class="card card-body no-print">
  <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'تصدير ملفات البيانات بصيغة CSV (متوافقة مع Excel والعربية)', 'Export Datasets (UTF-8 BOM CSV for Excel)')) ?></h3>
  <div class="flex-gap">
    <?php if (\App\Services\PermissionService::can($u, 'beneficiaries:read')): ?>
      <a class="btn btn-primary btn-sm" href="<?= e(route_url('/admin/reports/export/beneficiaries')) ?>"><?= e(t($lang, 'تصدير المستفيدين CSV', 'Export Beneficiaries CSV')) ?></a>
    <?php endif; ?>
    <?php if (\App\Services\PermissionService::can($u, 'families:read')): ?>
      <a class="btn btn-primary btn-sm" href="<?= e(route_url('/admin/reports/export/families')) ?>"><?= e(t($lang, 'تصدير الأسر CSV', 'Export Families CSV')) ?></a>
    <?php endif; ?>
    <?php if (\App\Services\PermissionService::can($u, 'donations:read') || \App\Services\PermissionService::can($u, 'donations:read_scoped')): ?>
      <a class="btn btn-accent btn-sm" href="<?= e(route_url('/admin/reports/export/donations')) ?>"><?= e(t($lang, 'تصدير التبرعات CSV', 'Export Donations CSV')) ?></a>
    <?php endif; ?>
    <?php if (\App\Services\PermissionService::can($u, 'initiatives:read')): ?>
      <a class="btn btn-outline btn-sm" href="<?= e(route_url('/admin/reports/export/initiatives')) ?>"><?= e(t($lang, 'تصدير المبادرات CSV', 'Export Initiatives CSV')) ?></a>
    <?php endif; ?>
    <?php if (\App\Services\PermissionService::can($u, 'sponsorships:read')): ?>
      <a class="btn btn-outline btn-sm" href="<?= e(route_url('/admin/reports/export/sponsorships')) ?>"><?= e(t($lang, 'تصدير الكفالات CSV', 'Export Sponsorships CSV')) ?></a>
    <?php endif; ?>
  </div>
</div>
