import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type { SponsorshipCase } from '../../types/platform.ts';

export const SponsorshipPage: React.FC = () => {
  const { lang, t, navigate, setDonationIntent } = usePlatform();
  const [cases, setCases] = useState<SponsorshipCase[]>([]);
  const [loading, setLoading] = useState(true);

  const [ageFilter, setAgeFilter] = useState('all');
  const [genderFilter, setGenderFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [eduFilter, setEduFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCase, setSelectedCase] = useState<SponsorshipCase | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch('/api/public/sponsorships')
      .then((r) => r.json())
      .then((d) => setCases(d.sponsorships || []))
      .finally(() => setLoading(false));
  }, []);

  const locations = Array.from(
    new Set(cases.map((c) => (lang === 'ar' ? c.generalLocationAr : c.generalLocationEn)))
  );
  const eduLevels = Array.from(
    new Set(cases.map((c) => (lang === 'ar' ? c.educationalLevelAr : c.educationalLevelEn)))
  );
  const ageRanges = Array.from(new Set(cases.map((c) => c.ageRange)));

  const filtered = cases.filter((c) => {
    if (ageFilter !== 'all' && c.ageRange !== ageFilter) return false;
    if (genderFilter !== 'all' && c.gender !== genderFilter) return false;
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (locationFilter !== 'all') {
      const loc = lang === 'ar' ? c.generalLocationAr : c.generalLocationEn;
      if (loc !== locationFilter) return false;
    }
    if (eduFilter !== 'all') {
      const edu = lang === 'ar' ? c.educationalLevelAr : c.educationalLevelEn;
      if (edu !== eduFilter) return false;
    }
    return true;
  });

  const typeLabel = (st: SponsorshipCase['sponsorshipType']) => {
    const map = {
      comprehensive: { ar: 'كفالة شاملة', en: 'Comprehensive' },
      educational: { ar: 'كفالة تعليمية', en: 'Educational' },
      medical: { ar: 'رعاية صحية', en: 'Medical Care' },
      nutritional: { ar: 'كفالة غذائية', en: 'Nutritional' },
    };
    return lang === 'ar' ? map[st].ar : map[st].en;
  };

  const statusLabel = (st: SponsorshipCase['status']) => {
    const map = {
      available: { ar: 'متاحة للكفالة', en: 'Available' },
      pending: { ar: 'قيد المعالجة', en: 'Pending' },
      active: { ar: 'مكفولة حاليًا', en: 'Sponsored' },
      completed: { ar: 'مكتملة', en: 'Completed' },
    };
    return lang === 'ar' ? map[st].ar : map[st].en;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-[#1A4F7A] text-white rounded-2xl p-6 sm:p-8 space-y-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold">{t.sponsorship.slogan}</h1>
        <p className="text-sm sm:text-base text-[#EAF2F8]/95 max-w-3xl">
          {t.sponsorship.privacyNotice}
        </p>
        <div className="inline-flex items-center gap-2 text-xs text-[#EAF2F8] pt-1">
          <Lock className="w-3.5 h-3.5 text-[#E07B39]" />
          <span>
            {lang === 'ar'
              ? 'ملفات مجهولة الهوية بالكامل — تُحفظ البيانات الحقيقية في قاعدة البيانات الداخلية المصرح بها فقط.'
              : 'Strictly anonymized profiles — real beneficiary records remain protected inside the authorized internal database.'}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={ageFilter}
          onChange={(e) => setAgeFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'كل الفئات العمرية' : 'All Age Ranges'}</option>
          {ageRanges.map((a) => (
            <option key={a} value={a}>
              {lang === 'ar' ? `العمر ${a}` : `Age ${a}`}
            </option>
          ))}
        </select>

        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'الجنس (الكل)' : 'Gender (All)'}</option>
          <option value="male">{lang === 'ar' ? 'ذكر' : 'Male'}</option>
          <option value="female">{lang === 'ar' ? 'أنثى' : 'Female'}</option>
        </select>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'كل المناطق' : 'All Locations'}</option>
          {locations.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <select
          value={eduFilter}
          onChange={(e) => setEduFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'كل المراحل الدراسية' : 'All Education Levels'}</option>
          {eduLevels.map((ed) => (
            <option key={ed} value={ed}>
              {ed}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'حالة التوفر (الكل)' : 'Availability (All)'}</option>
          <option value="available">{lang === 'ar' ? 'متاحة للكفالة' : 'Available'}</option>
          <option value="active">{lang === 'ar' ? 'مكفولة حاليًا' : 'Sponsored'}</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          {lang === 'ar' ? 'لا توجد حالات مطابقة للبحث.' : 'No sponsorship cases match your filters.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num font-bold text-[#1A4F7A]">{c.caseCode}</span>
                  <span
                    className={`font-semibold ${
                      c.status === 'available' ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {statusLabel(c.status)}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-[#1A2332]">{typeLabel(c.sponsorshipType)}</h2>

                <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                  <span>{lang === 'ar' ? `العمر: ${c.ageRange}` : `Age: ${c.ageRange}`}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {c.gender === 'male'
                      ? lang === 'ar'
                        ? 'ذكر'
                        : 'Boy'
                      : lang === 'ar'
                      ? 'أنثى'
                      : 'Girl'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{lang === 'ar' ? c.educationalLevelAr : c.educationalLevelEn}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lang === 'ar' ? c.generalLocationAr : c.generalLocationEn}</span>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {lang === 'ar' ? c.publicSummaryAr : c.publicSummaryEn}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-baseline justify-between tabular-nums">
                  <span className="text-xs text-slate-500">
                    {lang === 'ar' ? 'قيمة الكفالة الشهرية' : 'Monthly Sponsorship'}
                  </span>
                  <div>
                    <span className="text-xl font-extrabold text-[#1A4F7A]">${c.monthlyAmount}</span>
                    <span className="text-xs text-slate-500"> {c.currency}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCase(c)}
                    className="flex-1 py-2 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-[#263445] hover:bg-slate-50 cursor-pointer"
                  >
                    {t.sponsorship.viewProfile}
                  </button>
                  <button
                    type="button"
                    disabled={c.status !== 'available'}
                    onClick={() => {
                      setDonationIntent({
                        sponsorshipCaseId: c.id,
                        programSlug: 'orphan_sponsorship',
                        suggestedAmount: c.monthlyAmount,
                        donationType: 'sponsorship',
                      });
                      navigate('/donate');
                    }}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#E07B39] text-white text-xs font-bold hover:bg-[#c8692c] disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
                  >
                    {c.status === 'available'
                      ? t.sponsorship.sponsorNow
                      : statusLabel(c.status)}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedCase && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-mono-num font-bold text-[#1A4F7A]">
                  {selectedCase.caseCode}
                </div>
                <h3 className="text-lg font-bold text-[#1A2332]">
                  {typeLabel(selectedCase.sponsorshipType)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-[#F5F7FA] p-4 rounded-xl text-xs">
                <div>
                  <span className="text-slate-500 block">{lang === 'ar' ? 'الفئة العمرية' : 'Age Range'}</span>
                  <span className="font-bold text-[#1A2332]">{selectedCase.ageRange}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{lang === 'ar' ? 'الجنس' : 'Gender'}</span>
                  <span className="font-bold text-[#1A2332]">
                    {selectedCase.gender === 'male' ? (lang === 'ar' ? 'ذكر' : 'Male') : (lang === 'ar' ? 'أنثى' : 'Female')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">{lang === 'ar' ? 'المرحلة التعليمية' : 'Education'}</span>
                  <span className="font-bold text-[#1A2332]">
                    {lang === 'ar' ? selectedCase.educationalLevelAr : selectedCase.educationalLevelEn}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">{lang === 'ar' ? 'المنطقة العامة' : 'General Location'}</span>
                  <span className="font-bold text-[#1A2332]">
                    {lang === 'ar' ? selectedCase.generalLocationAr : selectedCase.generalLocationEn}
                  </span>
                </div>
              </div>
              <p className="text-sm text-[#263445] leading-relaxed">
                {lang === 'ar' ? selectedCase.publicSummaryAr : selectedCase.publicSummaryEn}
              </p>
              <div className="p-3 rounded-xl bg-[#EAF2F8] text-xs text-[#1A4F7A]">
                {t.sponsorship.privacyNotice}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
                {selectedCase.status === 'available' && (
                  <button
                    type="button"
                    onClick={() => {
                      const sp = selectedCase;
                      setSelectedCase(null);
                      setDonationIntent({
                        sponsorshipCaseId: sp.id,
                        programSlug: 'orphan_sponsorship',
                        suggestedAmount: sp.monthlyAmount,
                        donationType: 'sponsorship',
                      });
                      navigate('/donate');
                    }}
                    className="px-5 py-2 rounded-lg bg-[#E07B39] text-white text-sm font-bold hover:bg-[#c8692c] cursor-pointer"
                  >
                    {t.sponsorship.sponsorNow} (${selectedCase.monthlyAmount})
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
