<section class="section">
  <div class="container">
    <div class="section-header">
      <div>
        <h1 class="section-title"><?= e(t($lang, 'البرامج التنموية والرعائية', 'Humanitarian Care Programs')) ?></h1>
        <p class="section-subtitle"><?= e(t($lang, 'ستة مسارات رعاية متكاملة في مدينة البركة لرعاية الأيتام.', 'Six integrated service tracks across Al-Baraka Orphan Care City.')) ?></p>
      </div>
    </div>

    <div class="grid-3">
      <?php
        $tracks = [
            ['التعليم والمنح الدراسية', 'Education & Scholarships', 'تغطية الرسوم، الحقائب، والدروس المساندة لطلبة المراحل كافة.', 'Tuition grants, kits, and tutoring clubs across all grade levels.'],
            ['الأمن الغذائي والطرود', 'Food & Nutrition Security', 'سلال غذائية شهرية متوازنة ومطابخ إغاثة ميدانية للأسر.', 'Monthly family food baskets and community nutrition kitchens.'],
            ['الرعاية الصحية والنفسية', 'Healthcare & Psychosocial', 'عيادة أطفال متخصصة، أدوية مزمنة، ودعم نفسي وتربوي.', 'Pediatric clinic checkups, chronic medications, and trauma counseling.'],
            ['المأوى ودفء الشتاء', 'Shelter & Winter Relief', 'معاطف، بطانيات، وتأهيل المساكن في مخيمات مدينة البركة.', 'Winter coats, heavy blankets, and safe shelter rehabilitation.'],
            ['الكفالات الشهرية المستدامة', 'Sustained Orphan Sponsorship', 'برنامج ربط مباشر ومستقر بين الكفيل والحالة مع تقارير دورية.', 'Direct monthly support matching sponsors with verified orphan cases.'],
            ['التمكين المجتمعي والتطوع', 'Community & Volunteering', 'تأهيل الفرق التطوعية الشبابية وتنفيذ الأنشطة الميدانية.', 'Youth volunteer training and coordinated field relief activities.'],
        ];
        foreach ($tracks as $tr):
      ?>
        <div class="card card-body">
          <h3 style="margin-top:0;color:#1a4f7a;"><?= e(t($lang, $tr[0], $tr[1])) ?></h3>
          <p class="text-muted" style="font-size:0.9rem;"><?= e(t($lang, $tr[2], $tr[3])) ?></p>
          <a href="<?= e(route_url('/donate')) ?>" class="btn btn-outline btn-sm mt-1"><?= e(t($lang, 'دعم البرنامج', 'Support Track')) ?></a>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>
