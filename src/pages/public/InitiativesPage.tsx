import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Search, Users, X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { SafeImage } from '../../components/BrandLogo.tsx';
import type { Initiative, InitiativeCategory } from '../../types/platform.ts';

export const InitiativesPage: React.FC = () => {
  const { lang, navigate, setDonationIntent } = usePlatform();
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [categories, setCategories] = useState<InitiativeCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Initiative | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch('/api/public/initiatives')
      .then((r) => r.json())
      .then((d) => {
        setInitiatives(d.initiatives || []);
        setCategories(d.categories || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const locations = Array.from(
    new Set(initiatives.map((i) => (lang === 'ar' ? i.locationAr : i.locationEn)))
  );

  const filtered = initiatives.filter((i) => {
    if (categoryFilter !== 'all' && i.categorySlug !== categoryFilter) return false;
    if (statusFilter !== 'all' && i.status !== statusFilter) return false;
    if (locationFilter !== 'all') {
      const loc = lang === 'ar' ? i.locationAr : i.locationEn;
      if (loc !== locationFilter) return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !i.titleAr.toLowerCase().includes(q) &&
        !i.titleEn.toLowerCase().includes(q) &&
        !i.descriptionAr.toLowerCase().includes(q) &&
        !i.descriptionEn.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const statusLabel = (s: Initiative['status']) => {
    const map: Record<string, { ar: string; en: string }> = {
      active: { ar: 'نشطة', en: 'Active' },
      completed: { ar: 'مكتملة', en: 'Completed' },
      upcoming: { ar: 'قادمة', en: 'Upcoming' },
      paused: { ar: 'متوقفة مؤقتًا', en: 'Paused' },
      archived: { ar: 'مؤرشفة', en: 'Archived' },
    };
    return lang === 'ar' ? map[s]?.ar ?? s : map[s]?.en ?? s;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold text-[#1A2332]">
          {lang === 'ar' ? 'المبادرات الإنسانية' : 'Humanitarian Initiatives'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl">
          {lang === 'ar'
            ? 'استعرض المبادرات الجارية والمكتملة في مجالات التعليم، الإغاثة الغذائية، الكسوة، الصحة، ورعاية الأيتام.'
            : 'Explore active and completed initiatives across education, food assistance, clothing, healthcare, and orphan support.'}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث باسم المبادرة أو الوصف...' : 'Search initiatives...'}
              className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#1A4F7A]"
            />
          </div>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1A4F7A]"
          >
            <option value="all">{lang === 'ar' ? 'كل المواقع' : 'All Locations'}</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1A4F7A]"
          >
            <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="active">{lang === 'ar' ? 'نشطة' : 'Active'}</option>
            <option value="completed">{lang === 'ar' ? 'مكتملة' : 'Completed'}</option>
            <option value="upcoming">{lang === 'ar' ? 'قادمة' : 'Upcoming'}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-[#1A4F7A] text-white'
                : 'bg-[#F5F7FA] text-[#263445] hover:bg-[#EAF2F8]'
            }`}
          >
            {lang === 'ar' ? 'الكل' : 'All'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategoryFilter(cat.slug)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                categoryFilter === cat.slug
                  ? 'bg-[#1A4F7A] text-white'
                  : 'bg-[#F5F7FA] text-[#263445] hover:bg-[#EAF2F8]'
              }`}
            >
              {lang === 'ar' ? cat.nameAr : cat.nameEn}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          {lang === 'ar' ? 'لا توجد مبادرات مطابقة لخيارات البحث.' : 'No initiatives match the selected filters.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((init) => {
            const pct = Math.min(100, Math.round((init.collectedAmount / init.targetAmount) * 100));
            const cat = categories.find((c) => c.slug === init.categorySlug);
            return (
              <article
                key={init.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-48 overflow-hidden bg-[#EAF2F8]">
                    <SafeImage
                      src={init.coverImage}
                      alt={lang === 'ar' ? init.titleAr : init.titleEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#1A4F7A]">
                        {cat ? (lang === 'ar' ? cat.nameAr : cat.nameEn) : init.categorySlug}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{statusLabel(init.status)}</span>
                    </div>
                    <h2 className="text-lg font-bold text-[#1A2332]">
                      {lang === 'ar' ? init.titleAr : init.titleEn}
                    </h2>
                    <p className="text-sm text-slate-600 line-clamp-3">
                      {lang === 'ar' ? init.descriptionAr : init.descriptionEn}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0 space-y-4">
                  <div className="text-xs text-slate-500 space-y-1 tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1A4F7A]" />
                      <span>{lang === 'ar' ? init.locationAr : init.locationEn}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#1A4F7A]" />
                      <span>
                        {init.beneficiariesReached} / {init.beneficiariesTarget}{' '}
                        {lang === 'ar' ? 'مستفيد' : 'beneficiaries'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#1A4F7A]" />
                      <span>
                        {init.startDate} → {init.endDate}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold tabular-nums">
                      <span className="text-[#1A4F7A]">${init.collectedAmount.toLocaleString()}</span>
                      <span className="text-slate-500">
                        {lang === 'ar' ? 'المطلوب:' : 'Target:'} ${init.targetAmount.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EAF2F8] overflow-hidden">
                      <div className="h-full bg-[#1A4F7A] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelected(init)}
                      className="flex-1 py-2 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-[#263445] hover:bg-slate-50 cursor-pointer"
                    >
                      {lang === 'ar' ? 'عرض التفاصيل' : 'View Details'}
                    </button>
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
                      className="flex-1 py-2 px-3 rounded-lg bg-[#E07B39] text-white text-xs font-bold hover:bg-[#c8692c] cursor-pointer"
                    >
                      {lang === 'ar' ? 'ادعم هذه المبادرة' : 'Support Initiative'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-xl">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#1A2332]">
                {lang === 'ar' ? selected.titleAr : selected.titleEn}
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="h-56 rounded-xl overflow-hidden bg-[#EAF2F8]">
                <SafeImage
                  src={selected.coverImage}
                  alt={lang === 'ar' ? selected.titleAr : selected.titleEn}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-sm text-[#263445] leading-relaxed">
                {lang === 'ar' ? selected.descriptionAr : selected.descriptionEn}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F5F7FA] p-4 rounded-xl text-xs tabular-nums">
                <div>
                  <div className="text-slate-500">{lang === 'ar' ? 'المبلغ المستهدف' : 'Target'}</div>
                  <div className="font-bold text-[#1A2332] mt-0.5">${selected.targetAmount.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-slate-500">{lang === 'ar' ? 'تم جمعه' : 'Collected'}</div>
                  <div className="font-bold text-[#1A4F7A] mt-0.5">${selected.collectedAmount.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-slate-500">{lang === 'ar' ? 'المستفيدون' : 'Beneficiaries'}</div>
                  <div className="font-bold text-[#1A2332] mt-0.5">
                    {selected.beneficiariesReached} / {selected.beneficiariesTarget}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{lang === 'ar' ? 'الفترة' : 'Timeline'}</div>
                  <div className="font-bold text-[#1A2332] mt-0.5">{selected.endDate}</div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selected.id;
                    const cat = selected.categorySlug;
                    setSelected(null);
                    setDonationIntent({ initiativeId: id, programSlug: cat, donationType: 'one_time' });
                    navigate('/donate');
                  }}
                  className="px-5 py-2 rounded-lg bg-[#E07B39] text-white text-sm font-bold hover:bg-[#c8692c] cursor-pointer"
                >
                  {lang === 'ar' ? 'تبرع لهذه المبادرة' : 'Donate to Initiative'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
