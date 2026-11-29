import React, { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, UserPlus } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';

const STAFF_ROLES = new Set([
  'super_admin',
  'initiative_manager',
  'camp_manager',
  'accountant',
  'data_entry',
  'guardian',
]);

export const AuthPages: React.FC<{ mode: 'login' | 'register' | 'forgot' }> = ({ mode }) => {
  const { lang, navigate, setAuthSession } = usePlatform();

  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [accountType, setAccountType] = useState<'donor' | 'sponsor' | 'volunteer'>('donor');
  const [seedDemoRoles, setSeedDemoRoles] = useState(true);

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d) => {
        setAdminClaimed(Boolean(d.adminClaimed));
        setHasEnvPasscode(Boolean(d.hasEnvPasscode));
      })
      .catch(() => setAdminClaimed(true));
  }, []);

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName || 'أمل إسماعيل (المدير العام)',
          email: email || 'director@albaraka.org',
          password,
          bootstrapPasscode: hasEnvPasscode ? bootstrapPasscode : undefined,
          seedDemoRoles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to initialize admin');
        return;
      }
      setAuthSession(data.token, data.user);
      navigate('/admin');
    } catch {
      setError(lang === 'ar' ? 'تعذر الاتصال بالخادم.' : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }
      setAuthSession(data.token, data.user);
      if (STAFF_ROLES.has(data.user.role)) {
        navigate('/admin');
      } else {
        navigate('/portal');
      }
    } catch {
      setError(lang === 'ar' ? 'تعذر تسجيل الدخول.' : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone, password, accountType }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        return;
      }
      setAuthSession(data.token, data.user);
      navigate('/portal');
    } catch {
      setError(lang === 'ar' ? 'تعذر إنشاء الحساب.' : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfoMessage(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setInfoMessage(data.message);
    } catch {
      setError(lang === 'ar' ? 'تعذر إرسال الطلب.' : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Reset failed');
        return;
      }
      setInfoMessage(data.message);
      setTimeout(() => navigate('/login'), 1200);
    } catch {
      setError(lang === 'ar' ? 'تعذر إعادة تعيين كلمة المرور.' : 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  const academicEmails = [
    { role: lang === 'ar' ? 'المدير العام' : 'General Mgr', email: 'director@albaraka.org' },
    { role: lang === 'ar' ? 'مدير المبادرات' : 'Initiative Mgr', email: 'initiatives@albaraka.org' },
    { role: lang === 'ar' ? 'مدير المخيم' : 'Camp Mgr', email: 'campmanager@albaraka.org' },
    { role: lang === 'ar' ? 'المحاسب المالي' : 'Accountant', email: 'finance@albaraka.org' },
    { role: lang === 'ar' ? 'مدخل البيانات' : 'Data Entry', email: 'records@albaraka.org' },
    { role: lang === 'ar' ? 'ولي الأمر' : 'Guardian', email: 'guardian@albaraka.org' },
    { role: lang === 'ar' ? 'متبرع' : 'Donor', email: 'donor@albaraka.org' },
    { role: lang === 'ar' ? 'كفيل' : 'Sponsor', email: 'sponsor@albaraka.org' },
    { role: lang === 'ar' ? 'متطوع' : 'Volunteer', email: 'volunteer@albaraka.org' },
  ];

  // First-Run Super Admin Claim UI when admin is not yet configured
  if (mode === 'login' && adminClaimed === false) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-center gap-3 text-[#1A4F7A]">
            <ShieldCheck className="w-7 h-7 text-[#E07B39]" />
            <div>
              <h1 className="text-xl font-extrabold text-[#1A2332]">
                {lang === 'ar'
                  ? 'التهيئة الأولى لحساب المدير العام'
                  : 'First-Run Super Administrator Setup'}
              </h1>
              <p className="text-xs text-slate-500">
                {lang === 'ar'
                  ? 'قم بتعيين كلمة المرور الأولية لتأمين لوحة الإدارة وتفعيل حسابات التقييم الأكاديمي.'
                  : 'Set your initial password to claim the Super Administrator account and initialize workspace roles.'}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleBootstrapAdmin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'اسم المدير العام' : 'Administrator Name'}
              </label>
              <input
                type="text"
                required
                value={fullName || (lang === 'ar' ? 'أمل إسماعيل (المدير العام)' : 'Amaal Ismail (Director)')}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'البريد الإلكتروني الإداري' : 'Administrator Email'}
              </label>
              <input
                type="email"
                required
                value={email || 'director@albaraka.org'}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'ar' ? 'كلمة المرور الجديدة (6 أحرف على الأقل) *' : 'New Password (min 6 chars) *'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
            </div>

            {hasEnvPasscode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'رمز التهيئة الأولية (ADMIN_BOOTSTRAP_PASSCODE) *' : 'Admin Bootstrap Passcode *'}
                </label>
                <input
                  type="password"
                  required
                  value={bootstrapPasscode}
                  onChange={(e) => setBootstrapPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                />
              </div>
            )}

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#EAF2F8] text-xs text-[#1A2332] cursor-pointer">
              <input
                type="checkbox"
                checked={seedDemoRoles}
                onChange={(e) => setSeedDemoRoles(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {lang === 'ar'
                  ? 'إنشاء حسابات الأدوار التسعة للتقييم الأكاديمي (مدير المبادرات، مدير المخيم، المحاسب، مدخل البيانات، ولي الأمر، المتبرع، الكفيل، المتطوع) بنفس كلمة المرور المختارة أعلاه.'
                  : 'Also initialize all 9 academic evaluation role accounts (Initiative Manager, Camp Manager, Accountant, Data Entry, Guardian, Donor, Sponsor, Volunteer) using the password you choose above.'}
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#1A4F7A] text-white font-bold text-sm hover:bg-[#1A2332] cursor-pointer"
            >
              {loading
                ? lang === 'ar'
                  ? 'جاري التفعيل...'
                  : 'Initializing...'
                : lang === 'ar'
                ? 'تفعيل الحساب والدخول للوحة الإدارة'
                : 'Claim Admin & Enter Dashboard'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-500">
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="text-[#1A4F7A] font-semibold hover:underline cursor-pointer"
            >
              {lang === 'ar' ? 'أو سجّل كمتبرع / كفيل / متطوع' : 'Or register as Donor / Sponsor / Volunteer'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
        {mode === 'login' && (
          <>
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold text-[#1A2332]">
                {lang === 'ar' ? 'تسجيل الدخول إلى المنصة' : 'Sign In to Al-Baraka'}
              </h1>
              <p className="text-sm text-slate-600">
                {lang === 'ar'
                  ? 'بوابة موحدة للمتبرعين والكفلاء وفريق الإدارة والأوصياء.'
                  : 'Unified sign-in for donors, sponsors, volunteers, guardians, and staff.'}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}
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
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate('/forgot-password')}
                  className="text-xs font-semibold text-[#1A4F7A] hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#1A4F7A] text-white font-bold text-sm hover:bg-[#1A2332] cursor-pointer"
              >
                {loading
                  ? lang === 'ar'
                    ? 'جاري التحقق...'
                    : 'Signing in...'
                  : lang === 'ar'
                  ? 'دخول'
                  : 'Sign In'}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="text-xs font-semibold text-slate-500">
                {lang === 'ar'
                  ? 'تعبئة بريد أدوار التقييم الأكاديمي (بعد التهيئة):'
                  : 'Quick-fill email for initialized RBAC evaluation roles:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {academicEmails.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => setEmail(acc.email)}
                    className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] border border-slate-200 text-[11px] font-medium text-[#263445] hover:bg-[#EAF2F8] hover:text-[#1A4F7A] cursor-pointer"
                  >
                    {acc.role}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 text-center text-sm text-slate-600">
              {lang === 'ar' ? 'ليس لديك حساب؟ ' : "Don't have an account? "}
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="font-bold text-[#E07B39] hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'إنشاء حساب جديد' : 'Create Account'}
              </button>
            </div>
          </>
        )}

        {mode === 'register' && (
          <>
            <div className="flex items-center gap-2.5">
              <UserPlus className="w-6 h-6 text-[#E07B39]" />
              <div>
                <h1 className="text-2xl font-extrabold text-[#1A2332]">
                  {lang === 'ar' ? 'إنشاء حساب جديد' : 'Create Platform Account'}
                </h1>
                <p className="text-xs text-slate-500">
                  {lang === 'ar'
                    ? 'سجل كمتبرع أو كفيل أو متطوع لمتابعة مساهماتك وإشعاراتك.'
                    : 'Register as a Donor, Sponsor, or Volunteer to track contributions and alerts.'}
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'نوع الحساب *' : 'Account Role *'}
                </label>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as typeof accountType)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white"
                >
                  <option value="donor">{lang === 'ar' ? 'متبرع' : 'Donor'}</option>
                  <option value="sponsor">{lang === 'ar' ? 'كفيل يتيم' : 'Orphan Sponsor'}</option>
                  <option value="volunteer">{lang === 'ar' ? 'متطوع' : 'Volunteer'}</option>
                </select>
              </div>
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
                  {lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'ar' ? 'كلمة المرور (6 أحرف على الأقل) *' : 'Password (min 6 chars) *'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#E07B39] text-white font-bold text-sm hover:bg-[#c8692c] cursor-pointer"
              >
                {loading
                  ? lang === 'ar'
                    ? 'جاري التسجيل...'
                    : 'Registering...'
                  : lang === 'ar'
                  ? 'إنشاء الحساب'
                  : 'Create Account'}
              </button>
            </form>

            <div className="text-center text-sm text-slate-600">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="font-semibold text-[#1A4F7A] hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'لديك حساب بالفعل؟ تسجيل الدخول' : 'Already registered? Sign In'}
              </button>
            </div>
          </>
        )}

        {mode === 'forgot' && (
          <>
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-6 h-6 text-[#1A4F7A]" />
              <h1 className="text-2xl font-extrabold text-[#1A2332]">
                {lang === 'ar' ? 'استعادة كلمة المرور' : 'Password Recovery'}
              </h1>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}
            {infoMessage && (
              <div className="p-3 rounded-xl bg-[#EAF2F8] border border-[#1A4F7A]/20 text-xs text-[#1A4F7A] space-y-1">
                <div>{infoMessage}</div>
              </div>
            )}

            <form onSubmit={handleForgot} className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ar' ? 'البريد الإلكتروني المسجل' : 'Registered Email'}
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-slate-300"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 rounded-xl bg-[#1A4F7A] text-white text-sm font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'إرسال الرمز' : 'Send Token'}
                </button>
              </div>
            </form>

            <form onSubmit={handleReset} className="pt-4 border-t border-slate-100 space-y-3">
              <h2 className="text-sm font-bold text-[#1A2332]">
                {lang === 'ar' ? 'تعيين كلمة المرور الجديدة' : 'Reset Password'}
              </h2>
              <input
                type="text"
                required
                placeholder={lang === 'ar' ? 'رمز الاستعادة' : 'Reset Token'}
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 font-mono-num"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder={lang === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#E07B39] text-white text-sm font-bold cursor-pointer"
              >
                {lang === 'ar' ? 'تحديث كلمة المرور' : 'Update Password'}
              </button>
            </form>

            <div className="text-center text-xs">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-[#1A4F7A] font-semibold hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
