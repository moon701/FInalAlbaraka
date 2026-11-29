<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'نظرة عامة على العمليات', 'Operations Overview')) ?></h1>
    <p class="section-subtitle"><?= e(t($lang, 'ملخص حي ومخصص حسب صلاحيات دورك الوظيفي.', 'Live operational summary tailored to your authorized role scope.')) ?></p>
  </div>
</div>

<div class="grid-4 mb-2">
  <div class="stat-card">
    <div class="stat-value tabular-nums"><?= (int) $metrics['beneficiaries_total'] ?></div>
    <div class="stat-label"><?= e(t($lang, 'المستفيدون في النطاق', 'Scoped Beneficiaries')) ?></div>
  </div>
  <div class="stat-card">
    <div class="stat-value tabular-nums"><?= (int) $metrics['families_total'] ?></div>
    <div class="stat-label"><?= e(t($lang, 'الأسر المسجلة', 'Registered Families')) ?></div>
  </div>
  <div class="stat-card">
    <div class="stat-value tabular-nums"><?= e(money_fmt($metrics['donations_approved_total'])) ?></div>
    <div class="stat-label"><?= e(t($lang, 'التبرعات المعتمدة', 'Approved Donations')) ?></div>
  </div>
  <div class="stat-card">
    <div class="stat-value tabular-nums"><?= (int) $metrics['donations_pending_count'] ?></div>
    <div class="stat-label"><?= e(t($lang, 'إيصالات بانتظار المراجعة', 'Pending Verifications')) ?></div>
  </div>
</div>

<div class="grid-2">
  <?php if (!empty($pendingVerifications)): ?>
    <div class="card card-body">
      <div class="flex-between mb-2">
        <h3 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'إيصالات تتطلب مراجعة يدوية', 'Receipts Requiring Manual Review')) ?></h3>
        <a href="<?= e(route_url('/admin/verifications')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'فتح القائمة', 'Open Queue')) ?></a>
      </div>
      <?php foreach ($pendingVerifications as $pv): ?>
        <div style="border-top:1px solid #dde5ee;padding-block:0.55rem;font-size:0.88rem;">
          <strong><?= e($pv['receipt_code']) ?></strong> — <?= e($pv['donor_name']) ?>
          <span class="tabular-nums">(<?= e(money_fmt($pv['expected_amount'], $pv['currency'])) ?>)</span>
          <span class="badge <?= e(status_badge_class($pv['status'])) ?>"><?= e(status_label($pv['status'], $lang)) ?></span>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>

  <?php if (!empty($recentDonations)): ?>
    <div class="card card-body">
      <div class="flex-between mb-2">
        <h3 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'أحدث التبرعات', 'Recent Donations')) ?></h3>
        <a href="<?= e(route_url('/admin/donations')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'الكل', 'All')) ?></a>
      </div>
      <?php foreach ($recentDonations as $d): ?>
        <div style="border-top:1px solid #dde5ee;padding-block:0.55rem;font-size:0.88rem;">
          <strong><?= e($d['reference_number']) ?></strong> — <?= e($d['donor_name']) ?>
          <span class="tabular-nums"><?= e(money_fmt($d['amount'], $d['currency'])) ?></span>
          <span class="badge <?= e(status_badge_class($d['verification_status'])) ?>"><?= e(status_label($d['verification_status'], $lang)) ?></span>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>

  <?php if (!empty($recentBeneficiaries)): ?>
    <div class="card card-body">
      <div class="flex-between mb-2">
        <h3 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'أحدث المستفيدين المسجلين', 'Recent Beneficiaries')) ?></h3>
        <a href="<?= e(route_url('/admin/beneficiaries')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'إدارة السجل', 'Manage')) ?></a>
      </div>
      <?php foreach ($recentBeneficiaries as $b): ?>
        <div style="border-top:1px solid #dde5ee;padding-block:0.55rem;font-size:0.88rem;">
          <strong><?= e($b['beneficiary_code']) ?></strong> — <?= e($b['full_name']) ?> (<?= e($b['general_location']) ?>)
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>

  <?php if (!empty($recentAudit)): ?>
    <div class="card card-body">
      <div class="flex-between mb-2">
        <h3 style="margin:0;color:#1a4f7a;"><?= e(t($lang, 'أحدث أحداث سجل التدقيق', 'Recent Audit Trail')) ?></h3>
        <a href="<?= e(route_url('/admin/audit')) ?>" class="btn btn-outline btn-sm"><?= e(t($lang, 'السجل الكامل', 'Full Log')) ?></a>
      </div>
      <?php foreach ($recentAudit as $al): ?>
        <div style="border-top:1px solid #dde5ee;padding-block:0.45rem;font-size:0.83rem;">
          <strong><?= e($al['action']) ?></strong> · <?= e($al['actor_name']) ?> — <span class="text-muted"><?= e($al['details']) ?></span>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>
