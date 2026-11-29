<section class="section">
  <div class="container" style="max-width:680px;">
    <div class="card card-body">
      <?php if ($donation): ?>
        <span class="badge badge-success mb-2"><?= e(t($lang, 'تم تسجيل المساهمة بنجاح', 'Donation Recorded')) ?></span>
        <h1 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'شكرًا لمساهمتك الكريمة!', 'Thank You for Your Generosity!')) ?></h1>
        <p class="text-muted"><?= e(t($lang, 'تم حفظ إيصال التحويل وإجراء التحقق المبدئي الآلي بانتظار المراجعة المالية النهائية.', 'Your payment receipt has been stored privately and queued for financial review.')) ?></p>
        <div style="background:#f5f7fa;border:1px solid #dde5ee;border-radius:8px;padding:1rem;font-size:0.92rem;">
          <p><strong><?= e(t($lang, 'الرقم المرجعي للتبرع:', 'Donation Reference:')) ?></strong> <span class="tabular-nums"><?= e($donation['reference_number']) ?></span></p>
          <p><strong><?= e(t($lang, 'رمز الإيصال:', 'Receipt Code:')) ?></strong> <span class="tabular-nums"><?= e($donation['receipt_code'] ?? '-') ?></span></p>
          <p><strong><?= e(t($lang, 'المبلغ:', 'Amount:')) ?></strong> <span class="tabular-nums"><?= e(money_fmt($donation['amount'], $donation['currency'])) ?></span></p>
          <p><strong><?= e(t($lang, 'حالة التحقق الحالية:', 'Verification Status:')) ?></strong>
            <span class="badge <?= e(status_badge_class($donation['verification_status'])) ?>"><?= e(status_label($donation['verification_status'], $lang)) ?></span>
          </p>
        </div>
        <div class="flex-gap mt-3">
          <a href="<?= e(route_url('/')) ?>" class="btn btn-primary"><?= e(t($lang, 'العودة للرئيسية', 'Back to Home')) ?></a>
          <a href="<?= e(route_url('/donate')) ?>" class="btn btn-outline"><?= e(t($lang, 'تبرع آخر', 'Another Donation')) ?></a>
        </div>
      <?php else: ?>
        <h2 style="color:#1a4f7a;"><?= e(t($lang, 'لم يتم العثور على سجل التبرع', 'Donation Record Not Found')) ?></h2>
        <a href="<?= e(route_url('/donate')) ?>" class="btn btn-primary"><?= e(t($lang, 'الانتقال لصفحة التبرع', 'Go to Donation Page')) ?></a>
      <?php endif; ?>
    </div>
  </div>
</section>
