import React, { useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';

export const VolunteerPage: React.FC = () => {
  const { lang, user, apiFetch } = usePlatform();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [age, setAge] = useState('22');
  const [generalLocation, setGeneralLocation] = useState('');
  const [skills, setSkills] = useState('');
  const [areasOfInterest, setAreasOfInterest] = useState('التعليم والدعم الدراسي');
  const [previousExperience, setPreviousExperience] = useState('');
  const [availability, setAvailability] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackResult, setTrackResult] = useState<{
    applicationCode: string;
    fullName: string;
    areasOfInterest: string;
    status: string;
    createdAt: string;
  } | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch('/api/public/volunteers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          age: Number(age),
          generalLocation,
          skills,
          areasOfInterest,
          previousExperience,
          availability,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Submission failed');
      } else {
        setSubmittedCode(data.applicationCode);
        setTrackCode(data.applicationCode);
        setTrackEmail(email);
      }
    } catch {
      setError(lang === 'ar' ? 'تعذر إرسال الطلب.' : 'Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    try {
      const res = await fetch(
        `/api/public/volunteers/status?code=${encodeURIComponent(trackCode)}&email=${encodeURIComponent(trackEmail)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setTrackError(data.error || 'Not found');
      } else {
        setTrackResult(data);
      }
    } catch {
      setTrackError(lang === 'ar' ? 'حدث خطأ أثناء الاستعلام.' : 'Lookup failed.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-3xl font-extrabold text-[#1A2332]">
          {lang === 'ar' ? 'انضم إلى فريق المتطوعين' : 'Volunteer Registration'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          {lang === 'ar'
            ? 'ساهم بوقتك ومهاراتك في دعم الأيتام، الأنشطة التعليمية، والحملات الإغاثية الميدانية.'
            : 'Contribute your skills and time to support orphan education, psychosocial activities, and relief distribution.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          {submittedCode ? (
            <div className="space-y-4 py-6 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="text-xl font-bold text-[#1A2332]">
                {lang === 'ar' ? 'تم استلام طلب التطوع بنجاح' : 'Volunteer Application Submitted'}
              </h2>
              <p className="text-sm text-slate-600">
                {lang === 'ar' ? 'رقم متابعة الطلب الخاص بك:' : 'Your Application Tracking Code:'}
              </p>
              <div className="inline-block px-4 py-2 rounded-xl bg-[#EAF2F8] font-mono-num font-bold text-lg text-[#1A4F7A]">
                {submittedCode}
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setSubmittedCode(null)}
                  className="text-sm font-semibold text-[#1A4F7A] underline cursor-pointer"
                >
                  {lang === 'ar' ? 'تقديم طلب آخر' : 'Submit Another Application'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'رقم الهاتف *' : 'Phone *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'العمر *' : 'Age *'}
                  </label>
                  <input
                    type="number"
                    min="16"
                    max="85"
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'المنطقة العامة *' : 'General Location *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={generalLocation}
                    onChange={(e) => setGeneralLocation(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'مجال الاهتمام التطوعي *' : 'Area of Interest *'}
                  </label>
                  <select
                    value={areasOfInterest}
                    onChange={(e) => setAreasOfInterest(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="التعليم والدعم الدراسي">
                      {lang === 'ar' ? 'التعليم والدعم الدراسي' : 'Education & Tutoring'}
                    </option>
                    <option value="الإغاثة الميدانية والتوزيع">
                      {lang === 'ar' ? 'الإغاثة الميدانية والتوزيع' : 'Field Relief & Logistics'}
                    </option>
                    <option value="الدعم النفسي والاجتماعي">
                      {lang === 'ar' ? 'الدعم النفسي والاجتماعي' : 'Psychosocial Support'}
                    </option>
                    <option value="الإعلام والتقنية">
                      {lang === 'ar' ? 'الإعلام والتقنية' : 'Media & Technology'}
                    </option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'المهارات *' : 'Skills *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: التدريس، التنظيم، الإسعاف الأولي...' : 'e.g. Teaching, Logistics, First Aid'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'أوقات التفرغ المتاحة *' : 'Availability *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    placeholder={lang === 'ar' ? 'مثال: يومان أسبوعيًا صباحًا' : 'e.g. Weekdays 9AM - 1PM'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'الخبرات السابقة' : 'Previous Experience'}
                  </label>
                  <textarea
                    rows={3}
                    value={previousExperience}
                    onChange={(e) => setPreviousExperience(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'ar' ? 'ملاحظات إضافية' : 'Additional Notes'}
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#E07B39] text-white font-bold text-sm hover:bg-[#c8692c] disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? lang === 'ar'
                    ? 'جاري إرسال الطلب...'
                    : 'Submitting...'
                  : lang === 'ar'
                  ? 'إرسال طلب التطوع'
                  : 'Submit Volunteer Application'}
              </button>
            </form>
          )}
        </div>

        {/* Status Tracker */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#1A2332]">
            {lang === 'ar' ? 'متابعة حالة طلب التطوع' : 'Track Application Status'}
          </h2>
          <form onSubmit={handleTrack} className="space-y-3">
            <input
              type="text"
              required
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="VOL-2026-001"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 font-mono-num"
            />
            <input
              type="email"
              required
              value={trackEmail}
              onChange={(e) => setTrackEmail(e.target.value)}
              placeholder={lang === 'ar' ? 'البريد الإلكتروني المسجل' : 'Registered Email'}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#1A4F7A] text-white text-sm font-semibold cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>{lang === 'ar' ? 'استعلام عن الحالة' : 'Check Status'}</span>
            </button>
          </form>

          {trackError && <p className="text-xs text-red-600">{trackError}</p>}
          {trackResult && (
            <div className="p-4 rounded-xl bg-[#F5F7FA] space-y-1.5 text-xs">
              <div className="font-mono-num font-bold text-[#1A4F7A]">{trackResult.applicationCode}</div>
              <div className="font-semibold text-[#1A2332]">{trackResult.fullName}</div>
              <div className="text-slate-600">{trackResult.areasOfInterest}</div>
              <div className="pt-1 font-bold text-emerald-700">
                {lang === 'ar' ? 'الحالة:' : 'Status:'} {trackResult.status}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
