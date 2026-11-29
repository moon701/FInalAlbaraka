import React from 'react';
import { Award, BookOpen, Eye, Heart, Shield, Target } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { SafeImage } from '../../components/BrandLogo.tsx';

export const AboutPage: React.FC = () => {
  const { lang, navigate } = usePlatform();

  const values =
    lang === 'ar'
      ? [
          { title: 'الكرامة والخصوصية', desc: 'حماية بيانات الأطفال والأسر ومنع أي استغلال أو كشف للهوية الشخصية.' },
          { title: 'الشفافية المالية', desc: 'توثيق كل عملية تبرع وإيصال بنكي عبر سجل تدقيق محاسبي متكامل.' },
          { title: 'الاستدامة التعليمية', desc: 'الاستثمار في تعليم الأيتام وبناء مهاراتهم نحو مستقبل مستقل.' },
          { title: 'العمل المؤسسي المتكامل', desc: 'ربط فرق الرعاية الاجتماعية والإدارة المالية والمتطوعين في نظام موحد.' },
        ]
      : [
          { title: 'Dignity & Privacy', desc: 'Protecting children and family identities with strict anonymization and access rules.' },
          { title: 'Financial Transparency', desc: 'Every donation and bank receipt undergoes documented accountant review and audit logging.' },
          { title: 'Educational Continuity', desc: 'Long-term investment in schooling, tutoring, and youth skill development.' },
          { title: 'Integrated Operations', desc: 'Connecting social workers, finance auditors, sponsors, and volunteers in one platform.' },
        ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-semibold text-[#E07B39]">
            {lang === 'ar' ? 'من نحن · مدينة البركة لرعاية الأيتام' : 'About Us · Al-Baraka Orphan Care City'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A2332] leading-tight">
            {lang === 'ar'
              ? 'رعاية إنسانية شاملة تبني الأمل وتصون الكرامة'
              : 'Comprehensive Humanitarian Care Grounded in Dignity and Accountability'}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            {lang === 'ar'
              ? 'تأسست مدينة البركة لرعاية الأيتام لتكون حاضنة آمنة ومستقرة للأطفال الأيتام وأسرهم، من خلال منظومة تجمع بين الرعاية التعليمية والصحية والغذائية والدعم النفسي والاجتماعي وفق أعلى معايير الحوكمة الرقمية.'
              : 'Al-Baraka Orphan Care City serves orphaned children and vulnerable households through integrated education, healthcare, food security, and psychosocial support governed by transparent digital workflows.'}
          </p>
        </div>
        <div className="lg:col-span-5 h-72 rounded-2xl overflow-hidden border border-slate-200">
          <SafeImage
            src="/src/assets/images/hero_albaraka_care_1795710651769.jpg"
            alt={lang === 'ar' ? 'مدينة البركة' : 'Al-Baraka Campus'}
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <Eye className="w-6 h-6 text-[#1A4F7A]" />
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'رؤيتنا' : 'Our Vision'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {lang === 'ar'
              ? 'أن نكون نموذجًا رائدًا في رعاية الأيتام وإدارة المبادرات الإنسانية بشفافية تقنية وموثوقية مجتمعية عالية.'
              : 'To set a regional benchmark in holistic orphan care and technologically transparent humanitarian governance.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <Target className="w-6 h-6 text-[#E07B39]" />
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'رسالتنا' : 'Our Mission'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {lang === 'ar'
              ? 'تمكين الأيتام وأسرهم عبر برامج كفالة ورعاية مستدامة، وتيسير وصول مساهمات المتبرعين عبر تحقق مالي ذكي ودقيق.'
              : 'Empowering orphaned children and families through sustainable sponsorship and relief initiatives backed by verified financial accountability.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <BookOpen className="w-6 h-6 text-[#1A4F7A]" />
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'النشأة والتاريخ' : 'History & Establishment'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {lang === 'ar'
              ? 'انطلقت المدينة استجابة للحاجة المتزايدة لبيئة مؤسسية موحدة ترعى الأطفال الأيتام تعليميًا وصحيًا، وتطورت لتدمج الأنظمة السحابية في التدقيق المالي.'
              : 'Established to unify fragmented orphan relief into a structured care campus, evolving into a digital-first institution with automated receipt review architecture.'}
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-bold text-[#1A2332]">
          {lang === 'ar' ? 'قيمنا وأهدافنا الإنسانية' : 'Core Values & Humanitarian Objectives'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {values.map((v, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <div className="text-xs font-bold text-[#E07B39] tabular-nums">0{i + 1}.</div>
              <h3 className="text-base font-bold text-[#1A2332]">{v.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#EAF2F8] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1A4F7A]">
            <Award className="w-5 h-5" />
            <span>
              {lang === 'ar' ? 'الهوية الأكاديمية للمشروع' : 'Academic Graduation Project Attribution'}
            </span>
          </div>
          <h3 className="text-lg font-bold text-[#1A2332]">
            {lang === 'ar'
              ? 'تطوير منصة ويب متكاملة لإدارة المبادرات الإنسانية مع التحقق الذكي من الدفع باستخدام AWS'
              : 'Development of an Integrated Web Platform for Managing Humanitarian Initiatives with Smart Payment Verification Using AWS'}
          </h3>
          <p className="text-sm text-[#263445]">
            {lang === 'ar'
              ? 'إعداد الطالبتين: أمل إسماعيل، ديالا شعث · إشراف الدكتورة: شادية بارود · جامعة الأقصى'
              : 'Authors: Amaal Ismail, Dyala Shaath · Academic Supervisor: Dr. Shadia Baroud · Al-Aqsa University'}
          </p>
        </div>
        <div className="lg:col-span-4 flex lg:justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/initiatives')}
            className="px-5 py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-semibold hover:bg-[#1A2332] transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'استكشف البرامج' : 'Explore Programs'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/donate')}
            className="px-5 py-2.5 rounded-xl bg-[#E07B39] text-white text-sm font-semibold hover:bg-[#c8692c] transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'تبرع الآن' : 'Donate'}
          </button>
        </div>
      </section>
    </div>
  );
};
