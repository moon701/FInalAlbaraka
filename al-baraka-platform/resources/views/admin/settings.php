<div class="section-header">
  <div>
    <h1 class="section-title"><?= e(t($lang, 'إعدادات التحقق الذكي وطرق الدفع والتكامل', 'Verification Rules, Payment Channels & Optional AWS Config')) ?></h1>
  </div>
</div>

<?php $awsImplemented = \App\Services\PaymentVerificationService::isAwsEngineImplemented(); ?>
<form method="post" action="<?= e(route_url('/admin/settings')) ?>" class="card card-body">
  <?= csrf_field() ?>
  <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, 'معايير محرك التحقق الذكي', 'Smart Verification Engine Rules')) ?></h3>
  <?php if (!$awsImplemented): ?>
    <div class="alert alert-warning mb-2" style="font-size:0.88rem;">
      <?= e(t($lang, 'تنبيه: وضع AWS Textract / Lambda غير متاح للتفعيل حاليًا حتى يتم ربط تكامل AWS الفعلي؛ يعمل النظام حاليًا عبر المحرك المحلي التجريبي (simulation_mode).', 'Notice: AWS Textract / Lambda execution mode is unavailable until full AWS integration is completed; the platform currently uses the local simulation engine (simulation_mode).')) ?>
    </div>
  <?php endif; ?>
  <div class="form-grid mb-2">
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'وضع التشغيل', 'Execution Mode')) ?></label>
      <select name="execution_mode" class="form-control">
        <option value="simulation_mode" <?= (!$awsImplemented || ($settings['execution_mode'] ?? 'simulation_mode') === 'simulation_mode') ? 'selected' : '' ?>>Local Demo Simulation Engine (No AWS Required)</option>
        <option value="aws_textract_lambda" <?= !$awsImplemented ? 'disabled' : (($settings['execution_mode'] ?? '') === 'aws_textract_lambda' ? 'selected' : '') ?>><?= e(t($lang, 'محرك AWS Textract / Lambda المستقبلي (غير متاح حاليًا)', 'Future AWS Textract / Lambda Adapter (Unavailable until AWS integration)')) ?></option>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'الحد الأدنى لثقة القراءة (%)', 'Minimum OCR Confidence (%)')) ?></label>
      <input type="number" name="min_ocr_confidence" class="form-control" value="<?= e($settings['min_ocr_confidence'] ?? '85') ?>" min="50" max="99">
    </div>
    <div class="form-group">
      <label class="form-label"><?= e(t($lang, 'سماحية اختلاف التاريخ (أيام)', 'Date Tolerance (Days)')) ?></label>
      <input type="number" name="date_tolerance_days" class="form-control" value="<?= e($settings['date_tolerance_days'] ?? '3') ?>" min="0" max="30">
    </div>
    <div class="form-group" style="justify-content:center;">
      <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;cursor:pointer;">
        <input type="checkbox" name="auto_approve_exact_match" value="1" <?= ($settings['auto_approve_exact_match'] ?? '0') === '1' ? 'checked' : '' ?>>
        <span><?= e(t($lang, 'الاعتماد التلقائي عند تطابق جميع القواعد', 'Auto-approve when all verification rules pass')) ?></span>
      </label>
    </div>
  </div>

  <h3 style="color:#1a4f7a;"><?= e(t($lang, 'قنوات الدفع المفعلة', 'Enabled Payment Channels')) ?></h3>
  <div class="mb-2" style="display:flex;flex-direction:column;gap:0.45rem;">
    <?php foreach ($paymentMethods as $pm): ?>
      <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
        <input type="checkbox" name="enabled_methods[]" value="<?= e($pm['id']) ?>" <?= !empty($pm['enabled']) ? 'checked' : '' ?>>
        <strong><?= e($lang === 'en' ? $pm['name_en'] : $pm['name_ar']) ?></strong>
        <span class="text-muted">(<?= e($pm['account_info']) ?>)</span>
      </label>
    <?php endforeach; ?>
  </div>

  <h3 style="color:#1a4f7a;"><?= e(t($lang, 'إعدادات AWS الاختيارية (للنشر الإنتاجي المستقبلي فقط)', 'Optional AWS Production Parameters (Not Required in Demo Mode)')) ?></h3>
  <div class="form-grid">
    <div class="form-group"><label class="form-label">AWS Region</label><input type="text" name="aws_region" class="form-control" value="<?= e($settings['aws_region'] ?? '') ?>" placeholder="me-south-1"></div>
    <div class="form-group"><label class="form-label">S3 Private Bucket</label><input type="text" name="aws_s3_bucket" class="form-control" value="<?= e($settings['aws_s3_bucket'] ?? '') ?>"></div>
    <div class="form-group"><label class="form-label">Lambda Function</label><input type="text" name="aws_lambda_function" class="form-control" value="<?= e($settings['aws_lambda_function'] ?? '') ?>"></div>
    <div class="form-group"><label class="form-label">API Gateway Webhook URL</label><input type="url" name="aws_api_gateway_url" class="form-control" value="<?= e($settings['aws_api_gateway_url'] ?? '') ?>" placeholder="https://api.example.org/prod/verify"></div>
    <div class="form-group"><label class="form-label">SES Verified Sender</label><input type="text" name="aws_ses_sender" class="form-control" value="<?= e($settings['aws_ses_sender'] ?? '') ?>"></div>
  </div>

  <button type="submit" class="btn btn-primary mt-2"><?= e(t($lang, 'حفظ الإعدادات', 'Save Settings')) ?></button>
</form>
