import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  FileSearch,
  FolderKanban,
  HeartHandshake,
  Home,
  Send,
  ShieldCheck,
  Tent,
  UserCheck,
  UserCog,
  Users,
  XCircle,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type {
  AuditLog,
  Beneficiary,
  Camp,
  CampActivity,
  Family,
  GuardianRequest,
  PaymentVerification,
} from '../../types/platform.ts';
import { getRoleLabel } from '../../utils/roleLabels.ts';

interface DashboardPayload {
  scopedRole: string;
  stats: {
    totalBeneficiaries: number;
    totalFamilies: number;
    totalOrphans: number;
    totalGuardians: number;
    totalEmployees: number;
    totalUsers?: number;
    totalCamps?: number;
    campActivitiesCount?: number;
    pendingGuardianRequestsCount?: number;
    totalInitiatives: number;
    activeInitiatives: number;
    totalDonationsAmount: number;
    pendingDonationsCount: number;
    approvedDonationsCount: number;
    rejectedDonationsCount: number;
    activeSponsorshipsCount: number;
    pendingSponsorshipsCount: number;
  };
  monthlyTrends: Array<{ month: string; amount: number }>;
  initiativePerformance: Array<{
    id: number;
    titleAr: string;
    titleEn: string;
    targetAmount: number;
    collectedAmount: number;
    percent: number;
  }>;
  beneficiaryDistribution: Array<{ location: string; count: number }>;
  recentActivities: AuditLog[];
  pendingVerifications: PaymentVerification[];
  myFamily?: Family | null;
  myChildren?: Beneficiary[];
  myChildrenSponsorships?: Array<{
    caseCode: string;
    sponsorshipType: string;
    status: string;
    monthlyAmount: number;
    currency: string;
    startDate: string | null;
  }>;
  myRequests?: GuardianRequest[];
  assignedCamps?: Camp[];
  campActivities?: CampActivity[];
}

