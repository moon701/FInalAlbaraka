import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';

export const ContactPage: React.FC = () => {
  const { lang } = usePlatform();
  const [category, setCategory] = useState('general');
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, senderName, senderEmail, senderPhone, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send message');
      } else {
        setSent(true);
        setMessage('');
      }
    } catch {
      setError(lang === 'ar' ? 'تعذر إرسال الرسالة.' : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold text-[#1A2332]">
          {lang === 'ar' ? 'تواصل معنا' : 'Contact Al-Baraka'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          {lang === 'ar'
            ? 'نرحب باستفساراتكم، مقترحاتكم، وطلبات الشراكة المؤسسية.'
            : 'We welcome your inquiries, suggestions, partnership proposals, and feedback.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="text-xl font-bold text-[#1A2332]">
                {lang === 'ar' ? 'تم استلام رسالتك بنجاح' : 'Message Received'}
              </h2>
              <p className="text-sm text-slate-600">
                {lang === 'ar'
                  ? 'تم حفظ رسالتك في نظام الإدارة وسيتولى الفريق المختص متابعتها.'
                  : 'Your message has been logged in our system for review by the relevant team.'}
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-4 py-2 rounded-lg bg-[#1A4F7A] text-white text-sm font-semibold cursor-pointer"
              >
                {lang === 'ar' ? 'إرسال رسالة أخرى' : 'Send Another Message'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'تصنيف الرسالة *' : 'Message Category *'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  <option value="general">{lang === 'ar' ? 'استفسار عام' : 'General Inquiry'}</option>
                  <option value="complaint">{lang === 'ar' ? 'شكوى' : 'Complaint'}</option>
                  <option value="suggestion">{lang === 'ar' ? 'اقتراح' : 'Suggestion'}</option>
                  <option value="partnership">{lang === 'ar' ? 'شراكة مؤسسية' : 'Partnership'}</option>
                  <option value="volunteer">{lang === 'ar' ? 'استفسار تطوع' : 'Volunteer Inquiry'}</option>
                  <option value="other">{lang === 'ar' ? 'أخرى' : 'Other'}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email *'}
                  </label>
                  <input
                    type="email"
                    required
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                </label>
                <input
                  type="tel"
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'نص الرسالة *' : 'Message *'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#1A4F7A] text-white font-bold text-sm hover:bg-[#1A2332] cursor-pointer"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جاري الإرسال...'
                    : 'Sending...'
                  : lang === 'ar'
                  ? 'إرسال الرسالة'
                  : 'Send Message'}
              </button>
            </form>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#1A2332]">
              {lang === 'ar' ? 'بيانات الاتصال المباشر' : 'Direct Contact Information'}
            </h2>
            <div className="space-y-3 text-sm text-[#263445]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#E07B39] shrink-0 mt-0.5" />
                <span>
                  {lang === 'ar'
                    ? 'مدينة البركة لرعاية الأيتام — القطاع الأوسط، فلسطين'
                    : 'Al-Baraka Orphan Care City — Central Governorate, Palestine'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-[#E07B39] shrink-0" />
                <span className="tabular-nums">+970-8-280-0000</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-[#E07B39] shrink-0" />
                <span>info@albaraka-care.org</span>
              </div>
            </div>
          </div>

          <div className="bg-[#EAF2F8] rounded-2xl border border-[#1A4F7A]/15 p-6 space-y-3">
            <div className="text-sm font-bold text-[#1A4F7A]">
              {lang === 'ar' ? 'موقع المقر الرئيسي (خريطة توضيحية)' : 'Campus Location Overview'}
            </div>
            <div className="h-44 rounded-xl bg-white border border-slate-200 flex flex-col items-center justify-center p-4 text-center space-y-1">
              <MapPin className="w-7 h-7 text-[#1A4F7A]" />
              <div className="text-sm font-bold text-[#1A2332]">
                {lang === 'ar' ? 'مجمع مدينة البركة التعليمي والطبي' : 'Al-Baraka Care & Education Campus'}
              </div>
              <div className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'ساعات العمل: الأحد – الخميس | 8:00 ص – 3:30 م'
                  : 'Visiting Hours: Sun – Thu | 08:00 AM – 03:30 PM'}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
