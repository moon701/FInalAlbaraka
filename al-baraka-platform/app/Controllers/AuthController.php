<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Database;
use App\Core\RateLimiter;
use App\Core\Validator;
use App\Models\Beneficiary;
use App\Models\Donation;
use App\Models\Family;
use App\Models\Guardian;
use App\Models\Sponsorship;
use App\Models\Volunteer;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\NotificationService;
use App\Services\PermissionService;

final class AuthController extends Controller
{
    public function showLogin(): void
    {
        $user = AuthService::currentUser();
        if ($user !== null) {
            $this->redirect(PermissionService::isStaffRole((string) $user['role_slug']) ? '/admin' : '/portal');
        }
        $adminClaimed = AuthService::isAdminClaimed();
        $passcodeRequired = trim((string) ($this->config['bootstrap_passcode'] ?? '')) !== '';
        $this->view('auth/login', compact('adminClaimed', 'passcodeRequired'), 'public');
    }

    public function login(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('login_' . $ip, 15, 300)) {
            $this->flash('error', t($this->lang(), 'تم تجاوز عدد محاولات الدخول، يرجى الانتظار 5 دقائق.', 'Too many login attempts. Please wait 5 minutes.'));
            $this->redirect('/login');
        }

        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        $password = (string) ($_POST['password'] ?? '');

        if (!Validator::validEmail($email) || $password === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال البريد الإلكتروني وكلمة المرور.', 'Please enter your email and password.'));
            $this->redirect('/login');
        }

        $result = AuthService::attemptLogin($email, $password);
        if (!$result['ok']) {
            $msg = $result['reason'] === 'account_inactive'
                ? t($this->lang(), 'تم تعطيل أو إيقاف هذا الحساب. تواصل مع المدير العام.', 'This account is inactive or suspended. Contact General Manager.')
                : t($this->lang(), 'بيانات الدخول غير صحيحة.', 'Invalid email or password.');
            $this->flash('error', $msg);
            $this->redirect('/login');
        }

