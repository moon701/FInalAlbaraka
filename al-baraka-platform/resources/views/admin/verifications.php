<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'تدقيق الإيصالات والتحقق الذكي من الدفع', 'Payment Receipt Audit & Smart Verification')) ?></h1>
    <p class="section-subtitle"><?= e(t($lang, 'مقارنة المبلغ والرقم المرجعي المستخرج مع مدخلات المتبرع واعتماد القرار المالي.', 'Inspect extracted receipt metadata, compare against expected transfer references, and record final finance decisions.')) ?></p>
  </div>
  <form method="get" action="<?= e(route_url('/admin/verifications')) ?>" class="flex-gap">
    <select name="status" class="form-control" style="max-width:210px;">
      <option value="all"><?= e(t($lang, 'الكل', 'All')) ?></option>
      <?php foreach (['Pending', 'Requires Manual Review', 'Approved', 'Rejected'] as $st): ?>
        <option value="<?= e($st) ?>" <?= $statusFilter === $st ? 'selected' : '' ?>><?= e(status_label($st, $lang)) ?></option>
      <?php endforeach; ?>
    </select>
    <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تصفية', 'Filter')) ?></button>
  </form>
</div>

<div style="display:flex;flex-direction:column;gap:1rem;">
  <?php foreach ($verifications as $pv): ?>
    <?php $checks = json_decode((string) ($pv['rule_evaluation_json'] ?? '{}'), true) ?: []; ?>
    <div class="card card-body">
      <div class="flex-between mb-2">
        <div>
          <strong class="tabular-nums" style="color:#1a4f7a;font-size:1.05rem;"><?= e($pv['receipt_code']) ?></strong>
          · <span><?= e($pv['reference_number']) ?></span>
          · <strong><?= e($pv['donor_name']) ?></strong>
        </div>
        <div class="flex-gap">
          <span class="badge badge-neutral tabular-nums"><?= e(t($lang, 'ثقة القراءة:', 'Confidence:')) ?> <?= number_format((float) $pv['ocr_confidence'], 1) ?>%</span>
          <span class="badge <?= e(status_badge_class($pv['status'])) ?>"><?= e(status_label($pv['status'], $lang)) ?></span>
        </div>
      </div>

      <div class="grid-3" style="font-size:0.87rem;background:#f7f9fc;padding:0.75rem;border-radius:8px;border:1px solid #dde5ee;">
        <div>
          <strong><?= e(t($lang, 'المتوقع vs المستخرج (المبلغ):', 'Amount (Expected / Extracted):')) ?></strong><br>
          <span class="tabular-nums"><?= e(money_fmt($pv['expected_amount'], $pv['currency'])) ?> / <?= e(money_fmt($pv['extracted_amount'] ?? 0, $pv['currency'])) ?></span>
        </div>
        <div>
          <strong><?= e(t($lang, 'المرجع البنكي:', 'Transaction Ref:')) ?></strong><br>
          <span class="tabular-nums"><?= e($pv['expected_reference']) ?> / <?= e($pv['extracted_reference'] ?? '-') ?></span>
        </div>
        <div>
          <strong><?= e(t($lang, 'الإيصال المرفق:', 'Uploaded Receipt:')) ?></strong><br>
          <a href="<?= e(route_url('/receipts/' . (int) $pv['document_id'])) ?>" style="color:#1a4f7a;font-weight:700;">
            <?= e($pv['original_filename']) ?>
          </a>
        </div>
      </div>

      <div class="flex-between mt-2">
        <div class="flex-gap" style="font-size:0.8rem;">
          <?php foreach ($checks as $ck => $ok): ?>
            <span class="badge <?= $ok ? 'badge-success' : 'badge-danger' ?>"><?= e($ck) ?>: <?= $ok ? 'OK' : 'FAIL' ?></span>
          <?php endforeach; ?>
        </div>

        <?php if (\App\Services\PermissionService::can($currentUser, 'verifications:write')): ?>
          <div class="flex-gap">
            <form method="post" action="<?= e(route_url('/admin/verifications/' . (int) $pv['id'] . '/reprocess')) ?>">
              <?= csrf_field() ?>
              <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'إعادة الفحص الآلي', 'Re-Run OCR Rules')) ?></button>
            </form>
            <form method="post" action="<?= e(route_url('/admin/verifications/' . (int) $pv['id'] . '/decide')) ?>" class="flex-gap">
              <?= csrf_field() ?>
              <select name="status" class="form-control" style="max-width:170px;padding:0.35rem;">
                <option value="Approved" <?= $pv['status'] === 'Approved' ? 'selected' : '' ?>>Approved</option>
                <option value="Requires Manual Review" <?= $pv['status'] === 'Requires Manual Review' ? 'selected' : '' ?>>Requires Manual Review</option>
                <option value="Pending" <?= $pv['status'] === 'Pending' ? 'selected' : '' ?>>Pending</option>
                <option value="Rejected" <?= $pv['status'] === 'Rejected' ? 'selected' : '' ?>>Rejected</option>
              </select>
              <input type="text" name="reviewer_notes" value="<?= e($pv['reviewer_notes'] ?? '') ?>" placeholder="<?= e(t($lang, 'ملاحظة التدقيق', 'Audit note')) ?>" class="form-control" style="max-width:200px;padding:0.35rem;">
              <button type="submit" class="btn btn-primary btn-sm"><?= e(t($lang, 'تثبيت القرار', 'Save Decision')) ?></button>
            </form>
          </div>
        <?php endif; ?>
      </div>
    </div>
  <?php endforeach; ?>
</div>
