import React, { useEffect, useState } from 'react';
import { CheckCircle, Clock, Search } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';

interface ConfirmationRecord {
  referenceNumber: string;
  donorName: string;
  initiativeTitleAr: string;
  initiativeTitleEn: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  verificationStatus: string;
  receiptCode: string;
  createdAt: string;
}

export const DonationConfirmationPage: React.FC = () => {
  const { lang, lastDonationRef, navigate } = usePlatform();
  const [lookupRef, setLookupRef] = useState(lastDonationRef || '');
  const [record, setRecord] = useState<ConfirmationRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchRef = async (ref: string) => {
    if (!ref.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/donations/confirmation/${encodeURIComponent(ref.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setRecord(null);
        setError(data.error || (lang === 'ar' ? 'لم يتم العثور على المرجع.' : 'Reference not found.'));
      } else {
        setRecord(data.donation);
      }
    } catch {
      setError(lang === 'ar' ? 'تعذر تحميل بيانات التأكيد.' : 'Failed to load confirmation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (lastDonationRef) {
      fetchRef(lastDonationRef);
    }
  }, [lastDonationRef]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      {record && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-8 h-8 text-emerald-600 shrink-0" />
            <div>
              <h1 className="text-2xl font-extrabold text-[#1A2332]">
                {lang === 'ar'
                  ? 'تم استلام طلب التبرع والإيصال بنجاح'
                  : 'Donation & Receipt Submitted Successfully'}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {lang === 'ar'
                  ? 'حالة الطلب المبدئية هي قيد الانتظار لحين استكمال التحقق الآلي والمراجعة المحاسبية.'
                  : 'Your contribution starts in Pending status until automated verification and accountant review complete.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F5F7FA] p-5 rounded-xl text-sm">
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'رقم مرجع التبرع' : 'Donation Reference'}</div>
              <div className="font-mono-num font-bold text-[#1A4F7A] mt-0.5">{record.referenceNumber}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'رمز الإيصال' : 'Receipt Code'}</div>
              <div className="font-mono-num font-bold text-[#1A2332] mt-0.5">{record.receiptCode}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'اسم المتبرع' : 'Donor Name'}</div>
              <div className="font-semibold text-[#1A2332] mt-0.5">{record.donorName}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'المبادرة' : 'Initiative'}</div>
              <div className="font-semibold text-[#1A2332] mt-0.5">
                {lang === 'ar' ? record.initiativeTitleAr : record.initiativeTitleEn}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'المبلغ المرسل' : 'Submitted Amount'}</div>
              <div className="font-bold text-[#E07B39] tabular-nums mt-0.5">
                {record.amount.toLocaleString()} {record.currency}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'حالة الإيصال الحالية' : 'Receipt Status'}</div>
              <div className="inline-flex items-center gap-1.5 font-bold text-amber-700 mt-0.5">
                <Clock className="w-4 h-4" />
                <span>{record.verificationStatus}</span>
              </div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs text-slate-500">{lang === 'ar' ? 'تاريخ التقديم' : 'Submission Date'}</div>
              <div className="font-mono-num text-xs text-[#263445] mt-0.5">
                {new Date(record.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#EAF2F8] text-xs sm:text-sm text-[#1A4F7A] space-y-1.5">
            <div className="font-bold">
              {lang === 'ar' ? 'مراحل التحقق المتوقعة:' : 'Expected Verification Process:'}
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[#263445]">
              <li>
                {lang === 'ar'
                  ? 'حفظ الإيصال في المخزن الخاص وتحليل بياناته (المبلغ، رقم المرجع، التاريخ).'
                  : 'Private receipt archival and structured extraction of amount, reference, and date.'}
              </li>
              <li>
                {lang === 'ar'
                  ? 'تدقيق المحاسب المالي ومطابقة الحوالة مع كشف الحساب البنكي.'
                  : 'Accountant financial review comparing extracted values with bank transfer statements.'}
              </li>
              <li>
                {lang === 'ar'
                  ? 'اعتماد التبرع وتحديث رصيد المبادرة وإرسال إشعار لحساب المتبرع.'
                  : 'Final approval updating initiative totals and issuing donor notification.'}
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/initiatives')}
              className="px-5 py-2.5 rounded-xl bg-[#1A4F7A] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'العودة للمبادرات' : 'Back to Initiatives'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold cursor-pointer"
            >
              {lang === 'ar' ? 'الصفحة الرئيسية' : 'Home Page'}
            </button>
          </div>
        </div>
      )}

      {/* Reference Lookup Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#1A2332]">
          {lang === 'ar' ? 'متابعة حالة تبرع برقم المرجع' : 'Track Donation Status by Reference'}
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchRef(lookupRef);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={lookupRef}
            onChange={(e) => setLookupRef(e.target.value)}
            placeholder="DON-2026-1001"
            className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-slate-300 font-mono-num"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1A4F7A] text-white text-sm font-semibold cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تحقق' : 'Check'}</span>
          </button>
        </form>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
};