export const AdminOverview: React.FC<{ onNavigateTab: (tab: string) => void }> = ({
  onNavigateTab,
}) => {
  const { lang, apiFetch } = usePlatform();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Guardian request submission state
  const [reqType, setReqType] = useState<GuardianRequest['requestType']>('assistance');
  const [reqSubject, setReqSubject] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSuccess, setReqSuccess] = useState(false);

  const loadDashboard = () => {
    setLoading(true);
    apiFetch('/api/admin/dashboard')
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, [apiFetch]);

  const submitGuardianRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqSubmitting(true);
    setReqSuccess(false);
    try {
      const res = await apiFetch('/api/admin/guardian/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType: reqType, subject: reqSubject, details: reqDetails }),
      });
      if (res.ok) {
        setReqSubject('');
        setReqDetails('');
        setReqSuccess(true);
        loadDashboard();
      }
    } finally {
      setReqSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  // 1. GUARDIAN DASHBOARD
  if (data.scopedRole === 'guardian') {
    return (
      <div className="space-y-6">
        <div className="bg-[#EAF2F8] border border-[#1A4F7A]/20 rounded-xl p-5">
          <h2 className="text-lg font-bold text-[#1A2332]">
            {lang === 'ar'
              ? 'بوابة ولي الأمر — البيانات المصرح بها فقط'
              : 'Guardian Portal — Authorized Family Records Only'}
          </h2>
          <p className="text-xs text-[#263445] mt-1">
            {lang === 'ar'
              ? 'وفق سياسة حماية الخصوصية، يعرض هذا الحساب بيانات أسرتك والأطفال المرتبطين بك فقط مع إمكانية إرسال طلبات التحديث والدعم.'
              : 'Per privacy controls, this dashboard shows only your family, linked children, support status, and authorized update requests.'}
          </p>
        </div>

        {data.myFamily && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <div className="text-xs font-mono-num font-bold text-[#1A4F7A]">{data.myFamily.familyCode}</div>
            <h3 className="text-lg font-bold text-[#1A2332]">{data.myFamily.headName}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm pt-2">
              <div>
                <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'عدد الأفراد' : 'Family Size'}</span>
                <span className="font-bold tabular-nums">{data.myFamily.familySize}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'الأطفال' : 'Children'}</span>
                <span className="font-bold tabular-nums">{data.myFamily.childrenCount}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'المنطقة' : 'Location'}</span>
                <span className="font-bold">{data.myFamily.generalLocation}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">{lang === 'ar' ? 'المساعدات' : 'Assistance'}</span>
                <span className="font-semibold text-[#1A4F7A]">{data.myFamily.assistanceHistory}</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'الأبناء المشمولون بالرعاية' : 'Authorized Linked Children'}
            </h3>
            <div className="space-y-3">
              {(data.myChildren || []).map((child) => (
                <div key={child.id} className="p-4 rounded-xl border border-slate-200 space-y-1 text-sm">
                  <div className="font-mono-num text-xs font-bold text-[#1A4F7A]">{child.beneficiaryCode}</div>
                  <div className="font-bold text-[#1A2332]">{child.fullName}</div>
                  <div className="text-xs text-slate-500">
                    {child.educationalLevel} · {child.status}
                  </div>
                </div>
              ))}
            </div>

            {(data.myChildrenSponsorships || []).length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-bold text-slate-700">
                  {lang === 'ar' ? 'ملخص الكفالات المعتمدة للأبناء' : 'Children Sponsorship Summary'}
                </h4>
                {data.myChildrenSponsorships!.map((sp) => (
                  <div key={sp.caseCode} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#F5F7FA]">
                    <span className="font-mono-num font-bold text-[#1A4F7A]">{sp.caseCode} ({sp.sponsorshipType})</span>
                    <span className="font-semibold text-emerald-700">{sp.status} · ${sp.monthlyAmount}/mo</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'تقديم طلب تحديث بيانات أو مساعدة' : 'Submit Update or Assistance Request'}
            </h3>
            <form onSubmit={submitGuardianRequest} className="space-y-3 text-sm">
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as GuardianRequest['requestType'])}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
              >
                <option value="assistance">{lang === 'ar' ? 'طلب مساعدة أسرية' : 'Family Assistance Request'}</option>
                <option value="school_support">{lang === 'ar' ? 'دعم تعليمي ومدرسي' : 'School Support'}</option>
                <option value="medical_support">{lang === 'ar' ? 'دعم طبي وعلاجي' : 'Medical Support'}</option>
                <option value="profile_update">{lang === 'ar' ? 'تحديث بيانات الأسرة' : 'Family Profile Update'}</option>
              </select>
              <input
                required
                placeholder={lang === 'ar' ? 'عنوان الطلب *' : 'Request Subject *'}
                value={reqSubject}
                onChange={(e) => setReqSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <textarea
                required
                rows={3}
                placeholder={lang === 'ar' ? 'تفاصيل الطلب *' : 'Request Details *'}
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              {reqSuccess && (
                <div className="text-xs font-semibold text-emerald-700">
                  {lang === 'ar' ? 'تم إرسال طلبك بنجاح للمتابعة.' : 'Your request has been submitted for review.'}
                </div>
              )}
              <button
                type="submit"
                disabled={reqSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A4F7A] text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'إرسال الطلب' : 'Submit Request'}</span>
              </button>
            </form>

            {(data.myRequests || []).length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-bold text-slate-700">
                  {lang === 'ar' ? 'طلباتي السابقة' : 'My Submitted Requests'}
                </h4>
                {data.myRequests!.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-lg border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between font-bold">
                      <span>{r.subject}</span>
                      <span className="text-[#1A4F7A]">{r.status}</span>
                    </div>
                    {r.staffNotes && <div className="text-slate-500">{r.staffNotes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const s = data.stats;

  // Build role-tailored KPI cards
  let kpis: Array<{
    label: string;
    val: string | number;
    icon: React.ComponentType<{ className?: string }>;
    tab: string;
    color: string;
  }> = [];

  if (data.scopedRole === 'camp_manager') {
    kpis = [
      { label: lang === 'ar' ? 'المخيمات المخصصة' : 'Assigned Camps', val: s.totalCamps ?? 0, icon: Tent, tab: 'camps', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'مستفيدو المخيم' : 'Camp Beneficiaries', val: s.totalBeneficiaries, icon: Users, tab: 'beneficiaries', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأيتام في المخيم' : 'Camp Orphans', val: s.totalOrphans, icon: HeartHandshake, tab: 'beneficiaries', color: 'text-[#E07B39]' },
      { label: lang === 'ar' ? 'الأسر المسجلة' : 'Camp Families', val: s.totalFamilies, icon: Home, tab: 'families', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأوصياء' : 'Camp Guardians', val: s.totalGuardians, icon: ShieldCheck, tab: 'guardians', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'فريق المخيم' : 'Camp Staff', val: s.totalEmployees, icon: UserCheck, tab: 'employees', color: 'text-emerald-700' },
      { label: lang === 'ar' ? 'الأنشطة الميدانية' : 'Camp Activities', val: s.campActivitiesCount ?? 0, icon: Activity, tab: 'camps', color: 'text-[#1A4F7A]' },
    ];
  } else if (data.scopedRole === 'initiative_manager') {
    kpis = [
      { label: lang === 'ar' ? 'المبادرات المخصصة' : 'Assigned Initiatives', val: `${s.totalInitiatives} (${s.activeInitiatives})`, icon: FolderKanban, tab: 'initiatives', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'المستفيدون المستهدفون' : 'Reached Beneficiaries', val: s.totalBeneficiaries, icon: Users, tab: 'initiatives', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'تبرعات المبادرات المعتمدة' : 'Scoped Donations ($)', val: `$${s.totalDonationsAmount.toLocaleString()}`, icon: CheckCircle2, tab: 'donations', color: 'text-emerald-700' },
      { label: lang === 'ar' ? 'تبرعات قيد المراجعة' : 'Scoped Pending', val: s.pendingDonationsCount, icon: Clock, tab: 'donations', color: 'text-[#E07B39]' },
      { label: lang === 'ar' ? 'الكفالات النشطة' : 'Active Sponsorships', val: s.activeSponsorshipsCount, icon: HeartHandshake, tab: 'sponsorships', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'تقارير المبادرات' : 'Reports', val: 'CSV / PDF', icon: FileSearch, tab: 'reports', color: 'text-[#1A4F7A]' },
    ];
  } else if (data.scopedRole === 'accountant') {
    kpis = [
      { label: lang === 'ar' ? 'التبرعات المعتمدة' : 'Approved Donations', val: `$${s.totalDonationsAmount.toLocaleString()}`, icon: CheckCircle2, tab: 'donations', color: 'text-emerald-700' },
      { label: lang === 'ar' ? 'بانتظار التحقق' : 'Pending Verification', val: s.pendingDonationsCount, icon: Clock, tab: 'verifications', color: 'text-[#E07B39]' },
      { label: lang === 'ar' ? 'إيصالات معتمدة' : 'Approved Receipts', val: s.approvedDonationsCount, icon: CheckCircle2, tab: 'verifications', color: 'text-emerald-700' },
      { label: lang === 'ar' ? 'إيصالات مرفوضة' : 'Rejected Receipts', val: s.rejectedDonationsCount, icon: XCircle, tab: 'verifications', color: 'text-red-600' },
      { label: lang === 'ar' ? 'الكفالات النشطة' : 'Active Sponsorships', val: s.activeSponsorshipsCount, icon: HeartHandshake, tab: 'sponsorships', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'كفالات متاحة' : 'Open Sponsorships', val: s.pendingSponsorshipsCount, icon: FileSearch, tab: 'sponsorships', color: 'text-[#E07B39]' },
    ];
  } else if (data.scopedRole === 'data_entry') {
    kpis = [
      { label: lang === 'ar' ? 'إجمالي المستفيدين' : 'Beneficiaries', val: s.totalBeneficiaries, icon: Users, tab: 'beneficiaries', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأيتام المسجلين' : 'Registered Orphans', val: s.totalOrphans, icon: HeartHandshake, tab: 'beneficiaries', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأسر المسجلة' : 'Families', val: s.totalFamilies, icon: Home, tab: 'families', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأوصياء' : 'Guardians', val: s.totalGuardians, icon: ShieldCheck, tab: 'guardians', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'المخيمات النشطة' : 'Camps', val: s.totalCamps ?? 0, icon: Tent, tab: 'camps', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'طلبات الأوصياء المعلقة' : 'Pending Requests', val: s.pendingGuardianRequestsCount ?? 0, icon: Activity, tab: 'guardian_requests', color: 'text-[#E07B39]' },
    ];
  } else {
    // General Manager (super_admin) full view
    kpis = [
      { label: lang === 'ar' ? 'المستخدمون (9 أدوار)' : 'Platform Users', val: s.totalUsers ?? 0, icon: UserCog, tab: 'users', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'المخيمات' : 'Camps', val: s.totalCamps ?? 0, icon: Tent, tab: 'camps', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'إجمالي المستفيدين' : 'Beneficiaries', val: s.totalBeneficiaries, icon: Users, tab: 'beneficiaries', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأيتام المسجلين' : 'Registered Orphans', val: s.totalOrphans, icon: HeartHandshake, tab: 'beneficiaries', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأسر المسجلة' : 'Families', val: s.totalFamilies, icon: Home, tab: 'families', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الأوصياء' : 'Guardians', val: s.totalGuardians, icon: ShieldCheck, tab: 'guardians', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'الموظفون' : 'Employees', val: s.totalEmployees, icon: UserCheck, tab: 'employees', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'المبادرات (النشطة)' : 'Initiatives (Active)', val: `${s.totalInitiatives} (${s.activeInitiatives})`, icon: FolderKanban, tab: 'initiatives', color: 'text-[#1A4F7A]' },
      { label: lang === 'ar' ? 'التبرعات المعتمدة' : 'Approved Donations', val: `$${s.totalDonationsAmount.toLocaleString()}`, icon: CheckCircle2, tab: 'donations', color: 'text-emerald-700' },
      { label: lang === 'ar' ? 'بانتظار التحقق' : 'Pending Verification', val: s.pendingDonationsCount, icon: Clock, tab: 'verifications', color: 'text-[#E07B39]' },
      { label: lang === 'ar' ? 'المرفوضة' : 'Rejected Donations', val: s.rejectedDonationsCount, icon: XCircle, tab: 'verifications', color: 'text-red-600' },
      { label: lang === 'ar' ? 'الكفالات النشطة' : 'Active Sponsorships', val: s.activeSponsorshipsCount, icon: HeartHandshake, tab: 'sponsorships', color: 'text-[#1A4F7A]' },
    ];
  }

  const maxMonthly = Math.max(1, ...data.monthlyTrends.map((m) => m.amount));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-3">
        <div className="text-sm font-bold text-[#1A2332]">
          {lang === 'ar' ? 'لوحة عمل:' : 'Active Role Workspace:'}{' '}
          <span className="text-[#1A4F7A]">{getRoleLabel(data.scopedRole, lang)}</span>
        </div>
        <div className="text-xs text-slate-500">
          {data.scopedRole === 'camp_manager'
            ? lang === 'ar'
              ? 'البيانات مقيدة تلقائيًا بالمخيمات المخصصة لك فقط.'
              : 'All metrics and records are scoped strictly to your assigned camps.'
            : data.scopedRole === 'initiative_manager'
            ? lang === 'ar'
              ? 'البيانات مقيدة بالمبادرات المخصصة لإدارتك.'
              : 'Metrics and donations are scoped to your assigned initiatives.'
            : lang === 'ar'
            ? 'صلاحيات موثقة ومفحوصة على مستوى الخادم.'
            : 'Permissions enforced server-side per role policy.'}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {kpis.map((k, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onNavigateTab(k.tab)}
            className="bg-white rounded-xl border border-slate-200 p-4 text-start hover:border-[#1A4F7A]/50 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{k.label}</span>
              <k.icon className={`w-4 h-4 ${k.color}`} />
            </div>
            <div className={`text-2xl font-extrabold tabular-nums ${k.color}`}>{k.val}</div>
          </button>
        ))}
      </div>

      {/* Role-Specific Panels */}
      {data.scopedRole === 'camp_manager' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'المخيمات تحت إدارتك' : 'Your Assigned Camps'}
            </h3>
            <div className="space-y-2">
              {(data.assignedCamps || []).map((c) => (
                <div key={c.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono-num font-bold text-[#1A4F7A]">{c.campCode}</span> ·{' '}
                    <span className="font-bold">{lang === 'ar' ? c.nameAr : c.nameEn}</span>
                    <div className="text-slate-500 mt-0.5">{lang === 'ar' ? c.locationAr : c.locationEn}</div>
                  </div>
                  <span className="font-bold text-emerald-700">{lang === 'ar' ? `السعة ${c.capacity}` : `Cap ${c.capacity}`}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1A2332]">
                {lang === 'ar' ? 'أنشطة المخيم الأخيرة' : 'Recent Camp Activities'}
              </h3>
              <button type="button" onClick={() => onNavigateTab('camps')} className="text-xs font-semibold text-[#1A4F7A] hover:underline cursor-pointer">
                {lang === 'ar' ? 'إدارة الأنشطة' : 'Manage Activities'}
              </button>
            </div>
            <div className="space-y-2">
              {(data.campActivities || []).map((a) => (
                <div key={a.id} className="p-3 rounded-lg bg-[#F5F7FA] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#1A2332]">{lang === 'ar' ? a.titleAr : a.titleEn}</div>
                    <div className="text-slate-500 font-mono-num">{a.activityDate} · {a.participantsCount} participants</div>
                  </div>
                  <span className="font-bold text-[#1A4F7A]">{a.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Charts Row (Visible only when role has financial or initiative analytics) */}
      {(data.monthlyTrends.length > 0 || data.initiativePerformance.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {data.monthlyTrends.length > 0 && (
            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1A2332]">
                  {lang === 'ar' ? 'اتجاه التبرعات المعتمدة شهريًا' : 'Monthly Approved Donation Trends'}
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">USD</span>
              </div>
              <div className="space-y-3 pt-2">
                {data.monthlyTrends.map((m) => {
                  const w = Math.max(8, Math.round((m.amount / maxMonthly) * 100));
                  return (
                    <div key={m.month} className="space-y-1">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="font-mono-num text-slate-600">{m.month}</span>
                        <span className="font-bold text-[#1A4F7A]">${m.amount.toLocaleString()}</span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-[#EAF2F8] overflow-hidden">
                        <div className="h-full bg-[#1A4F7A] rounded-full" style={{ width: `${w}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-3 text-center text-xs tabular-nums">
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  <div className="font-bold text-emerald-700 text-base">{s.approvedDonationsCount}</div>
                  <div className="text-slate-500">{lang === 'ar' ? 'معتمد' : 'Approved'}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  <div className="font-bold text-[#E07B39] text-base">{s.pendingDonationsCount}</div>
                  <div className="text-slate-500">{lang === 'ar' ? 'معلق / مراجعة' : 'Pending'}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F7FA]">
                  <div className="font-bold text-red-600 text-base">{s.rejectedDonationsCount}</div>
                  <div className="text-slate-500">{lang === 'ar' ? 'مرفوض' : 'Rejected'}</div>
                </div>
              </div>
            </div>
          )}

          {data.initiativePerformance.length > 0 && (
            <div className={`${data.monthlyTrends.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12'} bg-white rounded-xl border border-slate-200 p-5 space-y-4`}>
              <h3 className="text-base font-bold text-[#1A2332]">
                {lang === 'ar' ? 'أداء المبادرات ونسبة التمويل' : 'Initiative Funding Performance'}
              </h3>
              <div className="space-y-3">
                {data.initiativePerformance.map((init) => (
                  <div key={init.id} className="space-y-1">
                    <div className="flex justify-between text-xs gap-2">
                      <span className="font-semibold text-[#263445] truncate">
                        {lang === 'ar' ? init.titleAr : init.titleEn}
                      </span>
                      <span className="font-mono-num text-[#1A4F7A] shrink-0 tabular-nums">
                        ${init.collectedAmount.toLocaleString()} / ${init.targetAmount.toLocaleString()} ({init.percent}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#EAF2F8] overflow-hidden">
                      <div className="h-full bg-[#E07B39] rounded-full" style={{ width: `${init.percent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {data.pendingVerifications.length > 0 && (
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1A2332]">
                {lang === 'ar' ? 'طابور التحقق من الإيصالات' : 'Pending Verification Queue'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('verifications')}
                className="text-xs font-semibold text-[#1A4F7A] hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'مراجعة الكل' : 'Review All'}
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {data.pendingVerifications.map((v) => (
                <div
                  key={v.id}
                  onClick={() => onNavigateTab('verifications')}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 px-2 rounded cursor-pointer"
                >
                  <div>
                    <div className="font-mono-num font-bold text-[#1A4F7A]">{v.receiptCode}</div>
                    <div className="text-slate-600">{v.donorName}</div>
                  </div>
                  <div className="text-end tabular-nums">
                    <div className="font-bold text-[#1A2332]">
                      {v.expectedAmount} {v.currency}
                    </div>
                    <div className="text-[#E07B39] font-semibold">{v.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.beneficiaryDistribution.length > 0 && (
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'توزيع المستفيدين' : 'Beneficiary Distribution'}
            </h3>
            <div className="space-y-2.5">
              {data.beneficiaryDistribution.map((d) => (
                <div key={d.location} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">{d.location}</span>
                  <span className="font-bold text-[#1A4F7A] tabular-nums">{d.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={`${data.pendingVerifications.length > 0 ? 'lg:col-span-4' : data.beneficiaryDistribution.length > 0 ? 'lg:col-span-9' : 'lg:col-span-12'} bg-white rounded-xl border border-slate-200 p-5 space-y-3`}>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#1A4F7A]" />
            <h3 className="text-base font-bold text-[#1A2332]">
              {lang === 'ar' ? 'أحدث الأنشطة' : 'Recent Audit Activities'}
            </h3>
          </div>
          <div className="space-y-2.5 max-h-60 overflow-y-auto">
            {data.recentActivities.map((log) => (
              <div key={log.id} className="text-xs border-b border-slate-100 pb-2">
                <div className="font-semibold text-[#1A2332]">
                  {log.action} · <span className="text-[#1A4F7A]">{log.actorName}</span>
                </div>
                <div className="text-slate-500 mt-0.5">{log.details}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
