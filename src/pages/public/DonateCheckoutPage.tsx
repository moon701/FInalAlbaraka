import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Info, Upload } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import type { Initiative, PaymentMethodConfig } from '../../types/platform.ts';

export const DonateCheckoutPage: React.FC = () => {
  const { lang, user, donationIntent, navigate, setLastDonationRef, apiFetch } = usePlatform();

  const [initiatives, setInitiatives] = useState<Initiative[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>([]);

  const [donorName, setDonorName] = useState(user?.fullName || '');
  const [donorEmail, setDonorEmail] = useState(user?.email || '');
  const [donorPhone, setDonorPhone] = useState(user?.phone || '');
  const [donationType, setDonationType] = useState<'one_time' | 'sponsorship' | 'in_kind' | 'zakat'>(
    donationIntent.donationType || 'one_time'
  );
  const [initiativeId, setInitiativeId] = useState<string>(
    donationIntent.initiativeId ? String(donationIntent.initiativeId) : ''
  );
  const [amount, setAmount] = useState<string>(
    donationIntent.suggestedAmount ? String(donationIntent.suggestedAmount) : '100'
  );
  const [currency, setCurrency] = useState<'USD' | 'ILS' | 'JOD' | 'EUR'>('USD');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transactionReference, setTransactionReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/public/initiatives')
      .then((r) => r.json())
      .then((d) => setInitiatives((d.initiatives || []).filter((i: Initiative) => i.status === 'active')));

    fetch('/api/public/payment-methods')
      .then((r) => r.json())
      .then((d) => {
        const methods = d.paymentMethods || [];
        setPaymentMethods(methods);
        if (methods.length > 0 && !paymentMethod) {
          setPaymentMethod(lang === 'ar' ? methods[0].nameAr : methods[0].nameEn);
        }
      });
  }, [lang]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (file: File | null) => {
    setError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (!file) {
      setReceiptFile(null);
      return;
    }
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError(
        lang === 'ar'
          ? 'صيغة الإيصال غير مدعومة. الصيغ المسموحة: JPG, JPEG, PNG, PDF.'
          : 'Unsupported file type. Allowed formats: JPG, JPEG, PNG, PDF.'
      );
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError(lang === 'ar' ? 'الحد الأقصى لحجم الملف هو 8 ميجابايت.' : 'Max file size is 8 MB.');
      return;
    }
    setReceiptFile(file);
    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const selectedMethodObj = paymentMethods.find(
    (m) => m.nameAr === paymentMethod || m.nameEn === paymentMethod
  );
  const selectedInitObj = initiatives.find((i) => String(i.id) === initiativeId);

  const validateAndReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!donorName.trim() || !donorEmail.trim() || !donorPhone.trim()) {
      setError(lang === 'ar' ? 'يرجى تعبئة بيانات المتبرع كاملة.' : 'Please complete all donor details.');
      return;
    }
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError(lang === 'ar' ? 'يرجى إدخال مبلغ تبرع صحيح.' : 'Please enter a valid positive donation amount.');
      return;
    }
    if (!transactionReference.trim() || !paymentDate || !paymentMethod) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال وسيلة الدفع ورقم المرجع البنكي وتاريخ التحويل.'
          : 'Please enter payment method, transaction reference, and payment date.'
      );
      return;
    }
    if (!receiptFile) {
      setError(
        lang === 'ar'
          ? 'إرفاق صورة أو ملف PDF لإيصال الدفع إلزامي لبدء التحقق المالي.'
          : 'Uploading a payment receipt (JPG, PNG, or PDF) is required for verification.'
      );
      return;
    }
    setConfirmStep(true);
  };

  const handleFinalSubmit = async () => {
    if (!receiptFile) return;
    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('donorName', donorName.trim());
      formData.append('donorEmail', donorEmail.trim());
      formData.append('donorPhone', donorPhone.trim());
      formData.append('donationType', donationType);
      if (initiativeId) formData.append('initiativeId', initiativeId);
      formData.append('programSlug', donationIntent.programSlug || 'general');
      if (donationIntent.sponsorshipCaseId) {
        formData.append('sponsorshipCaseId', String(donationIntent.sponsorshipCaseId));
      }
      formData.append('amount', amount);
      formData.append('currency', currency);
      formData.append('paymentMethod', paymentMethod);
      formData.append('transactionReference', transactionReference.trim());
      formData.append('paymentDate', paymentDate);
      formData.append('receipt', receiptFile);

      const res = await apiFetch('/api/public/donations', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (lang === 'ar' ? 'فشل إرسال التبرع.' : 'Failed to submit donation.'));
        setConfirmStep(false);
        return;
      }
      setLastDonationRef(data.donation.referenceNumber);
      navigate('/donate/confirmation');
    } catch {
      setError(lang === 'ar' ? 'حدث خطأ أثناء الاتصال بالخادم.' : 'Network error submitting donation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold text-[#1A2332]">
          {lang === 'ar' ? 'إتمام التبرع ورفع الإيصال البنكي' : 'Donation Checkout & Receipt Submission'}
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl">
          {lang === 'ar'
            ? 'تعتمد المنصة حاليًا التحويل البنكي اليدوي مع إرفاق الإيصال؛ ولا يتم تأكيد التحويل المالي تلقائيًا قبل المراجعة المحاسبية.'
            : 'Contributions currently operate via manual bank/wallet transfer with receipt upload; funds remain Pending until verified by Finance.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={validateAndReview}
          className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#1A2332]">
              {lang === 'ar' ? '01. بيانات المتبرع' : '01. Donor Details'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-[#1A4F7A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email Address *'}
                </label>
                <input
                  type="email"
                  required
                  value={donorEmail}
                  onChange={(e) => setDonorEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-[#1A4F7A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'رقم الهاتف *' : 'Phone Number *'}
                </label>
                <input
                  type="tel"
                  required
                  value={donorPhone}
                  onChange={(e) => setDonorPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:border-[#1A4F7A]"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h2 className="text-lg font-bold text-[#1A2332]">
              {lang === 'ar' ? '02. تفاصيل التبرع والمبادرة' : '02. Contribution & Initiative'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'نوع التبرع *' : 'Donation Type *'}
                </label>
                <select
                  value={donationType}
                  onChange={(e) => setDonationType(e.target.value as typeof donationType)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  <option value="one_time">{lang === 'ar' ? 'تبرع لمرة واحدة' : 'One-Time Donation'}</option>
                  <option value="sponsorship">{lang === 'ar' ? 'كفالة يتيم' : 'Orphan Sponsorship'}</option>
                  <option value="zakat">{lang === 'ar' ? 'زكاة / صدقة جارية' : 'Zakat / Ongoing Charity'}</option>
                  <option value="in_kind">{lang === 'ar' ? 'تغطية دعم عيني' : 'In-Kind Contribution'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'المبادرة المستهدفة' : 'Selected Initiative'}
                </label>
                <select
                  value={initiativeId}
                  onChange={(e) => setInitiativeId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">{lang === 'ar' ? 'تبرع عام - مدينة البركة' : 'General Fund - Al-Baraka'}</option>
                  {initiatives.map((i) => (
                    <option key={i.id} value={String(i.id)}>
                      {lang === 'ar' ? i.titleAr : i.titleEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'المبلغ *' : 'Amount *'}
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'العملة *' : 'Currency *'}
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as typeof currency)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  <option value="USD">USD ($)</option>
                  <option value="ILS">ILS (₪)</option>
                  <option value="JOD">JOD (د.أ)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h2 className="text-lg font-bold text-[#1A2332]">
              {lang === 'ar' ? '03. بيانات التحويل وإيصال الدفع' : '03. Transfer Details & Receipt Upload'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'وسيلة الدفع المعتمدة *' : 'Payment Method *'}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  {paymentMethods.map((m) => {
                    const label = lang === 'ar' ? m.nameAr : m.nameEn;
                    return (
                      <option key={m.id} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
                {selectedMethodObj && (
                  <div className="mt-2 p-3 rounded-xl bg-[#EAF2F8] text-xs text-[#1A4F7A] space-y-1">
                    <div className="font-semibold">{selectedMethodObj.accountInfo}</div>
                    <div>
                      {lang === 'ar' ? selectedMethodObj.instructionsAr : selectedMethodObj.instructionsEn}
                    </div>
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'رقم المرجع البنكي / الحوالة *' : 'Transaction Reference *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BOP-884120"
                  value={transactionReference}
                  onChange={(e) => setTransactionReference(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'تاريخ التحويل *' : 'Payment Date *'}
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'ar'
                  ? 'إرفاق صورة أو ملف الإيصال (JPG, JPEG, PNG, PDF) *'
                  : 'Upload Payment Receipt (JPG, JPEG, PNG, PDF) *'}
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 hover:border-[#1A4F7A] bg-[#F5F7FA] cursor-pointer transition-colors">
                <Upload className="w-6 h-6 text-[#1A4F7A] mb-2" />
                <span className="text-sm font-semibold text-[#1A2332]">
                  {receiptFile
                    ? receiptFile.name
                    : lang === 'ar'
                    ? 'اضغط لاختيار ملف الإيصال'
                    : 'Click to choose receipt file'}
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  {lang === 'ar' ? 'الحد الأقصى 8 ميجابايت · تخزين خاص وآمن' : 'Max 8MB · Private encrypted vault storage'}
                </span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
              </label>

              {receiptFile && (
                <div className="mt-3 p-3 rounded-xl border border-slate-200 bg-white flex items-center gap-4">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Receipt Preview"
                      className="w-20 h-20 object-cover rounded-lg border border-slate-200"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-[#EAF2F8] flex items-center justify-center text-[#1A4F7A]">
                      <FileText className="w-7 h-7" />
                    </div>
                  )}
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-[#1A2332]">{receiptFile.name}</div>
                    <div className="text-slate-500 tabular-nums">
                      {(receiptFile.size / 1024).toFixed(1)} KB · {receiptFile.type}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#E07B39] text-white font-bold text-sm sm:text-base hover:bg-[#c8692c] transition-colors cursor-pointer"
          >
            {lang === 'ar' ? 'مراجعة وتأكيد التبرع' : 'Review & Confirm Donation'}
          </button>
        </form>

        {/* Summary Sidebar */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 space-y-5 sticky top-24">
          <h3 className="text-base font-bold text-[#1A2332]">
            {lang === 'ar' ? 'ملخص المساهمة' : 'Donation Summary'}
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{lang === 'ar' ? 'المبادرة:' : 'Initiative:'}</dt>
              <dd className="font-semibold text-[#1A2332] text-end">
                {selectedInitObj
                  ? lang === 'ar'
                    ? selectedInitObj.titleAr
                    : selectedInitObj.titleEn
                  : lang === 'ar'
                  ? 'تبرع عام - مدينة البركة'
                  : 'General Fund'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{lang === 'ar' ? 'المبلغ:' : 'Amount:'}</dt>
              <dd className="font-bold text-[#1A4F7A] tabular-nums">
                {Number(amount || 0).toLocaleString()} {currency}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{lang === 'ar' ? 'المرجع البنكي:' : 'Reference:'}</dt>
              <dd className="font-mono-num text-[#1A2332]">{transactionReference || '—'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">{lang === 'ar' ? 'الحالة المبدئية:' : 'Initial Status:'}</dt>
              <dd className="font-semibold text-amber-700">
                {lang === 'ar' ? 'قيد الانتظار (Pending)' : 'Pending Verification'}
              </dd>
            </div>
          </dl>
          <div className="p-3.5 rounded-xl bg-[#F5F7FA] text-xs text-slate-600 flex gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 text-[#1A4F7A] shrink-0 mt-0.5" />
            <span>
              {lang === 'ar'
                ? 'بعد الإرسال يدخل الإيصال إلى مرحلة التحقق الذكي ومراجعة المحاسب، وتصلك إشعارات فور الاعتماد.'
                : 'After submission, your receipt enters smart verification and accountant audit. You will be notified once finalized.'}
            </span>
          </div>
        </aside>
      </div>

      {/* Confirmation Modal Before Submission */}
      {confirmStep && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 p-6 space-y-5 shadow-xl">
            <div className="flex items-center gap-2.5 text-[#1A4F7A]">
              <CheckCircle2 className="w-6 h-6 text-[#E07B39]" />
              <h3 className="text-lg font-bold text-[#1A2332]">
                {lang === 'ar' ? 'تأكيد إرسال إيصال التبرع' : 'Confirm Donation Submission'}
              </h3>
            </div>
            <div className="bg-[#F5F7FA] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'المتبرع:' : 'Donor:'}</span>
                <span className="font-semibold">{donorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'المبلغ:' : 'Amount:'}</span>
                <span className="font-bold text-[#1A4F7A] tabular-nums">
                  {amount} {currency}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'رقم المرجع:' : 'Tx Reference:'}</span>
                <span className="font-mono-num">{transactionReference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'ar' ? 'الإيصال:' : 'Receipt:'}</span>
                <span className="truncate max-w-[180px]">{receiptFile?.name}</span>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmStep(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm cursor-pointer"
              >
                {lang === 'ar' ? 'تعديل' : 'Edit'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="px-5 py-2 rounded-lg bg-[#E07B39] text-white text-sm font-bold hover:bg-[#c8692c] disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جاري الرفع...'
                    : 'Submitting...'
                  : lang === 'ar'
                  ? 'تأكيد وإرسال'
                  : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
