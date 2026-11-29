import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { SafeImage } from '../../components/BrandLogo.tsx';
import type { NewsArticle } from '../../types/platform.ts';

export const NewsPage: React.FC = () => {
  const { lang } = usePlatform();
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);

  useEffect(() => {
    fetch('/api/public/news')
      .then((r) => r.json())
      .then((d) => setArticles(d.news || []));
  }, []);

  const categories = Array.from(
    new Set(articles.map((a) => (lang === 'ar' ? a.categoryAr : a.categoryEn)))
  );

  const featured = articles.find((a) => a.isFeatured) || articles[0];
  const filtered = articles.filter((a) => {
    if (categoryFilter === 'all') return true;
    return (lang === 'ar' ? a.categoryAr : a.categoryEn) === categoryFilter;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold text-[#1A2332]">
          {lang === 'ar' ? 'أخبار وتقارير مدينة البركة' : 'Latest News & Field Reports'}
        </h1>
        <p className="text-sm text-slate-600">
          {lang === 'ar'
            ? 'مستجدات المبادرات الإنسانية وحملات الرعاية والتطوير المؤسسي.'
            : 'Updates from our humanitarian programs, distribution campaigns, and institutional milestones.'}
        </p>
      </div>

      {featured && (
        <article
          onClick={() => setActiveArticle(featured)}
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 cursor-pointer hover:border-[#1A4F7A]/40 transition-colors"
        >
          <div className="lg:col-span-6 h-64 lg:h-80 bg-[#EAF2F8]">
            <SafeImage
              src={featured.coverImage}
              alt={lang === 'ar' ? featured.titleAr : featured.titleEn}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-3">
            <div className="text-xs font-semibold text-[#E07B39] flex items-center gap-2 tabular-nums">
              <span>{lang === 'ar' ? 'خبر مميز' : 'Featured'}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? featured.categoryAr : featured.categoryEn}</span>
              <span aria-hidden="true">·</span>
              <span>{featured.publishedAt.slice(0, 10)}</span>
            </div>
            <h2 className="text-2xl font-bold text-[#1A2332]">
              {lang === 'ar' ? featured.titleAr : featured.titleEn}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'ar' ? featured.excerptAr : featured.excerptEn}
            </p>
            <div>
              <span className="text-sm font-bold text-[#1A4F7A]">
                {lang === 'ar' ? 'اقرأ الخبر كاملًا ←' : 'Read Full Article →'}
              </span>
            </div>
          </div>
        </article>
      )}

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            categoryFilter === 'all' ? 'bg-[#1A4F7A] text-white' : 'bg-white border border-slate-200 text-[#263445]'
          }`}
        >
          {lang === 'ar' ? 'الكل' : 'All'}
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              categoryFilter === cat ? 'bg-[#1A4F7A] text-white' : 'bg-white border border-slate-200 text-[#263445]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {filtered.map((a) => (
          <article
            key={a.id}
            onClick={() => setActiveArticle(a)}
            className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col cursor-pointer hover:border-[#1A4F7A]/40 transition-colors"
          >
            <div className="h-44 bg-[#EAF2F8]">
              <SafeImage
                src={a.coverImage}
                alt={lang === 'ar' ? a.titleAr : a.titleEn}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 space-y-2.5 flex-1">
              <div className="text-xs text-slate-500 flex items-center gap-2 tabular-nums">
                <span>{lang === 'ar' ? a.categoryAr : a.categoryEn}</span>
                <span aria-hidden="true">·</span>
                <span>{a.publishedAt.slice(0, 10)}</span>
              </div>
              <h3 className="text-base font-bold text-[#1A2332]">
                {lang === 'ar' ? a.titleAr : a.titleEn}
              </h3>
              <p className="text-sm text-slate-600 line-clamp-3">
                {lang === 'ar' ? a.excerptAr : a.excerptEn}
              </p>
            </div>
          </article>
        ))}
      </div>

      {activeArticle && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-xl">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div className="text-xs text-slate-500 tabular-nums">
                {lang === 'ar' ? activeArticle.categoryAr : activeArticle.categoryEn} ·{' '}
                {activeArticle.publishedAt.slice(0, 10)}
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <h2 className="text-2xl font-bold text-[#1A2332]">
                {lang === 'ar' ? activeArticle.titleAr : activeArticle.titleEn}
              </h2>
              <div className="h-60 rounded-xl overflow-hidden bg-[#EAF2F8]">
                <SafeImage
                  src={activeArticle.coverImage}
                  alt={lang === 'ar' ? activeArticle.titleAr : activeArticle.titleEn}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-sm sm:text-base text-[#263445] leading-relaxed whitespace-pre-line">
                {lang === 'ar' ? activeArticle.contentAr : activeArticle.contentEn}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
