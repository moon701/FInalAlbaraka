import React from 'react';
import { BookOpen, Heart, Home, Package, ShieldAlert, Shirt, Stethoscope, Utensils, Wallet } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';

export const ProgramsPage: React.FC = () => {
  const { lang, navigate, setDonationIntent } = usePlatform();

  const programs = [
    {
      slug: 'general',
      icon: Wallet,
      titleAr: 'التبرع العام',
      titleEn: 'General Donations',
      descAr: 'مساهمة مرنة تُوجَّه لأكثر الاحتياجات إلحاحًا داخل مدينة البركة لرعاية الأيتام.',
      descEn: 'Flexible contributions allocated to the most urgent humanitarian priorities across Al-Baraka.',
      type: 'one_time' as const,
    },
    {
      slug: 'orphan_sponsorship',
      icon: Heart,
      titleAr: 'كفالة الأيتام',
      titleEn: 'Orphan Sponsorship',
      descAr: 'رعاية شهرية منتظمة تكفل الاحتياجات التعليمية والمعيشية والصحية للطفل اليتيم.',
      descEn: 'Regular monthly sponsorship ensuring education, nutrition, and holistic care for an orphan.',
      type: 'sponsorship' as const,
    },
    {
      slug: 'education',
      icon: BookOpen,
      titleAr: 'دعم التعليم',
      titleEn: 'Education Support',
      descAr: 'توفير الحقائب المدرسية، الكتب، الرسوم الدراسية، والمنح التعليمية للأيتام.',
      descEn: 'Funding school kits, textbooks, tuition fees, and academic tutoring for students.',
      type: 'one_time' as const,
    },
    {
      slug: 'food',
      icon: Utensils,
      titleAr: 'الإغاثة الغذائية',
      titleEn: 'Food Assistance',
      descAr: 'سلال غذائية متوازنة ووجبات مغذية شهرية لأسر الأيتام والأسر المتعففة.',
      descEn: 'Balanced monthly family food baskets and nutritional support for orphan households.',
      type: 'one_time' as const,
    },
    {
      slug: 'emergency',
      icon: ShieldAlert,
      titleAr: 'الإغاثة الطارئة',
      titleEn: 'Emergency Assistance',
      descAr: 'استجابة سريعة للأزمات الطارئة والظروف الاستثنائية التي تواجه الأسر المسجلة.',
      descEn: 'Rapid humanitarian response for sudden crises and urgent family emergencies.',
      type: 'one_time' as const,
    },
    {
      slug: 'healthcare',
      icon: Stethoscope,
      titleAr: 'الرعاية الصحية',
      titleEn: 'Healthcare',
      descAr: 'تمويل الفحوصات الطبية، الأدوية المزمنة، والرعاية النفسية للأطفال الأيتام.',
      descEn: 'Covering pediatric medical checkups, essential medicines, and psychosocial care.',
      type: 'one_time' as const,
    },
    {
      slug: 'clothing',
      icon: Shirt,
      titleAr: 'الكسوة والملابس',
      titleEn: 'Clothing',
      descAr: 'توفير كسوة الشتاء والصيف والأحذية والملابس المدرسية للأطفال.',
      descEn: 'Providing seasonal winter and summer clothing, footwear, and school uniforms.',
      type: 'one_time' as const,
    },
    {
      slug: 'family_support',
      icon: Home,
      titleAr: 'دعم الأسر',
      titleEn: 'Family Support',
      descAr: 'مساعدات الإيجار، تأهيل المساكن، وتمكين الأمهات الأرامل وأولياء الأمور.',
      descEn: 'Housing stability, basic household essentials, and guardian empowerment programs.',
      type: 'one_time' as const,
    },
    {
      slug: 'in_kind',
      icon: Package,
      titleAr: 'التبرعات العينية',
      titleEn: 'In-Kind Donations',
      descAr: 'تقديم مستلزمات عينية أو تغطية تكاليف شرائها وتوزيعها بمستندات موثقة.',
      descEn: 'Coordinated material donations or dedicated procurement for verified essential supplies.',
      type: 'in_kind' as const,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-3xl font-extrabold text-[#1A2332]">
          {lang === 'ar' ? 'برامج التبرع والمساهمة' : 'Donation Programs'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          {lang === 'ar'
            ? 'اختر مسار العطاء الذي يناسب رغبتك، وانتقل مباشرة لإرفاق إيصال التحويل ومتابعة التحقق المالي.'
            : 'Select a dedicated humanitarian program and proceed to structured donation checkout with receipt verification.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {programs.map((p) => (
          <div
            key={p.slug}
            className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between space-y-5 hover:border-[#1A4F7A]/40 transition-colors"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#EAF2F8] text-[#1A4F7A] flex items-center justify-center">
                <p.icon className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[#1A2332]">
                {lang === 'ar' ? p.titleAr : p.titleEn}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {lang === 'ar' ? p.descAr : p.descEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (p.slug === 'orphan_sponsorship') {
                  navigate('/sponsorship');
                } else {
                  setDonationIntent({ programSlug: p.slug, donationType: p.type });
                  navigate('/donate');
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#E07B39] text-white text-sm font-bold hover:bg-[#c8692c] transition-colors cursor-pointer"
            >
              {p.slug === 'orphan_sponsorship'
                ? lang === 'ar'
                  ? 'اختر حالة كفالة'
                  : 'Select Sponsorship Case'
                : lang === 'ar'
                ? 'تبرع لهذا البرنامج'
                : 'Donate to Program'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
