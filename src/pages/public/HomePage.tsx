import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck, HeartHandshake, FileCheck2, Users } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { SafeImage } from '../../components/BrandLogo.tsx';
import type { Initiative, NewsArticle, SponsorshipCase } from '../../types/platform.ts';

interface PublicStats {
  isDemonstrationData: boolean;
  beneficiariesCount: number;
  registeredOrphansCount: number;
  activeInitiativesCount: number;
  activeSponsorsCount: number;
  totalDonationsUsd: number;
}

export const HomePage: React.FC = () => {
  const { lang, t, navigate, setDonationIntent } = usePlatform();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [sponsorships, setSponsorships] = useState<SponsorshipCase[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);

  useEffect(() => {
    fetch('/api/public/stats')
      .then((r) => r.json())
      .then(setStats)
      .catch(() => null);
    fetch('/api/public/initiatives')
      .then((r) => r.json())
      .then((d) => setInitiatives((d.initiatives || []).slice(0, 3)))
      .catch(() => null);
    fetch('/api/public/sponsorships')
      .then((r) => r.json())
      .then((d) => setSponsorships((d.sponsorships || []).filter((s: SponsorshipCase) => s.status === 'available').slice(0, 3)))
      .catch(() => null);
    fetch('/api/public/news')
      .then((r) => r.json())
      .then((d) => setNews((d.news || []).slice(0, 3)))
      .catch(() => null);
  }, []);

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  const successStories =
    lang === 'ar'
      ? [
          {
            code: 'قصة أمل — ملف تعليمي #E-104',
            quote:
              'بفضل الكفالة التعليمية المنتظمة وتوفير المستلزمات الدراسية، أتمت إحدى طالبات المرحلة الثانوية عامها بتفوق وحصلت على المرتبة الأولى في مسابقة الرياضيات على مستوى المدرسة.',
          },
          {
            code: 'قصة تعافٍ — ملف صحي #H-208',
            quote:
              'أسهمت مبادرة عيادة الطفل السليم في إجراء الفحوصات الدورية وتأمين العلاج اللازم لأكثر من 240 طفلًا في بيئة آمنة ومطمئنة.',
          },
          {
            code: 'قصة استقرار — ملف أسري #F-312',
            quote:
              'ساهمت السلال الغذائية الشهرية وبرامج التمكين في تخفيف العبء عن أسر الأيتام والحفاظ على انتظام أبنائها في مقاعد الدراسة.',
          },
        ]
      : [
          {
            code: 'Education Milestone — Anonymized Case #E-104',
            quote:
              'Consistent educational sponsorship and school kit support enabled a high school student to finish the academic year at the top of her school mathematics cohort.',
          },
          {
            code: 'Pediatric Care — Anonymized Case #H-208',
            quote:
              'Our Pediatric Care Clinic initiative provided preventive checkups and essential medicine for over 240 children in a reassuring environment.',
          },
          {
            code: 'Household Stability — Anonymized Case #F-312',
            quote:
              'Monthly family nutrition baskets helped ease daily household pressures so guardian families could keep children focused on school.',
          },
        ];

  return (
    <div className="space-y-16 pb-8">
      {/* 1. Hero Section */}
      <section className="relative bg-[#1A2332] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs sm:text-sm font-semibold text-[#EAF2F8]/90 tracking-wide">
              {lang === 'ar'
                ? 'مدينة البركة لرعاية الأيتام · منصة إنسانية متكاملة'
                : 'Al-Baraka Orphan Care City · Integrated Humanitarian Platform'}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight text-balance">
              {t.hero.title}
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl">
              {t.hero.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDonationIntent({ programSlug: 'general' });
                  navigate('/donate');
                }}
                className="px-6 py-3 rounded-xl bg-[#E07B39] text-white font-bold text-sm sm:text-base hover:bg-[#c8692c] transition-colors cursor-pointer shadow-sm"
              >
                {t.hero.ctaDonate}
              </button>
              <button
                type="button"
                onClick={() => navigate('/initiatives')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 text-white font-semibold text-sm sm:text-base border border-white/20 hover:bg-white/20 transition-colors cursor-pointer"
              >
                <span>{t.hero.ctaInitiatives}</span>
                <ArrowIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-72 sm:h-88 lg:h-full rounded-2xl overflow-hidden border border-white/15 shadow-xl">
              <SafeImage
                src="/src/assets/images/hero_albaraka_care_1795710651769.jpg"
                alt={t.brandName}
                className="w-full h-full object-cover"
                fallbackTitle={t.brandName}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Statistics Section (DB-computed, clearly identified as demonstration data) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8 relative z-10">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl font-extrabold text-[#1A4F7A] tabular-nums">
                {stats ? stats.beneficiariesCount.toLocaleString() : '—'}
              </div>
              <div className="text-sm font-medium text-[#263445]">{t.stats.beneficiaries}</div>
            </div>
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl font-extrabold text-[#1A4F7A] tabular-nums">
                {stats ? stats.activeInitiativesCount.toLocaleString() : '—'}
              </div>
              <div className="text-sm font-medium text-[#263445]">{t.stats.initiatives}</div>
            </div>
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl font-extrabold text-[#1A4F7A] tabular-nums">
                {stats ? stats.activeSponsorsCount.toLocaleString() : '—'}
              </div>
              <div className="text-sm font-medium text-[#263445]">{t.stats.sponsors}</div>
            </div>
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl font-extrabold text-[#E07B39] tabular-nums">
                {stats ? `$${stats.totalDonationsUsd.toLocaleString()}` : '—'}
              </div>
              <div className="text-sm font-medium text-[#263445]">{t.stats.donations}</div>
            </div>
          </div>
          <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
            {t.hero.demoBanner}
          </p>
        </div>
      </section>

      {/* 3. Featured Humanitarian Initiatives */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'المبادرات الإنسانية المميزة' : 'Featured Humanitarian Initiatives'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {lang === 'ar'
                ? 'برامج موثقة ومحددة الأهداف لتغطية الاحتياجات التعليمية والغذائية والصحية.'
                : 'Goal-driven programs addressing urgent education, nutrition, and pediatric needs.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/initiatives')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1A4F7A] hover:text-[#E07B39] transition-colors cursor-pointer"
          >
            <span>{lang === 'ar' ? 'عرض جميع المبادرات' : 'View All Initiatives'}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {initiatives.map((init) => {
            const pct = Math.min(100, Math.round((init.collectedAmount / init.targetAmount) * 100));
            return (
              <article
                key={init.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-[#1A4F7A]/40 transition-colors"
              >
                <div className="h-48 overflow-hidden bg-[#EAF2F8]">
                  <SafeImage
                    src={init.coverImage}
                    alt={lang === 'ar' ? init.titleAr : init.titleEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>{lang === 'ar' ? init.locationAr : init.locationEn}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {init.beneficiariesReached}/{init.beneficiariesTarget}{' '}
                        {lang === 'ar' ? 'مستفيد' : 'beneficiaries'}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#1A2332] leading-snug">
                      {lang === 'ar' ? init.titleAr : init.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-2">
                      {lang === 'ar' ? init.descriptionAr : init.descriptionEn}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold tabular-nums">
                        <span className="text-[#1A4F7A]">${init.collectedAmount.toLocaleString()}</span>
                        <span className="text-slate-500">
                          {lang === 'ar' ? 'الهدف:' : 'Goal:'} ${init.targetAmount.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#EAF2F8] overflow-hidden">
                        <div
                          className="h-full bg-[#1A4F7A] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDonationIntent({
                            initiativeId: init.id,
                            programSlug: init.categorySlug,
                            donationType: 'one_time',
                          });
                          navigate('/donate');
                        }}
                        className="flex-1 py-2 px-3 rounded-lg bg-[#E07B39] text-white text-xs font-bold hover:bg-[#c8692c] transition-colors cursor-pointer"
                      >
                        {lang === 'ar' ? 'ادعم المبادرة' : 'Support Initiative'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/initiatives')}
                        className="py-2 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-[#263445] hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        {lang === 'ar' ? 'التفاصيل' : 'Details'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Orphan Sponsorship Highlight */}
      <section className="bg-[#EAF2F8] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#1A2332]">
                {t.sponsorship.slogan}
              </h2>
              <p className="text-sm text-[#263445]/80">{t.sponsorship.privacyNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sponsorship')}
              className="px-5 py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-semibold hover:bg-[#1A2332] transition-colors cursor-pointer shrink-0"
            >
              {lang === 'ar' ? 'استعراض حالات الكفالة' : 'Browse All Cases'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sponsorships.map((sp) => (
              <div
                key={sp.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-500 flex items-center gap-2 tabular-nums">
                    <span className="font-mono-num text-[#1A4F7A] font-semibold">{sp.caseCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {lang === 'ar' ? `العمر ${sp.ageRange} سنة` : `Age ${sp.ageRange}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{lang === 'ar' ? sp.generalLocationAr : sp.generalLocationEn}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#1A2332]">
                    {lang === 'ar' ? sp.educationalLevelAr : sp.educationalLevelEn}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'ar' ? sp.publicSummaryAr : sp.publicSummaryEn}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="tabular-nums">
                    <span className="text-xl font-extrabold text-[#1A4F7A]">${sp.monthlyAmount}</span>
                    <span className="text-xs text-slate-500"> / {t.sponsorship.monthly}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDonationIntent({
                        sponsorshipCaseId: sp.id,
                        programSlug: 'orphan_sponsorship',
                        suggestedAmount: sp.monthlyAmount,
                        donationType: 'sponsorship',
                      });
                      navigate('/donate');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold hover:bg-[#c8692c] transition-colors cursor-pointer"
                  >
                    {t.sponsorship.sponsorNow}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Support Al-Baraka? */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'لماذا تدعم مدينة البركة؟' : 'Why Support Al-Baraka?'}
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            {lang === 'ar'
              ? 'حوكمة رقمية، حماية لخصوصية الأيتام، وتدقيق مالي متعدد المراحل لكل تبرع.'
              : 'Digital governance, strict orphan privacy safeguards, and multi-stage financial verification.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: FileCheck2,
              titleAr: 'التحقق الذكي من الإيصالات',
              titleEn: 'Smart Receipt Verification',
              descAr: 'تحليل آلي للإيصال ومطابقة الرقم المرجعي والمبلغ قبل الاعتماد البشري من المحاسب.',
              descEn: 'Structured receipt extraction and multi-rule checks paired with mandatory accountant sign-off.',
            },
            {
              icon: ShieldCheck,
              titleAr: 'صون خصوصية المستفيدين',
              titleEn: 'Strict Beneficiary Privacy',
              descAr: 'رموز حالات مجهولة الهوية في الواجهة العامة وصلاحيات وصول صارمة داخل لوحة الإدارة.',
              descEn: 'Anonymized public case codes and strict role-based access control across internal records.',
            },
            {
              icon: HeartHandshake,
              titleAr: 'رعاية شاملة ومستدامة',
              titleEn: 'Holistic Orphan Care',
              descAr: 'برامج متكاملة تغطي التعليم، الصحة، الغذاء، الكسوة، والدعم النفسي والاجتماعي.',
              descEn: 'Integrated support covering education, pediatric care, nutrition, clothing, and wellbeing.',
            },
            {
              icon: Users,
              titleAr: 'تقارير ومتابعة لحظية',
              titleEn: 'Live Impact Reporting',
              descAr: 'إشعارات فورية للمتبرعين وتقارير تحليلية دقيقة لدعم اتخاذ القرار المؤسسي.',
              descEn: 'Instant donor status notifications and RBAC-scoped analytics for organizational clarity.',
            },
          ].map((item, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#EAF2F8] text-[#1A4F7A] flex items-center justify-center">
                <item.icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-[#1A2332]">
                {lang === 'ar' ? item.titleAr : item.titleEn}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {lang === 'ar' ? item.descAr : item.descEn}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Latest News & Success Stories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'أحدث أخبار المدينة' : 'Latest Organizational News'}
            </h2>
            <button
              type="button"
              onClick={() => navigate('/news')}
              className="text-sm font-semibold text-[#1A4F7A] hover:text-[#E07B39] cursor-pointer"
            >
              {lang === 'ar' ? 'كل الأخبار' : 'All News'}
            </button>
          </div>
          <div className="space-y-4">
            {news.map((n) => (
              <article
                key={n.id}
                onClick={() => navigate('/news')}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-4 hover:border-[#1A4F7A]/40 transition-colors cursor-pointer"
              >
                <div className="sm:w-40 h-28 rounded-xl overflow-hidden shrink-0 bg-[#EAF2F8]">
                  <SafeImage
                    src={n.coverImage}
                    alt={lang === 'ar' ? n.titleAr : n.titleEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-500 flex items-center gap-2 tabular-nums">
                    <span>{lang === 'ar' ? n.categoryAr : n.categoryEn}</span>
                    <span aria-hidden="true">·</span>
                    <span>{n.publishedAt.slice(0, 10)}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#1A2332]">
                    {lang === 'ar' ? n.titleAr : n.titleEn}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 line-clamp-2">
                    {lang === 'ar' ? n.excerptAr : n.excerptEn}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <h2 className="text-2xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'قصص أثر (دون كشف الهوية)' : 'Anonymized Impact Stories'}
          </h2>
          <div className="space-y-4">
            {successStories.map((story, idx) => (
              <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="text-xs font-semibold text-[#1A4F7A]">{story.code}</div>
                <p className="text-sm text-[#263445] leading-relaxed">{story.quote}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Bottom Call-to-Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#1A4F7A] text-white rounded-2xl p-8 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold">
              {lang === 'ar'
                ? 'ساهم معنا في رعاية يتيم أو دعم مبادرة إنسانية اليوم'
                : 'Partner With Us to Support an Orphan or Humanitarian Initiative Today'}
            </h2>
            <p className="text-sm text-[#EAF2F8]/90">
              {lang === 'ar'
                ? 'تصل تبرعاتكم عبر إجراءات موثقة وشفافة مع متابعة فورية لحالة الإيصال.'
                : 'Every contribution is tracked through transparent documentation and verified receipt review.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/donate')}
              className="px-6 py-3 rounded-xl bg-[#E07B39] text-white font-bold text-sm hover:bg-[#c8692c] transition-colors cursor-pointer"
            >
              {t.nav.donate}
            </button>
            <button
              type="button"
              onClick={() => navigate('/volunteer')}
              className="px-6 py-3 rounded-xl bg-white text-[#1A4F7A] font-bold text-sm hover:bg-[#EAF2F8] transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'انضم كمتطوع' : 'Join as Volunteer'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
