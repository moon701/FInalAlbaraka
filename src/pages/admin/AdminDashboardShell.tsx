import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Cloud,
  ExternalLink,
  FileCode2,
  FileSearch,
  FolderKanban,
  Globe,
  HeartHandshake,
  Home,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Newspaper,
  ShieldAlert,
  ShieldCheck,
  Tent,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { BrandLogo } from '../../components/BrandLogo.tsx';
import { AdminOverview } from './AdminOverview.tsx';
import { AdminBeneficiaries } from './AdminBeneficiaries.tsx';
import { AdminFamiliesGuardians } from './AdminFamiliesGuardians.tsx';
import { AdminDonationsVerifications } from './AdminDonationsVerifications.tsx';
import { AdminInitiativesSponsorships } from './AdminInitiativesSponsorships.tsx';
import { AdminOperationsReports } from './AdminOperationsReports.tsx';
import { AdminUsersCamps } from './AdminUsersCamps.tsx';
import { getRoleLabel } from '../../utils/roleLabels.ts';
import type { UserRole } from '../../types/platform.ts';

interface NavTab {
  id: string;
  labelAr: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const ADMIN_TABS: NavTab[] = [
  {
    id: 'overview',
    labelAr: 'لوحة القيادة الرئيسية',
    labelEn: 'Main Dashboard',
    icon: LayoutDashboard,
    roles: ['super_admin', 'initiative_manager', 'camp_manager', 'accountant', 'data_entry', 'guardian'],
  },
  {
    id: 'users',
    labelAr: 'المستخدمون والأدوار (9)',
    labelEn: 'Users & 9 Roles',
    icon: UserCog,
    roles: ['super_admin'],
  },
  {
    id: 'camps',
    labelAr: 'إدارة المخيمات والأنشطة',
    labelEn: 'Camps & Activities',
    icon: Tent,
    roles: ['super_admin', 'camp_manager', 'data_entry'],
  },
  {
    id: 'verifications',
    labelAr: 'التحقق الذكي من الإيصالات',
    labelEn: 'Payment Verification',
    icon: FileSearch,
    roles: ['super_admin', 'accountant'],
  },
  {
    id: 'donations',
    labelAr: 'إدارة التبرعات',
    labelEn: 'Donations',
    icon: Wallet,
    roles: ['super_admin', 'accountant', 'initiative_manager'],
  },
  {
    id: 'initiatives',
    labelAr: 'إدارة المبادرات',
    labelEn: 'Initiatives',
    icon: FolderKanban,
    roles: ['super_admin', 'initiative_manager'],
  },
  {
    id: 'sponsorships',
    labelAr: 'إدارة الكفالات',
    labelEn: 'Sponsorships',
    icon: HeartHandshake,
    roles: ['super_admin', 'initiative_manager', 'accountant'],
  },
  {
    id: 'beneficiaries',
    labelAr: 'إدارة المستفيدين',
    labelEn: 'Beneficiaries',
    icon: Users,
    roles: ['super_admin', 'camp_manager', 'data_entry', 'guardian'],
  },
  {
    id: 'families',
    labelAr: 'إدارة الأسر',
    labelEn: 'Families',
    icon: Home,
    roles: ['super_admin', 'camp_manager', 'data_entry', 'guardian'],
  },
  {
    id: 'guardians',
    labelAr: 'إدارة الأوصياء',
    labelEn: 'Guardians',
    icon: ShieldCheck,
    roles: ['super_admin', 'camp_manager', 'data_entry', 'guardian'],
  },
  {
    id: 'guardian_requests',
    labelAr: 'طلبات أولياء الأمور',
    labelEn: 'Guardian Requests',
    icon: Mail,
    roles: ['super_admin', 'camp_manager', 'data_entry'],
  },
  {
    id: 'employees',
    labelAr: 'إدارة الموظفين',
    labelEn: 'Employees & Camp Staff',
    icon: UserCheck,
    roles: ['super_admin', 'camp_manager'],
  },
  {
    id: 'reports',
    labelAr: 'التقارير والتحليلات',
    labelEn: 'Reports & Analytics',
    icon: BarChart3,
    roles: ['super_admin', 'initiative_manager', 'camp_manager', 'accountant', 'data_entry'],
  },
  {
    id: 'news',
    labelAr: 'إدارة الأخبار',
    labelEn: 'News CMS',
    icon: Newspaper,
    roles: ['super_admin', 'initiative_manager'],
  },
  {
    id: 'volunteers',
    labelAr: 'طلبات التطوع',
    labelEn: 'Volunteers',
    icon: Users,
    roles: ['super_admin', 'initiative_manager', 'camp_manager', 'data_entry'],
  },
  {
    id: 'contacts',
    labelAr: 'رسائل التواصل',
    labelEn: 'Contact Inbox',
    icon: Mail,
    roles: ['super_admin', 'initiative_manager'],
  },
  {
    id: 'audit',
    labelAr: 'سجل التدقيق',
    labelEn: 'Audit Logs',
    icon: ShieldAlert,
    roles: ['super_admin', 'accountant'],
  },
  {
    id: 'aws',
    labelAr: 'إعدادات AWS والدفع',
    labelEn: 'AWS & Payment Config',
    icon: Cloud,
    roles: ['super_admin'],
  },
  {
    id: 'docs',
    labelAr: 'مخطط SQL / PHP 8',
    labelEn: 'MySQL & PHP Docs',
    icon: FileCode2,
    roles: ['super_admin', 'initiative_manager', 'camp_manager', 'accountant', 'data_entry'],
  },
];

export const AdminDashboardShell: React.FC = () => {
  const { lang, toggleLang, user, route, navigate, logout, notifications, unreadCount, apiFetch, refreshMe } =
    usePlatform();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleTabs = useMemo(() => {
    if (!user) return [];
    return ADMIN_TABS.filter((t) => t.roles.includes(user.role));
  }, [user]);

  const requestedTabId = useMemo(() => {
    const clean = route.replace(/^\/admin\/?/, '').split('/')[0].trim();
    return clean || 'overview';
  }, [route]);

  const selectTab = (tabId: string) => {
    navigate(tabId === 'overview' ? '/admin' : `/admin/${tabId}`);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4">
          <h1 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar' ? 'يتطلب الدخول مصادقة إدارية' : 'Administration Sign-In Required'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'ar'
              ? 'يرجى تسجيل الدخول بحساب مصرح له للوصول إلى لوحة الإدارة الداخلية.'
              : 'Please sign in with an authorized staff or guardian account to access the internal dashboard.'}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-5 py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'الموقع العام' : 'Public Site'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (visibleTabs.length === 0) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4">
          <h1 className="text-xl font-bold text-red-700">
            {lang === 'ar' ? 'غير مصرح بالدخول (403)' : 'Access Restricted (403)'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'ar'
              ? `حسابك الحالي (${user.role}) مخصص للبوابة العامة وليس للوحة الإدارة الداخلية.`
              : `Your account role (${user.role}) is scoped to the public portal rather than the internal admin dashboard.`}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/portal')}
              className="px-5 py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'حسابي الشخصي' : 'My Portal'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'الموقع العام' : 'Public Site'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isKnownTab = ADMIN_TABS.some((t) => t.id === requestedTabId);
  const allowedRequestedTab = visibleTabs.find((t) => t.id === requestedTabId);

  if (isKnownTab && !allowedRequestedTab) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4">
          <h1 className="text-xl font-bold text-red-700">
            {lang === 'ar' ? 'غير مصرح بالدخول (403)' : 'Access Restricted (403)'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'ar'
              ? `ليس لديك صلاحية للوصول إلى قسم (${requestedTabId}) بدورك الحالي (${user.role}).`
              : `Your current role (${user.role}) does not have permission to access the "${requestedTabId}" section.`}
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => selectTab('overview')}
              className="px-5 py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'العودة للوحة الرئيسية' : 'Back to Dashboard'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentTab = allowedRequestedTab || visibleTabs[0];

