<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'سجل التبرعات والمساهمات المالية', 'Donations Ledger')) ?></h1>
  </div>
  <form method="get" action="<?= e(route_url('/admin/donations')) ?>" class="flex-gap">
    <select name="status" class="form-control" style="max-width:210px;">
      <option value="all"><?= e(t($lang, 'جميع الحالات', 'All Statuses')) ?></option>
      <?php foreach (['Pending', 'Approved', 'Rejected', 'Requires Manual Review'] as $st): ?>
        <option value="<?= e($st) ?>" <?= $statusFilter === $st ? 'selected' : '' ?>><?= e(status_label($st, $lang)) ?></option>
      <?php endforeach; ?>
    </select>
    <button type="submit" class="btn btn-outline btn-sm"><?= e(t($lang, 'تصفية', 'Filter')) ?></button>
  </form>
</div>

<div class="table-wrap">
  <table class="data-table">
    <thead>
      <tr>
        <th><?= e(t($lang, 'المرجع', 'Reference')) ?></th>
        <th><?= e(t($lang, 'المتبرع', 'Donor')) ?></th>
        <th><?= e(t($lang, 'المبادرة', 'Initiative')) ?></th>
        <th><?= e(t($lang, 'المبلغ والمرجع البنكي', 'Amount & Bank Ref')) ?></th>
        <th><?= e(t($lang, 'حالة التحقق', 'Verification')) ?></th>
        <th><?= e(t($lang, 'الإيصال', 'Receipt')) ?></th>
      </tr>
    </thead>
    <tbody>
      <?php foreach ($donations as $d): ?>
        <tr>
          <td class="tabular-nums"><strong><?= e($d['reference_number']) ?></strong><br><span class="text-muted"><?= e($d['payment_date']) ?></span></td>
          <td><?= e($d['donor_name']) ?><br><span class="text-muted"><?= e($d['donor_email']) ?></span></td>
          <td><?= e($lang === 'en' ? $d['initiative_title_en'] : $d['initiative_title_ar']) ?></td>
          <td class="tabular-nums"><strong><?= e(money_fmt($d['amount'], $d['currency'])) ?></strong><br><span class="text-muted"><?= e($d['transaction_reference']) ?></span></td>
          <td><span class="badge <?= e(status_badge_class($d['verification_status'])) ?>"><?= e(status_label($d['verification_status'], $lang)) ?></span></td>
          <td>
            <?php if (!empty($d['document_id'])): ?>
              <a class="btn btn-outline btn-sm" href="<?= e(route_url('/receipts/' . (int) $d['document_id'])) ?>"><?= e(t($lang, 'عرض/تنزيل', 'Download')) ?></a>
            <?php endif; ?>
          </td>
        </tr>
      <?php endforeach; ?>
    </tbody>
  </table>
</div>
