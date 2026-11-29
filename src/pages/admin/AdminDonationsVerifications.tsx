import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileSearch,
  Plus,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type {
  AwsConfigPublic,
  Donation,
  Initiative,
  PaymentVerification,
  VerificationStatus,
} from '../../types/platform.ts';
import { downloadCsv } from '../../utils/exportUtils.ts';

interface EnrichedVerification extends PaymentVerification {
  donation?: Donation;
  originalFilename: string;
  mimeType: string;
  signedReceiptUrl: string | null;
}

export const AdminDonationsVerifications: React.FC<{ section: 'donations' | 'verifications' }> = ({
  section,
}) => {
  const { lang, user, apiFetch } = usePlatform();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [verifications, setVerifications] = useState<EnrichedVerification[]>([]);
  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [awsConfig, setAwsConfig] = useState<AwsConfigPublic | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [activeReview, setActiveReview] = useState<EnrichedVerification | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showAddDonation, setShowAddDonation] = useState(false);
  const [donationForm, setDonationForm] = useState({
    donorName: '',
    donorEmail: '',
    donorPhone: '',
    initiativeId: '',
    donationType: 'one_time' as Donation['donationType'],
    amount: 100,
    currency: 'USD' as Donation['currency'],
    paymentMethod: 'Bank Transfer',
    transactionReference: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    verificationStatus: 'Approved' as 'Approved' | 'Pending',
    reviewNotes: '',
  });
  const [donationError, setDonationError] = useState<string | null>(null);

  const canRecordDonation = user?.role === 'accountant' || user?.role === 'super_admin';

  const load = async () => {
    if (section === 'donations') {
      const [r, initR] = await Promise.all([
        apiFetch('/api/admin/donations'),
        fetch('/api/public/initiatives').catch(() => null),
      ]);
      if (r.ok) {
        const d = await r.json();
        setDonations(d.donations || []);
      }
      if (initR && initR.ok) {
        const idata = await initR.json();
        setInitiatives(idata.initiatives || []);
      }
    } else {
      const r = await apiFetch('/api/admin/verifications');
      if (r.ok) {
        const d = await r.json();
        setVerifications(d.verifications || []);
        setAwsConfig(d.awsConfig || null);
      }
    }
  };

  useEffect(() => {
    load();
  }, [section]);

  const handleRecordDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setDonationError(null);
    setBusy(true);
    try {
      const res = await apiFetch('/api/admin/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...donationForm,
          initiativeId: donationForm.initiativeId ? Number(donationForm.initiativeId) : null,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setDonationError(d.error || 'Failed to record donation');
        return;
      }
      setShowAddDonation(false);
      setDonationForm({
        donorName: '',
        donorEmail: '',
        donorPhone: '',
        initiativeId: '',
        donationType: 'one_time',
        amount: 100,
        currency: 'USD',
        paymentMethod: 'Bank Transfer',
        transactionReference: '',
        paymentDate: new Date().toISOString().slice(0, 10),
        verificationStatus: 'Approved',
        reviewNotes: '',
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (id: number, status: VerificationStatus) => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await apiFetch(`/api/admin/verifications/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes: reviewNotes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Action failed');
        return;
      }
      setActiveReview(null);
      setReviewNotes('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleReprocess = async (id: number) => {
    setBusy(true);
    try {
      const res = await apiFetch(`/api/admin/verifications/${id}/reprocess`, { method: 'POST' });
      if (res.ok) {
        await load();
        if (activeReview && activeReview.id === id) {
          const updated = await res.json();
          setActiveReview({ ...activeReview, ...updated.verification });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  if (section === 'donations') {
    const filtered = donations.filter((d) => {
      if (statusFilter !== 'all' && d.verificationStatus !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          d.referenceNumber.toLowerCase().includes(q) ||
          d.donorName.toLowerCase().includes(q) ||
          d.transactionReference.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1A2332]">
              {lang === 'ar' ? 'سجل التبرعات المالية' : 'Donations Ledger'}
            </h2>
            {user?.role === 'initiative_manager' && (
              <p className="text-xs text-[#1A4F7A] mt-0.5">
                {lang === 'ar'
                  ? 'عرض مقيد: التبرعات المرتبطة بالمبادرات المسندة إليك فقط (للقراءة فقط).'
                  : 'Scoped view: showing donations linked strictly to your assigned initiatives (read-only).'}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  'albaraka_donations.csv',
                  filtered.map((d) => ({
                    Reference: d.referenceNumber,
                    Donor: d.donorName,
                    Initiative: d.initiativeTitleEn,
                    Amount: d.amount,
                    Currency: d.currency,
                    Method: d.paymentMethod,
                    TxRef: d.transactionReference,
                    Date: d.paymentDate,
                    Status: d.verificationStatus,
                  })),
                  true
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV / Excel
            </button>
            {canRecordDonation && (
              <button
                type="button"
                onClick={() => {
                  setDonationError(null);
                  setShowAddDonation(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E07B39] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {lang === 'ar' ? 'تسجيل معاملة مالية' : 'Record Financial Entry'}
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'بحث بالمرجع أو المتبرع أو رقم الحوالة...' : 'Search reference, donor, tx ref...'}
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
          >
            <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            <option value="Pending">Pending</option>
            <option value="Processing">Processing</option>
            <option value="Requires Manual Review">Requires Manual Review</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المرجع' : 'Donation ID'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المتبرع' : 'Donor'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المبادرة' : 'Initiative'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المبلغ' : 'Amount'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'مرجع الحوالة' : 'Tx Ref'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">{d.referenceNumber}</td>
                  <td className="py-2.5 px-3 font-semibold">{d.donorName}</td>
                  <td className="py-2.5 px-3 text-xs">{lang === 'ar' ? d.initiativeTitleAr : d.initiativeTitleEn}</td>
                  <td className="py-2.5 px-3 font-bold">{d.amount} {d.currency}</td>
                  <td className="py-2.5 px-3 font-mono-num text-xs">{d.transactionReference}</td>
                  <td className="py-2.5 px-3 text-xs text-slate-500">{d.paymentDate}</td>
                  <td className="py-2.5 px-3 text-xs font-bold">{d.verificationStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showAddDonation && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-[#1A2332]">
                  {lang === 'ar' ? 'تسجيل تبرع / معاملة مالية' : 'Record Financial Donation'}
                </h3>
                <button type="button" onClick={() => setShowAddDonation(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {donationError && (
                <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">{donationError}</div>
              )}
              <form onSubmit={handleRecordDonation} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <input
                  required
                  placeholder={lang === 'ar' ? 'اسم المتبرع / الجهة *' : 'Donor / Entity Name *'}
                  value={donationForm.donorName}
                  onChange={(e) => setDonationForm({ ...donationForm, donorName: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="email"
                  placeholder={lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                  value={donationForm.donorEmail}
                  onChange={(e) => setDonationForm({ ...donationForm, donorEmail: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  placeholder={lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
                  value={donationForm.donorPhone}
                  onChange={(e) => setDonationForm({ ...donationForm, donorPhone: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <select
                  value={donationForm.initiativeId}
                  onChange={(e) => setDonationForm({ ...donationForm, initiativeId: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">{lang === 'ar' ? 'صندوق التبرع العام' : 'General Humanitarian Fund'}</option>
                  {initiatives.map((init) => (
                    <option key={init.id} value={init.id}>
                      {lang === 'ar' ? init.titleAr : init.titleEn}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  placeholder={lang === 'ar' ? 'المبلغ *' : 'Amount *'}
                  value={donationForm.amount}
                  onChange={(e) => setDonationForm({ ...donationForm, amount: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <select
                  value={donationForm.currency}
                  onChange={(e) => setDonationForm({ ...donationForm, currency: e.target.value as Donation['currency'] })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="USD">USD</option>
                  <option value="ILS">ILS</option>
                  <option value="JOD">JOD</option>
                  <option value="EUR">EUR</option>
                </select>
                <input
                  required
                  placeholder={lang === 'ar' ? 'وسيلة الدفع *' : 'Payment Method *'}
                  value={donationForm.paymentMethod}
                  onChange={(e) => setDonationForm({ ...donationForm, paymentMethod: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  required
                  placeholder={lang === 'ar' ? 'مرجع الحوالة / الإيصال *' : 'Transaction Reference *'}
                  value={donationForm.transactionReference}
                  onChange={(e) => setDonationForm({ ...donationForm, transactionReference: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 font-mono-num"
                />
                <input
                  type="date"
                  value={donationForm.paymentDate}
                  onChange={(e) => setDonationForm({ ...donationForm, paymentDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <select
                  value={donationForm.verificationStatus}
                  onChange={(e) =>
                    setDonationForm({
                      ...donationForm,
                      verificationStatus: e.target.value as 'Approved' | 'Pending',
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="Approved">{lang === 'ar' ? 'معتمد (Approved)' : 'Approved'}</option>
                  <option value="Pending">{lang === 'ar' ? 'قيد الانتظار (Pending)' : 'Pending'}</option>
                </select>
                <input
                  placeholder={lang === 'ar' ? 'ملاحظات محاسبية' : 'Financial Notes'}
                  value={donationForm.reviewNotes}
                  onChange={(e) => setDonationForm({ ...donationForm, reviewNotes: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300"
                />
                <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDonation(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2 rounded-lg bg-[#1A4F7A] text-white font-bold cursor-pointer"
                  >
                    {lang === 'ar' ? 'حفظ المعاملة' : 'Save Entry'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 7.9 Payment Verification Dashboard
  const filteredV = verifications.filter((v) => {
    if (statusFilter !== 'all' && v.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        v.receiptCode.toLowerCase().includes(q) ||
        v.donorName.toLowerCase().includes(q) ||
        v.expectedReference.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#1A2332]">
            {lang === 'ar'
              ? 'لوحة التحقق الذكي من إيصالات الدفع'
              : 'Smart Payment Verification Dashboard'}
          </h2>
          <p className="text-xs text-slate-600">
            {lang === 'ar'
              ? 'تدقيق مالي متعدد القواعد (AWS S3 -> Lambda -> Textract) مع اعتماد إلزامي من المحاسب.'
              : 'Multi-rule OCR verification workflow (AWS S3 -> Lambda -> Textract) with mandatory accountant decision.'}
          </p>
        </div>

        {awsConfig && (
          <div className="px-3.5 py-2 rounded-xl bg-[#EAF2F8] border border-[#1A4F7A]/20 text-xs text-[#1A4F7A] flex items-center gap-2">
            <Cpu className="w-4 h-4 shrink-0" />
            <span className="font-semibold">
              {awsConfig.simulationMode
                ? lang === 'ar'
                  ? 'وضع المحاكاة الذكية (Simulation Mode — بيانات AWS غير مربوطة فعليًا)'
                  : 'Smart Verification Simulation Mode (Live AWS credentials not configured)'
                : `AWS Textract Live (${awsConfig.region})`}
            </span>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={lang === 'ar' ? 'بحث برمز الإيصال أو المتبرع أو المرجع...' : 'Search receipt ID, donor, reference...'}
          className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
        >
          <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
          <option value="Pending">Pending</option>
          <option value="Processing">Processing</option>
          <option value="Requires Manual Review">Requires Manual Review</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-start">
          <thead className="bg-[#F5F7FA] border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'رمز الإيصال' : 'Receipt ID'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المتبرع' : 'Donor'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المبلغ المتوقع / المستخرج' : 'Expected / Extracted'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'المرجع المتوقع / المستخرج' : 'Ref Match'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'ثقة OCR' : 'Confidence'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-3 text-start">{lang === 'ar' ? 'مراجعة' : 'Review'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {filteredV.map((v) => (
              <tr key={v.id} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-3 font-mono-num text-xs font-bold text-[#1A4F7A]">{v.receiptCode}</td>
                <td className="py-2.5 px-3 font-semibold">{v.donorName}</td>
                <td className="py-2.5 px-3 text-xs">
                  <span className="font-bold">{v.expectedAmount}</span> /{' '}
                  <span className={v.ruleChecks.amountMatches ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                    {v.extractedAmount ?? '—'}
                  </span>{' '}
                  {v.currency}
                </td>
                <td className="py-2.5 px-3 font-mono-num text-xs">
                  <span>{v.expectedReference}</span> /{' '}
                  <span className={v.ruleChecks.referenceMatches ? 'text-emerald-700' : 'text-red-600'}>
                    {v.extractedReference ?? '—'}
                  </span>
                </td>
                <td className="py-2.5 px-3 font-mono-num text-xs">{v.ocrConfidence.toFixed(1)}%</td>
                <td className="py-2.5 px-3 text-xs font-bold">{v.status}</td>
                <td className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setReviewNotes(v.reviewerNotes || '');
                      setActiveReview(v);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1A4F7A] text-white text-xs font-semibold hover:bg-[#1A2332] cursor-pointer"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تدقيق' : 'Inspect'}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detailed Receipt Review Screen Modal */}
      {activeReview && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs font-mono-num font-bold text-[#1A4F7A]">
                  {activeReview.receiptCode} · {activeReview.executionMode === 'simulation_mode' ? 'Simulation Mode' : 'AWS Textract'}
                </div>
                <h3 className="text-lg font-bold text-[#1A2332]">
                  {lang === 'ar' ? 'شاشة المراجعة التفصيلية للإيصال' : 'Detailed Receipt Verification Review'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveReview(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Signed Receipt Preview & Raw OCR Text */}
              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#1A2332]">
                    {lang === 'ar' ? 'معاينة المستند (رابط مؤقت آمن)' : 'Uploaded Document (Signed URL)'}
                  </h4>
                  {activeReview.signedReceiptUrl && (
                    <a
                      href={activeReview.signedReceiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1A4F7A] hover:underline"
                    >
                      <span>{lang === 'ar' ? 'فتح في نافذة' : 'Open'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F5F7FA] p-3 min-h-[200px] flex items-center justify-center overflow-hidden">
                  {activeReview.signedReceiptUrl && activeReview.mimeType.startsWith('image/') ? (
                    <img
                      src={activeReview.signedReceiptUrl}
                      alt={activeReview.originalFilename}
                      className="max-h-72 rounded-lg object-contain"
                    />
                  ) : (
                    <div className="text-center space-y-2 p-4">
                      <div className="text-xs font-semibold text-[#1A4F7A]">
                        {activeReview.originalFilename} ({activeReview.mimeType})
                      </div>
                      {activeReview.signedReceiptUrl && (
                        <a
                          href={activeReview.signedReceiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#1A2332]"
                        >
                          {lang === 'ar' ? 'معاينة الإيصال الموقع' : 'Preview Signed Receipt'}
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      {lang === 'ar' ? 'النص المستخرج (OCR):' : 'Extracted OCR Text:'}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReprocess(activeReview.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1A4F7A] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{lang === 'ar' ? 'إعادة التحليل' : 'Re-run OCR'}</span>
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-[#1A2332] text-slate-100 text-xs font-mono-num whitespace-pre-wrap leading-relaxed">
                    {activeReview.rawExtractedText}
                  </pre>
                </div>
              </div>

              {/* Right: Comparison Rules + Accountant Decision */}
              <div className="lg:col-span-6 space-y-4">
                <h4 className="text-sm font-bold text-[#1A2332]">
                  {lang === 'ar' ? 'مقارنة البيانات وقواعد التحقق' : 'Data Comparison & Validation Rules'}
                </h4>

                <div className="bg-[#F5F7FA] rounded-xl p-4 space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'ar' ? 'المبلغ المتوقع / المستخرج:' : 'Amount Expected / Extracted:'}</span>
                    <span className="font-bold">
                      {activeReview.expectedAmount} {activeReview.currency} / {activeReview.extractedAmount ?? '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'ar' ? 'المرجع المتوقع / المستخرج:' : 'Ref Expected / Extracted:'}</span>
                    <span className="font-mono-num font-bold">
                      {activeReview.expectedReference} / {activeReview.extractedReference ?? '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'ar' ? 'التاريخ المقدم / المستخرج:' : 'Date Submitted / Extracted:'}</span>
                    <span className="font-mono-num">
                      {activeReview.submittedDate} / {activeReview.extractedDate ?? '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{lang === 'ar' ? 'نسبة الثقة OCR:' : 'OCR Confidence:'}</span>
                    <span className="font-bold text-[#1A4F7A]">{activeReview.ocrConfidence}%</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  {[
                    { ok: activeReview.ruleChecks.amountMatches, labelAr: 'تطابق المبلغ المالي', labelEn: 'Amount matches expected value' },
                    { ok: activeReview.ruleChecks.referenceMatches, labelAr: 'تطابق رقم المرجع البنكي', labelEn: 'Transaction reference exact match' },
                    { ok: activeReview.ruleChecks.dateWithinTolerance, labelAr: 'تطابق تاريخ التحويل', labelEn: 'Date within allowed tolerance' },
                    { ok: activeReview.ruleChecks.confidenceAboveThreshold, labelAr: 'ثقة OCR تتجاوز الحد الأدنى', labelEn: 'OCR confidence above threshold' },
                    { ok: activeReview.ruleChecks.noDuplicateReference, labelAr: 'عدم تكرار رقم المرجع', labelEn: 'No duplicate transaction reference' },
                  ].map((rule, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-2 rounded-lg border ${
                        rule.ok ? 'border-emerald-200 bg-emerald-50/50 text-emerald-800' : 'border-amber-200 bg-amber-50/60 text-amber-800'
                      }`}
                    >
                      <span>{lang === 'ar' ? rule.labelAr : rule.labelEn}</span>
                      <span className="font-bold">{rule.ok ? 'PASS' : 'CHECK'}</span>
                    </div>
                  ))}
                </div>

                {actionError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                    {actionError}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    {lang === 'ar' ? 'ملاحظات المراجع المالي (تُحفظ في سجل التدقيق)' : 'Internal Review Note (Logged in Audit Trail)'}
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder={lang === 'ar' ? 'أدخل سبب الاعتماد أو الرفض أو طلب معلومات إضافية...' : 'Enter verification notes...'}
                    className="w-full p-3 text-sm rounded-xl border border-slate-300"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision(activeReview.id, 'Approved')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'اعتماد الإيصال' : 'Approve'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision(activeReview.id, 'Requires Manual Review')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'طلب معلومات' : 'Request Info'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision(activeReview.id, 'Rejected')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'رفض الإيصال' : 'Reject'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
