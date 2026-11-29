import React, { useState } from 'react';
import { Globe, Menu, X, Bell, User as UserIcon } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { SmartAssistant } from './SmartAssistant.tsx';

const STAFF_ROLES = new Set([
  'super_admin',
  'initiative_manager',
  'camp_manager',
  'accountant',
  'data_entry',
  'guardian',
]);

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { lang, toggleLang, t, route, navigate, user, unreadCount } = usePlatform();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: '/', label: t.nav.home },
    { path: '/about', label: t.nav.about },
    { path: '/initiatives', label: t.nav.initiatives },
    { path: '/sponsorship', label: t.nav.sponsorship },
    { path: '/programs', label: t.nav.programs },
    { path: '/news', label: t.nav.news },
    { path: '/volunteer', label: t.nav.volunteer },
    { path: '/contact', label: t.nav.contact },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#263445]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          <BrandLogo label={t.brandName} onClick={() => handleNav('/')} />

          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-[#263445]">
            {navItems.map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1A4F7A] border-[#1A4F7A] font-semibold'
                      : 'text-[#263445]/80 border-transparent hover:text-[#1A4F7A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#1A4F7A] hover:bg-[#EAF2F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Switch Language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                {STAFF_ROLES.has(user.role) && (
                  <button
                    type="button"
                    onClick={() => handleNav('/admin')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EAF2F8] text-[#1A4F7A] hover:bg-[#1A4F7A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.nav.dashboard}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleNav('/portal')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-[#263445] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#1A4F7A]" />
                  <span className="max-w-[100px] truncate">{user.fullName}</span>
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#E07B39] tabular-nums">
                      <Bell className="w-3 h-3" />
                      {unreadCount}
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1A4F7A] border border-[#1A4F7A]/25 hover:bg-[#EAF2F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.login}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNav('/donate')}
              className="px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold bg-[#E07B39] text-white hover:bg-[#c8692c] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              {t.nav.donate}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="xl:hidden p-2 rounded-lg border border-slate-200 text-[#263445] hover:bg-slate-50 cursor-pointer"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`text-start px-3 py-2 rounded-lg text-sm font-medium ${
                    route === item.path
                      ? 'bg-[#EAF2F8] text-[#1A4F7A] font-semibold'
                      : 'text-[#263445] hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#EAF2F8] text-[#1A4F7A]"
              >
                <Globe className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'English' : 'العربية'}
              </button>
              {user ? (
                <div className="flex items-center gap-2">
                  {STAFF_ROLES.has(user.role) && (
                    <button
                      type="button"
                      onClick={() => handleNav('/admin')}
                      className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#1A4F7A] text-white"
                    >
                      {t.nav.dashboard}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNav('/portal')}
                    className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200"
                  >
                    {t.nav.portal}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="px-3 py-2 rounded-lg text-xs font-semibold border border-[#1A4F7A] text-[#1A4F7A]"
                >
                  {t.nav.login}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#1A2332] text-white mt-16 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-4">
            <BrandLogo label={t.brandName} inverted onClick={() => handleNav('/')} />
            <p className="text-sm text-slate-300 leading-relaxed max-w-md">
              {lang === 'ar'
                ? 'مؤسسة إنسانية متخصصة في الرعاية الشاملة للأيتام والأسر المتعففة عبر برامج تعليمية وصحية وإغاثية مستدامة مدعومة بنظام تدقيق مالي شفاف.'
                : 'A dedicated humanitarian institution delivering comprehensive orphan care, education, healthcare, and family relief backed by transparent financial verification.'}
            </p>
            <p className="text-xs text-slate-400">
              {lang === 'ar'
                ? 'مشروع التخرج الأكاديمي — جامعة الأقصى | إعداد: أمل إسماعيل، ديالا شعث | إشراف: د. شادية بارود'
                : 'Graduation Project — Al-Aqsa University | Authors: Amaal Ismail, Dyala Shaath | Supervisor: Dr. Shadia Baroud'}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-3">
              {lang === 'ar' ? 'روابط سريعة' : 'Quick Links'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              {navItems.slice(0, 5).map((item) => (
                <li key={item.path}>
                  <button
                    type="button"
                    onClick={() => handleNav(item.path)}
                    className="hover:text-[#E07B39] transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-white mb-3">
              {lang === 'ar' ? 'تواصل والمشاركة' : 'Connect & Engage'}
            </h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button
                  type="button"
                  onClick={() => handleNav('/donate')}
                  className="hover:text-[#E07B39] transition-colors cursor-pointer"
                >
                  {t.nav.donate}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNav('/volunteer')}
                  className="hover:text-[#E07B39] transition-colors cursor-pointer"
                >
                  {t.nav.volunteer}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleNav('/contact')}
                  className="hover:text-[#E07B39] transition-colors cursor-pointer"
                >
                  {t.nav.contact}
                </button>
              </li>
              <li className="pt-2 text-xs text-slate-400">info@albaraka-care.org</li>
              <li className="text-xs text-slate-400 tabular-nums">+970-8-280-0000</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {lang === 'ar'
                ? '© 2026 مدينة البركة لرعاية الأيتام. جميع الحقوق محفوظة.'
                : '© 2026 Al-Baraka Orphan Care City. All rights reserved.'}
            </span>
            <span>
              {lang === 'ar'
                ? 'حماية خصوصية الأيتام والمستفيدين أولوية قصوى'
                : 'Beneficiary privacy and financial transparency first'}
            </span>
          </div>
        </div>
      </footer>

      <SmartAssistant />
    </div>
  );
};
