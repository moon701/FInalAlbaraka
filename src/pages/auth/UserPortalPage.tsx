import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Eye,
  HeartHandshake,
  LogOut,
  Receipt,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type {
  Donation,
  SponsorshipCase,
  SponsorshipPayment,
  VolunteerActivity,
  VolunteerApplication,
} from '../../types/platform.ts';
import { getRoleLabel } from '../../utils/roleLabels.ts';

interface DonationWithReceipt extends Donation {
  receiptCode?: string | null;
}

interface ReceiptStatusModal {
  donationReference: string;
  receiptCode: string | null;
  verificationStatus: string;
  reviewNotes: string;
  verifiedAt: string | null;
  ocrConfidence: number | null;
  ruleChecks: {
    amountMatches: boolean;
    referenceMatches: boolean;
    dateWithinTolerance: boolean;
    confidenceAboveThreshold: boolean;
    noDuplicateReference: boolean;
  } | null;
}

const STAFF_ROLES = new Set([
  'super_admin',
  'initiative_manager',
  'camp_manager',
  'accountant',
  'data_entry',
  'guardian',
]);

export const UserPortalPage: React.FC = () => {
  const { lang, user, notifications, unreadCount, apiFetch, refreshMe, logout, navigate } = usePlatform();
  const [myDonations, setMyDonations] = useState<DonationWithReceipt[]>([]);
  const [mySponsorships, setMySponsorships] = useState<SponsorshipCase[]>([]);
  const [mySponsorshipPayments, setMySponsorshipPayments] = useState<SponsorshipPayment[]>([]);
  const [myVolunteerApps, setMyVolunteerApps] = useState<VolunteerApplication[]>([]);
  const [myVolunteerActivities, setMyVolunteerActivities] = useState<VolunteerActivity[]>([]);
  const [receiptModal, setReceiptModal] = useState<ReceiptStatusModal | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [preferredLang, setPreferredLang] = useState<'ar' | 'en'>(user?.preferredLang || lang);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    setFullName(user.fullName);
    setPhone(user.phone);
    setPreferredLang(user.preferredLang);

    apiFetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        setMyDonations(d.myDonations || []);
        setMySponsorships(d.mySponsorships || []);
        setMySponsorshipPayments(d.mySponsorshipPayments || []);
        setMyVolunteerApps(d.myVolunteerApps || []);
        setMyVolunteerActivities(d.myVolunteerActivities || []);
      });
  }, [user, apiFetch, navigate]);

  if (!user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(false);
    const res = await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, phone, preferredLang }),
    });
    if (res.ok) {
      await refreshMe();
      setSavedMsg(true);
    }
  };

  const inspectReceipt = async (donationId: number) => {
    setReceiptError(null);
    const res = await apiFetch(`/api/auth/my-donations/${donationId}/receipt`);
    const data = await res.json();
    if (!res.ok) {
      setReceiptError(data.error || 'Unable to inspect receipt');
      return;
    }
    setReceiptModal(data);
  };

  const markRead = async (id: number) => {
    await apiFetch(`/api/auth/notifications/${id}/read`, { method: 'POST' });
    await refreshMe();
  };

  const markAllRead = async () => {
    await apiFetch('/api/auth/notifications/read-all', { method: 'POST' });
    await refreshMe();
  };

  const totalDonatedUsd = myDonations
    .filter((d) => d.verificationStatus === 'Approved')
    .reduce((sum, d) => sum + d.amount, 0);
  const pendingReceipts = myDonations.filter(
    (d) => d.verificationStatus !== 'Approved' && d.verificationStatus !== 'Rejected'
  ).length;
  const activeSponsorships = mySponsorships.filter((s) => s.status === 'active').length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#EAF2F8] text-[#1A4F7A] flex items-center justify-center">
            <UserIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#1A2332]">{user.fullName}</h1>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
              <span>{user.email}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#1A4F7A]">{getRoleLabel(user.role, lang)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {STAFF_ROLES.has(user.role) && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 rounded-xl bg-[#1A4F7A] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'فتح لوحة الإدارة' : 'Open Admin Dashboard'}
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Role-Specific Dashboard KPIs */}
      {user.role === 'donor' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'إجمالي التبرعات المعتمدة' : 'Approved Donations'}</div>
            <div className="text-2xl font-extrabold text-[#1A4F7A] mt-1">${totalDonatedUsd.toLocaleString()}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'إيصالات قيد المراجعة' : 'Receipts Pending Review'}</div>
            <div className="text-2xl font-extrabold text-[#E07B39] mt-1">{pendingReceipts}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'إجمالي التبرعات المسجلة' : 'Total Submissions'}</div>
              <div className="text-2xl font-extrabold text-[#1A2332] mt-1">{myDonations.length}</div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/donate')}
              className="px-3.5 py-2 rounded-xl bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'تبرع الآن' : 'Donate Now'}
            </button>
          </div>
        </div>
      )}

      {user.role === 'sponsor' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'الكفالات النشطة' : 'Active Sponsorships'}</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{activeSponsorships}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'الالتزام الشهري' : 'Monthly Commitment'}</div>
            <div className="text-2xl font-extrabold text-[#1A4F7A] mt-1">
              ${mySponsorships.reduce((s, c) => s + c.monthlyAmount, 0).toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'سجل الدفعات الشهرية' : 'Payment Records'}</div>
              <div className="text-2xl font-extrabold text-[#1A2332] mt-1">{mySponsorshipPayments.length}</div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sponsorship')}
              className="px-3.5 py-2 rounded-xl bg-[#1A4F7A] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'تصفح الحالات' : 'Browse Cases'}
            </button>
          </div>
        </div>
      )}

      {user.role === 'volunteer' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'طلبات التطوع' : 'My Applications'}</div>
            <div className="text-2xl font-extrabold text-[#1A4F7A] mt-1">{myVolunteerApps.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">{lang === 'ar' ? 'المهام والأنشطة الميدانية' : 'Field Activities'}</div>
            <div className="text-2xl font-extrabold text-[#E07B39] mt-1">{myVolunteerActivities.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'المبادرات النشطة' : 'Join New Mission'}</div>
              <div className="text-xs text-slate-600 mt-1">{lang === 'ar' ? 'تقديم طلب تطوع جديد' : 'Apply for upcoming shifts'}</div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/volunteer')}
              className="px-3.5 py-2 rounded-xl bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'تقديم طلب' : 'Apply'}
            </button>
          </div>
        </div>
      )}

      {/* SPONSOR DEDICATED VIEW: Anonymized Sponsored Children + Progress + Payment History */}
      {(user.role === 'sponsor' || mySponsorships.length > 0) && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#E07B39]" />
              <h2 className="text-lg font-bold text-[#1A2332]">
                {lang === 'ar' ? 'ملفات الأيتام المكفولين (بيانات مجهولة الهوية)' : 'Sponsored Children (Privacy-Protected Cases)'}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md">
              <ShieldCheck className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'حماية الخصوصية مفعلة' : 'Identity Protected'}
            </span>
          </div>

          {mySponsorships.length === 0 ? (
            <p className="text-sm text-slate-500">
              {lang === 'ar' ? 'لا توجد كفالات مرتبطة بهذا الحساب بعد.' : 'No sponsorships linked to this account yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mySponsorships.map((sp) => (
                <div key={sp.id} className="p-4 rounded-xl border border-slate-200 bg-[#F5F7FA]/50 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-[#1A4F7A]">{sp.caseCode}</span>
                    <span className="text-xs font-bold text-emerald-700">{sp.status}</span>
                  </div>
                  <div className="text-xs text-slate-700 font-semibold">
                    {lang === 'ar' ? sp.educationalLevelAr : sp.educationalLevelEn} · {sp.ageRange} ·{' '}
                    {lang === 'ar' ? sp.generalLocationAr : sp.generalLocationEn}
                  </div>
                  <p className="text-xs text-slate-600">{lang === 'ar' ? sp.publicSummaryAr : sp.publicSummaryEn}</p>
                  {(sp.progressNoteAr || sp.progressNoteEn) && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-[#1A2332]">
                      <span className="font-bold text-[#1A4F7A] block mb-0.5">
                        {lang === 'ar' ? 'تحديث التقدم الدراسي والرعائي:' : 'Progress Update:'}
                      </span>
                      {lang === 'ar' ? sp.progressNoteAr : sp.progressNoteEn}
                    </div>
                  )}
                  <div className="text-xs font-bold text-[#E07B39] tabular-nums">
                    ${sp.monthlyAmount} {sp.currency} / {lang === 'ar' ? 'شهريًا' : 'mo'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {mySponsorshipPayments.length > 0 && (
            <div className="pt-2 space-y-2">
              <h3 className="text-sm font-bold text-[#1A2332]">
                {lang === 'ar' ? 'سجل دفعات الكفالة الشهرية' : 'Sponsorship Payment History'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الشهر' : 'Billing Month'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'المبلغ' : 'Amount'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                      <th className="py-2 px-3 text-start">{lang === 'ar' ? 'تاريخ السداد' : 'Paid At'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {mySponsorshipPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-mono-num font-semibold">{p.billingMonth}</td>
                        <td className="py-2 px-3 font-bold">${p.amount}</td>
                        <td className="py-2 px-3 font-semibold text-emerald-700">{p.status}</td>
                        <td className="py-2 px-3 text-slate-500">{p.paidAt ? p.paidAt.slice(0, 10) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* VOLUNTEER DEDICATED VIEW: Applications + Field Schedule */}
      {(user.role === 'volunteer' || myVolunteerApps.length > 0) && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#E07B39]" />
              <h2 className="text-lg font-bold text-[#1A2332]">
                {lang === 'ar' ? 'مهام التطوع وطلباتي' : 'Volunteer Activities & Applications'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/volunteer')}
              className="px-4 py-1.5 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'تقديم طلب تطوع' : 'Submit Application'}
            </button>
          </div>

          {myVolunteerActivities.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myVolunteerActivities.map((act) => (
                <div key={act.id} className="p-4 rounded-xl border border-slate-200 bg-[#F5F7FA]/60 space-y-1 text-xs">
                  <div className="flex justify-between font-bold">
                    <span className="text-[#1A4F7A]">{act.scheduledDate}</span>
                    <span className="text-emerald-700">{act.status}</span>
                  </div>
                  <div className="text-sm font-bold text-[#1A2332]">{lang === 'ar' ? act.titleAr : act.titleEn}</div>
                  <div className="text-slate-600">{lang === 'ar' ? act.roleAr : act.roleEn} · {lang === 'ar' ? act.locationAr : act.locationEn}</div>
                </div>
              ))}
            </div>
          )}

          {myVolunteerApps.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#1A2332]">{lang === 'ar' ? 'طلبات التطوع المسجلة' : 'Submitted Applications'}</h3>
              {myVolunteerApps.map((va) => (
                <div key={va.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-2 text-sm">
                  <div>
                    <span className="font-mono-num font-bold text-[#1A4F7A]">{va.applicationCode}</span> ·{' '}
                    <span>{va.areasOfInterest}</span>
                    <span className="text-xs text-slate-500 block">{va.availability} · {va.generalLocation}</span>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-slate-100">{va.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* DONOR & SPONSOR DONATIONS + RECEIPT VERIFICATION TRACKING */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#1A4F7A]" />
            <h2 className="text-lg font-bold text-[#1A2332]">
              {lang === 'ar' ? 'سجل تبرعاتي ومتابعة الإيصالات' : 'My Donations & Receipt Status'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/donate')}
            className="px-4 py-1.5 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
          >
            {lang === 'ar' ? 'تبرع جديد' : 'New Donation'}
          </button>
        </div>

        {receiptError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{receiptError}</div>
        )}

        {myDonations.length === 0 ? (
          <p className="text-sm text-slate-500">
            {lang === 'ar' ? 'لم تقم بتسجيل تبرعات مرتبطة بهذا البريد بعد.' : 'No donations linked to this account yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المرجع' : 'Reference'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المبادرة' : 'Initiative'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'المبلغ' : 'Amount'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'حالة التحقق' : 'Verification'}</th>
                  <th className="py-2.5 px-3 text-start">{lang === 'ar' ? 'الإيصال' : 'Receipt'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {myDonations.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 px-3 font-mono-num font-semibold text-[#1A4F7A]">
                      {d.referenceNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      {lang === 'ar' ? d.initiativeTitleAr : d.initiativeTitleEn}
                    </td>
                    <td className="py-2.5 px-3 font-bold">
                      {d.amount} {d.currency}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">{d.paymentDate}</td>
                    <td className="py-2.5 px-3 font-semibold">{d.verificationStatus}</td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => inspectReceipt(d.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1A4F7A] hover:underline cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{d.receiptCode || (lang === 'ar' ? 'تفاصيل' : 'Details')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Notifications & Account Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#E07B39]" />
              <h2 className="text-lg font-bold text-[#1A2332]">
                {lang === 'ar' ? 'مركز الإشعارات' : 'Notification Center'} ({unreadCount})
              </h2>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-[#1A4F7A] hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              {lang === 'ar' ? 'لا توجد إشعارات حاليًا.' : 'No notifications yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border ${
                    n.isRead ? 'border-slate-200 bg-white' : 'border-[#1A4F7A]/30 bg-[#EAF2F8]/50'
                  } flex items-start justify-between gap-3`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#1A2332]">
                      {lang === 'ar' ? n.titleAr : n.titleEn}
                    </div>
                    <div className="text-xs text-slate-600">
                      {lang === 'ar' ? n.bodyAr : n.bodyEn}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(n.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                    </div>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="p-1.5 rounded-lg bg-white border border-slate-200 text-[#1A4F7A] hover:bg-[#1A4F7A] hover:text-white cursor-pointer"
                      title={lang === 'ar' ? 'تحديد كمقروء' : 'Mark read'}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#1A4F7A]" />
            <h2 className="text-lg font-bold text-[#1A2332]">
              {lang === 'ar' ? 'إعدادات الحساب' : 'Account Settings'}
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'الاسم الكامل' : 'Full Name'}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'اللغة المفضلة' : 'Preferred Language'}
              </label>
              <select
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value as 'ar' | 'en')}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>
            {savedMsg && (
              <p className="text-xs text-emerald-700 font-semibold">
                {lang === 'ar' ? 'تم حفظ التعديلات.' : 'Profile settings saved.'}
              </p>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-bold cursor-pointer"
            >
              {lang === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}
            </button>
          </form>
        </section>
      </div>

      {/* Receipt Verification Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-sm">
            <div className="flex justify-between items-center border-b pb-2">
              <div>
                <div className="font-mono-num text-xs font-bold text-[#1A4F7A]">{receiptModal.donationReference}</div>
                <h3 className="font-bold text-[#1A2332]">
                  {lang === 'ar' ? 'تفاصيل التحقق من الإيصال' : 'Receipt Verification Status'}
                </h3>
              </div>
              <button type="button" onClick={() => setReceiptModal(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#F5F7FA] rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'رمز الإيصال:' : 'Receipt Code:'}</span>
                <span className="font-mono-num font-bold">{receiptModal.receiptCode || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'الحالة:' : 'Status:'}</span>
                <span className="font-bold text-[#1A4F7A]">{receiptModal.verificationStatus}</span>
              </div>
              {receiptModal.ocrConfidence !== null && (
                <div className="flex justify-between">
                  <span className="text-slate-500">{lang === 'ar' ? 'ثقة التحقق الذكي:' : 'OCR Confidence:'}</span>
                  <span className="font-mono-num font-bold">{receiptModal.ocrConfidence}%</span>
                </div>
              )}
              {receiptModal.reviewNotes && (
                <div className="pt-1 border-t border-slate-200 text-slate-700">
                  <span className="font-semibold block">{lang === 'ar' ? 'ملاحظات المراجعة:' : 'Reviewer Notes:'}</span>
                  {receiptModal.reviewNotes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
