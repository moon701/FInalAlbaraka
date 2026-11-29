<section class="section">
  <div class="container" style="max-width:960px;">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'بوابة التبرع ورفع إيصال الدفع', 'Donate & Upload Transfer Receipt')) ?></h1>
        <p class="section-subtitle"><?= e(t($lang, 'أتمّ التحويل عبر أحد القنوات المعتمدة وأرفق صورة أو ملف PDF للإيصال للتحقق الذكي والمراجعة المالية.', 'Complete your transfer via an approved channel and upload your receipt (JPG, PNG, or PDF) for verification.')) ?></p>
      </div>
    </div>

    <form method="post" action="<?= e(route_url('/donate')) ?>" enctype="multipart/form-data" class="card card-body">
      <?= csrf_field() ?>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'الاسم الكامل للمتبرع', 'Donor Full Name')) ?></label>
          <input type="text" name="donor_name" class="form-control" required value="<?= e($user['full_name'] ?? '') ?>">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email Address')) ?></label>
          <input type="email" name="donor_email" class="form-control" required value="<?= e($user['email'] ?? '') ?>">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'رقم الهاتف', 'Phone Number')) ?></label>
          <input type="text" name="donor_phone" class="form-control" value="<?= e($user['phone'] ?? '') ?>">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'نوع التبرع', 'Donation Type')) ?></label>
          <select name="donation_type" class="form-control">
            <option value="one_time"><?= e(t($lang, 'تبرع لمرة واحدة', 'One-Time Donation')) ?></option>
            <option value="zakat"><?= e(t($lang, 'زكاة مال / صدقة', 'Zakat / Charity')) ?></option>
            <option value="sponsorship" <?= $selectedSponsorshipId > 0 ? 'selected' : '' ?>><?= e(t($lang, 'دفعة كفالة يتيم', 'Orphan Sponsorship')) ?></option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'المبادرة المستهدفة', 'Target Initiative')) ?></label>
          <select name="initiative_id" class="form-control">
            <option value="0"><?= e(t($lang, 'صندوق الرعاية العام - مدينة البركة', 'Al-Baraka General Care Fund')) ?></option>
            <?php foreach ($initiatives as $init): ?>
              <option value="<?= (int) $init['id'] ?>" <?= $selectedInitiativeId === (int) $init['id'] ? 'selected' : '' ?>>
                <?= e($lang === 'en' ? $init['title_en'] : $init['title_ar']) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'أو اختر حالة كفالة يتيم (اختياري)', 'Or Select Sponsorship Case (Optional)')) ?></label>
          <select name="sponsorship_case_id" class="form-control">
            <option value="0"><?= e(t($lang, '— بدون ربط بحالة كفالة —', '— None —')) ?></option>
            <?php foreach ($sponsorships as $sp): ?>
              <option value="<?= (int) $sp['id'] ?>" <?= $selectedSponsorshipId === (int) $sp['id'] ? 'selected' : '' ?>>
                <?= e($sp['case_code']) ?> (<?= e(money_fmt($sp['monthly_amount'], $sp['currency'])) ?>)
              </option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'المبلغ', 'Amount')) ?></label>
          <input type="number" name="amount" step="0.01" min="1" class="form-control" required placeholder="100.00">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'العملة', 'Currency')) ?></label>
          <select name="currency" class="form-control">
            <option value="USD">USD ($)</option>
            <option value="ILS">ILS (₪)</option>
            <option value="JOD">JOD</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'طريقة الدفع / البنك', 'Payment Method / Bank')) ?></label>
          <select name="payment_method" id="payment_method_select" class="form-control" required>
            <?php foreach ($methods as $pm): ?>
              <option value="<?= e($lang === 'en' ? $pm['name_en'] : $pm['name_ar']) ?>"
                      data-account="<?= e($pm['account_info']) ?>"
                      data-instructions="<?= e($lang === 'en' ? $pm['instructions_en'] : $pm['instructions_ar']) ?>">
                <?= e($lang === 'en' ? $pm['name_en'] : $pm['name_ar']) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'رقم المرجع البنكي للتحويل', 'Bank Transaction Reference')) ?></label>
          <input type="text" name="transaction_reference" class="form-control" required placeholder="BOP-2026-9910">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'تاريخ التحويل', 'Transfer Date')) ?></label>
          <input type="date" name="payment_date" class="form-control" required value="<?= date('Y-m-d') ?>">
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'إرفاق إيصال الدفع (JPG, PNG, PDF - حد أقصى 8MB)', 'Upload Receipt (JPG, PNG, PDF - max 8MB)')) ?></label>
          <input type="file" name="receipt_file" id="receipt_file" class="form-control" accept=".jpg,.jpeg,.png,.pdf" required>
          <div id="receipt-preview-info" class="text-muted mt-1" style="font-size:0.83rem;"></div>
        </div>
        <div class="form-group full">
          <div id="payment-method-instructions" class="alert alert-info" style="margin:0;font-size:0.88rem;"></div>
        </div>
        <div class="form-group full">
          <button type="submit" class="btn btn-accent" style="width:100%;"><?= e(t($lang, 'تأكيد التبرع وإرسال الإيصال للتحقق', 'Submit Donation & Receipt for Verification')) ?></button>
        </div>
      </div>
    </form>
  </div>
</section>