        $role = (string) $result['user']['role_slug'];
        $this->flash('success', t($this->lang(), 'مرحبًا بعودتك، ', 'Welcome back, ') . $result['user']['full_name']);
        $this->redirect(PermissionService::isStaffRole($role) ? '/admin' : '/portal');
    }

    public function bootstrapAdmin(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('bootstrap_admin_' . $ip, 10, 300)) {
            $this->flash('error', t($this->lang(), 'تم تجاوز عدد محاولات التفعيل الأولي، يرجى الانتظار 5 دقائق.', 'Too many bootstrap attempts. Please wait 5 minutes.'));
            $this->redirect('/login');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        $password = (string) ($_POST['password'] ?? '');
        $passcode = (string) ($_POST['bootstrap_passcode'] ?? '');
        $seedDemoRoles = !empty($_POST['seed_demo_roles']);

        if ($name === '' || !Validator::validEmail($email) || strlen($password) < 8) {
            $this->flash('error', t($this->lang(), 'يجب إدخال الاسم والبريد الإلكتروني وكلمة مرور من 8 أحرف على الأقل.', 'Provide full name, valid email, and a password of at least 8 characters.'));
            $this->redirect('/login');
        }

        $res = AuthService::bootstrapSuperAdmin($name, $email, $password, $passcode, $seedDemoRoles);
        if (!$res['ok']) {
            $err = match ($res['error']) {
                'already_claimed' => t($this->lang(), 'تم تفعيل حساب المدير العام مسبقًا.', 'Super Administrator has already been claimed.'),
                'passcode_not_configured' => t($this->lang(), 'التفعيل الأولي مقفل حاليًا: يجب ضبط متغير البيئة ADMIN_BOOTSTRAP_PASSCODE في إعدادات الخادم أولًا.', 'Bootstrap is locked: ADMIN_BOOTSTRAP_PASSCODE must be configured on the server first.'),
                'invalid_passcode' => t($this->lang(), 'رمز التفعيل الأولي غير صحيح.', 'Invalid bootstrap passcode.'),
                default => t($this->lang(), 'تعذر إكمال التفعيل الأولي.', 'Could not complete initial administrator setup.'),
            };
            $this->flash('error', $err);
            $this->redirect('/login');
        }

        $this->flash('success', t($this->lang(), 'تم إنشاء وتفعيل حساب المدير العام بنجاح!', 'Super Administrator account initialized and signed in!'));
        $this->redirect('/admin');
    }

    public function showRegister(): void
    {
        if (AuthService::currentUser() !== null) {
            $this->redirect('/portal');
        }
        $this->view('auth/register', [], 'public');
    }

    public function register(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('register_' . $ip, 10, 300)) {
            $this->flash('error', t($this->lang(), 'تم إرسال طلبات تسجيل متكررة، يرجى الانتظار 5 دقائق.', 'Too many registration attempts. Please wait 5 minutes.'));
            $this->redirect('/register');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        $phone = Validator::cleanString($_POST['phone'] ?? '', 40);
        $password = (string) ($_POST['password'] ?? '');
        $role = Validator::inEnum((string) ($_POST['role'] ?? 'donor'), ['donor', 'sponsor', 'volunteer'], 'donor');

        if ($name === '' || !Validator::validEmail($email) || strlen($password) < 8) {
            $this->flash('error', t($this->lang(), 'يرجى التحقق من صحة الحقول (كلمة المرور 8 أحرف على الأقل).', 'Please verify your inputs (password at least 8 characters).'));
            $this->redirect('/register');
        }

        $res = AuthService::registerPublicAccount($name, $email, $phone, $password, $role);
        if (!$res['ok']) {
            $this->flash('error', t($this->lang(), 'البريد الإلكتروني مسجل مسبقًا في المنصة.', 'This email is already registered.'));
            $this->redirect('/register');
        }

        $this->flash('success', t($this->lang(), 'تم إنشاء حسابك بنجاح!', 'Account created successfully!'));
        $this->redirect('/portal');
    }

    public function showForgotPassword(): void
    {
        $demoResetToken = $_SESSION['demo_reset_token'] ?? null;
        unset($_SESSION['demo_reset_token']);
        $this->view('auth/forgot_password', compact('demoResetToken'), 'public');
    }

    public function requestReset(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('forgot_password_' . $ip, 8, 300)) {
            $this->flash('error', t($this->lang(), 'تم تجاوز عدد محاولات استعادة كلمة المرور، يرجى الانتظار 5 دقائق.', 'Too many password reset requests. Please wait 5 minutes.'));
            $this->redirect('/forgot-password');
        }

        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        if (Validator::validEmail($email)) {
            $token = AuthService::createPasswordResetToken($email);
            if ($token !== null) {
                // Demo mode: show token banner locally instead of requiring AWS SES SMTP
                $_SESSION['demo_reset_token'] = $token;
            }
        }
        $this->flash('success', t($this->lang(), 'إذا كان البريد مسجلًا، فقد تم توليد رمز إعادة تعيين صالح لمدة 30 دقيقة.', 'If the email is registered, a 30-minute reset token has been generated.'));
        $this->redirect('/forgot-password');
    }

    public function resetPassword(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('reset_password_' . $ip, 10, 300)) {
            $this->flash('error', t($this->lang(), 'تم تجاوز عدد محاولات إعادة التعيين، يرجى الانتظار 5 دقائق.', 'Too many reset attempts. Please wait 5 minutes.'));
            $this->redirect('/forgot-password');
        }

        $token = Validator::cleanString($_POST['token'] ?? '', 120);
        $password = (string) ($_POST['new_password'] ?? '');
        if ($token === '' || strlen($password) < 8) {
            $this->flash('error', t($this->lang(), 'يرجى إدخال رمز التعيين وكلمة مرور من 8 أحرف على الأقل.', 'Enter a valid token and new password (8+ characters).'));
            $this->redirect('/forgot-password');
        }
        if (!AuthService::resetPasswordWithToken($token, $password)) {
            $this->flash('error', t($this->lang(), 'رمز إعادة التعيين غير صالح أو منتهي الصلاحية.', 'Reset token is invalid or expired.'));
            $this->redirect('/forgot-password');
        }
        $this->flash('success', t($this->lang(), 'تم تحديث كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن.', 'Password updated successfully. You may now sign in.'));
        $this->redirect('/login');
    }

    public function logout(): void
    {
        $this->requireCsrf();
        AuthService::logout();
        $this->flash('success', t($this->lang(), 'تم تسجيل الخروج بأمان.', 'Signed out securely.'));
        $this->redirect('/');
    }

    public function portal(): void
    {
        $user = AuthService::currentUser();
        if (!$user) {
            $this->redirect('/login');
        }
        $role = (string) $user['role_slug'];
        if (PermissionService::isStaffRole($role) && $role !== 'guardian') {
            $this->redirect('/admin');
        }

        $donations = (new Donation())->forDonor((int) $user['id'], (string) $user['email']);
        $sponsorships = (new Sponsorship())->forSponsorUser((int) $user['id']);
        $volunteerApps = (new Volunteer())->lookupByCodeOrEmail((string) $user['email']);
        $volunteerActivities = (new Volunteer())->activities();

        $guardianData = ['families' => [], 'children' => [], 'requests' => [], 'profile' => null];
        if ($role === 'guardian' && !empty($user['guardian_id'])) {
            $gid = (int) $user['guardian_id'];
            $guardianData['profile'] = (new Guardian())->find($gid);
            $guardianData['families'] = (new Family())->allScoped(null, $gid);
            $guardianData['children'] = (new Beneficiary())->search(null, null, $gid);
            $guardianData['requests'] = (new Guardian())->requests($gid);
        }

        $this->view('auth/portal', compact('donations', 'sponsorships', 'volunteerApps', 'volunteerActivities', 'guardianData'), 'public');
    }

    public function updateProfile(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!$user) {
            $this->redirect('/login');
        }

        $profileAction = (string) ($_POST['profile_action'] ?? 'profile');
        $hasPasswordInputs = $profileAction === 'password'
            || ((string) ($_POST['current_password'] ?? '') !== '')
            || ((string) ($_POST['new_password'] ?? '') !== '')
            || ((string) ($_POST['confirm_password'] ?? '') !== '');

        if ($hasPasswordInputs) {
            $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
            if (!RateLimiter::attempt('pw_change_' . (int) $user['id'] . '_' . $ip, 10, 300)) {
                $this->flash('error', t($this->lang(), 'تم تجاوز محاولات تغيير كلمة المرور، يرجى الانتظار قليلًا.', 'Too many password change attempts. Please wait shortly.'));
                $this->redirect('/portal');
            }

            $currentPassword = (string) ($_POST['current_password'] ?? '');
            $newPassword = (string) ($_POST['new_password'] ?? '');
            $confirmPassword = array_key_exists('confirm_password', $_POST) ? (string) $_POST['confirm_password'] : null;

            if ($currentPassword === '' || $newPassword === '') {
                $this->flash('error', t($this->lang(), 'يرجى إدخال كلمة المرور الحالية وكلمة المرور الجديدة.', 'Please enter both your current password and new password.'));
                $this->redirect('/portal');
            }
            if (strlen($newPassword) < 8) {
                $this->flash('error', t($this->lang(), 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.', 'New password must be at least 8 characters long.'));
                $this->redirect('/portal');
            }
            if ($confirmPassword !== null && $newPassword !== $confirmPassword) {
                $this->flash('error', t($this->lang(), 'تأكيد كلمة المرور الجديدة غير متطابق.', 'New password confirmation does not match.'));
                $this->redirect('/portal');
            }

            $res = AuthService::changeOwnPassword((int) $user['id'], $currentPassword, $newPassword);
            if (!$res['ok']) {
                $msg = match ($res['error'] ?? '') {
                    'invalid_current_password' => t($this->lang(), 'كلمة المرور الحالية غير صحيحة.', 'Current password is incorrect.'),
                    'password_too_short' => t($this->lang(), 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.', 'New password must be at least 8 characters long.'),
                    default => t($this->lang(), 'تعذر تحديث كلمة المرور حاليًا.', 'Unable to update password.'),
                };
                $this->flash('error', $msg);
                $this->redirect('/portal');
            }

            $this->flash('success', t($this->lang(), 'تم تحديث كلمة المرور وتأمين جلستك بنجاح.', 'Password updated and session refreshed securely.'));
            $this->redirect('/portal');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $phone = Validator::cleanString($_POST['phone'] ?? '', 40);
        $lang = Validator::inEnum((string) ($_POST['preferred_lang'] ?? 'ar'), ['ar', 'en'], 'ar');

        if ($name === '') {
            $this->flash('error', t($this->lang(), 'الاسم الكامل مطلوب.', 'Full name is required.'));
            $this->redirect('/portal');
        }

        Database::getConnection()->prepare(
            'UPDATE users SET full_name = :n, phone = :p, preferred_lang = :l WHERE id = :id'
        )->execute([':n' => $name, ':p' => $phone, ':l' => $lang, ':id' => (int) $user['id']]);
        $_SESSION['lang'] = $lang;
        AuditService::log($user, 'PROFILE_UPDATED', 'user', $user['id'], 'Updated own profile.');
        $this->flash('success', t($lang, 'تم تحديث الملف الشخصي بنجاح.', 'Profile updated successfully.'));
        $this->redirect('/portal');
    }

    public function markNotificationRead(array $params): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        $notifId = (int) ($params['id'] ?? 0);
        if ($user && $notifId > 0) {
            (new NotificationService())->markRead($notifId, (int) $user['id']);
        }
        $this->redirect($this->safeRefererPath($user));
    }

    public function markAllNotificationsRead(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if ($user) {
            (new NotificationService())->markAllRead((int) $user['id']);
        }
        $this->redirect($this->safeRefererPath($user));
    }

    private function safeRefererPath(?array $user): string
    {
        $fallback = ($user && PermissionService::isStaffRole((string) ($user['role_slug'] ?? '')) && ($user['role_slug'] ?? '') !== 'guardian')
            ? '/admin'
            : '/portal';
        $ref = (string) ($_SERVER['HTTP_REFERER'] ?? '');
        if ($ref === '') {
            return $fallback;
        }
        $path = parse_url($ref, PHP_URL_PATH);
        if (!is_string($path) || $path === '') {
            return $fallback;
        }
        $base = rtrim((string) ($this->config['base_path'] ?? ''), '/');
        if ($base !== '' && str_starts_with($path, $base)) {
            $path = substr($path, strlen($base)) ?: '/';
        }
        return str_starts_with($path, '/') ? $path : $fallback;
    }
}