  const markReadAll = async () => {
    await apiFetch('/api/auth/notifications/read-all', { method: 'POST' });
    await refreshMe();
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#263445] flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 start-0 z-40 w-64 bg-[#1A2332] text-white flex flex-col transition-transform no-print ${
          sidebarOpen ? 'translate-x-0' : lang === 'ar' ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
          <BrandLogo
            label={lang === 'ar' ? 'إدارة البركة' : 'Al-Baraka Admin'}
            inverted
            onClick={() => selectTab('overview')}
          />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {visibleTabs.map((tab) => {
            const active = currentTab.id === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  selectTab(tab.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1A4F7A] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <tab.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{lang === 'ar' ? tab.labelAr : tab.labelEn}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1.5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>{lang === 'ar' ? 'العودة للموقع العام' : 'View Public Website'}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-300 hover:bg-red-500/15 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-bold text-[#1A2332] truncate">
              {lang === 'ar' ? 'نظام الإدارة الداخلي' : 'Internal Administration'} /{' '}
              <span className="text-[#1A4F7A]">
                {lang === 'ar' ? currentTab.labelAr : currentTab.labelEn}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#EAF2F8] text-[#1A4F7A] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-[#1A4F7A]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#E07B39] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-xl p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between border-b pb-2 text-xs font-bold">
                    <span>{lang === 'ar' ? 'الإشعارات' : 'Notifications'}</span>
                    {unreadCount > 0 && (
                      <button type="button" onClick={markReadAll} className="text-[#1A4F7A] hover:underline cursor-pointer">
                        {lang === 'ar' ? 'تحديد كمقروء' : 'Mark all read'}
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">
                        {lang === 'ar' ? 'لا توجد إشعارات' : 'No notifications'}
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div key={n.id} className="p-2 rounded-lg bg-[#F5F7FA] text-xs space-y-0.5">
                          <div className="font-bold text-[#1A2332]">{lang === 'ar' ? n.titleAr : n.titleEn}</div>
                          <div className="text-slate-600">{lang === 'ar' ? n.bodyAr : n.bodyEn}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/portal')}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <span className="max-w-[120px] truncate">{user.fullName}</span>
              <span className="text-[#1A4F7A]">({getRoleLabel(user.role, lang)})</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {currentTab.id === 'overview' && <AdminOverview onNavigateTab={selectTab} />}
          {(currentTab.id === 'users' ||
            currentTab.id === 'camps' ||
            currentTab.id === 'guardian_requests') && (
            <AdminUsersCamps section={currentTab.id as 'users' | 'camps' | 'guardian_requests'} />
          )}
          {currentTab.id === 'beneficiaries' && <AdminBeneficiaries />}
          {(currentTab.id === 'families' || currentTab.id === 'guardians') && (
            <AdminFamiliesGuardians section={currentTab.id} />
          )}
          {(currentTab.id === 'donations' || currentTab.id === 'verifications') && (
            <AdminDonationsVerifications section={currentTab.id} />
          )}
          {(currentTab.id === 'initiatives' ||
            currentTab.id === 'sponsorships' ||
            currentTab.id === 'employees') && (
            <AdminInitiativesSponsorships section={currentTab.id} />
          )}
          {(currentTab.id === 'reports' ||
            currentTab.id === 'news' ||
            currentTab.id === 'volunteers' ||
            currentTab.id === 'contacts' ||
            currentTab.id === 'audit' ||
            currentTab.id === 'aws' ||
            currentTab.id === 'docs') && <AdminOperationsReports section={currentTab.id} />}
        </main>
      </div>
    </div>
  );
};
