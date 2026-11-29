<section class="section">
  <div class="container" style="max-width:780px;">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'تواصل معنا والشكاوى والمقترحات', 'Contact, Feedback & Partnerships')) ?></h1>
        <p class="section-subtitle"><?= e(t($lang, 'نرحب باستفساراتكم وشراكاتكم المجتمعية وملاحظات التحسين.', 'We welcome inquiries, community partnerships, suggestions, and feedback.')) ?></p>
      </div>
    </div>

    <form method="post" action="<?= e(route_url('/contact')) ?>" class="card card-body">
      <?= csrf_field() ?>
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'التصنيف', 'Category')) ?></label>
          <select name="category" class="form-control">
            <option value="general"><?= e(t($lang, 'استفسار عام', 'General Inquiry')) ?></option>
            <option value="partnership"><?= e(t($lang, 'شراكة مجتمعية', 'Partnership')) ?></option>
            <option value="suggestion"><?= e(t($lang, 'مقترح تطوير', 'Suggestion')) ?></option>
            <option value="complaint"><?= e(t($lang, 'شكوى / ملاحظة', 'Complaint / Feedback')) ?></option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'الاسم الكامل', 'Full Name')) ?></label>
          <input type="text" name="sender_name" class="form-control" required>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'البريد الإلكتروني', 'Email')) ?></label>
          <input type="email" name="sender_email" class="form-control" required>
        </div>
        <div class="form-group">
          <label class="form-label"><?= e(t($lang, 'رقم الهاتف (اختياري)', 'Phone (Optional)')) ?></label>
          <input type="text" name="sender_phone" class="form-control">
        </div>
        <div class="form-group full">
          <label class="form-label"><?= e(t($lang, 'نص الرسالة', 'Message')) ?></label>
          <textarea name="message" rows="4" class="form-control" required></textarea>
        </div>
        <div class="form-group full">
          <button type="submit" class="btn btn-primary" style="width:100%;"><?= e(t($lang, 'إرسال الرسالة', 'Send Message')) ?></button>
        </div>
      </div>
    </form>
  </div>
</section>
