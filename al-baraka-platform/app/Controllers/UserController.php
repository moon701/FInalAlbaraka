<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Validator;
use App\Models\Camp;
use App\Models\Guardian;
use App\Models\Initiative;
use App\Models\User;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\PermissionService;

final class UserController extends Controller
{
    public function index(): void
    {
        $currentUser = AuthService::currentUser();
        if (!PermissionService::can($currentUser, 'users:read')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بعرض المستخدمين.', 'Not authorized to view users.'));
            $this->redirect('/admin');
        }

        $uModel = new User();
        $users = $uModel->allWithRoles();
        $roles = $uModel->roles();
        $camps = (new Camp())->allScoped();
        $initiatives = (new Initiative())->allScoped();
        $guardians = (new Guardian())->allScoped();

        $this->view('admin/users', compact('users', 'roles', 'camps', 'initiatives', 'guardians'), 'dashboard');
    }

    public function store(): void
    {
        $this->requireCsrf();
        $currentUser = AuthService::currentUser();
        if (!PermissionService::can($currentUser, 'users:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإدارة المستخدمين.', 'Not authorized to manage users.'));
            $this->redirect('/admin/users');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        $phone = Validator::cleanString($_POST['phone'] ?? '', 40);
        $password = (string) ($_POST['password'] ?? '');
        $roleId = (int) ($_POST['role_id'] ?? 0);
        $guardianId = !empty($_POST['guardian_id']) ? (int) $_POST['guardian_id'] : null;
        $status = Validator::inEnum((string) ($_POST['status'] ?? 'active'), ['active', 'inactive', 'suspended'], 'active');
        $preferredLang = Validator::inEnum((string) ($_POST['preferred_lang'] ?? 'ar'), ['ar', 'en'], 'ar');

        if ($name === '' || !Validator::validEmail($email) || strlen($password) < 8 || $roleId <= 0) {
            $this->flash('error', t($this->lang(), 'يرجى التحقق من بيانات المستخدم والدور وكلمة المرور (8 أحرف فأكثر).', 'Verify user fields, role, and password (8+ chars).'));
            $this->redirect('/admin/users');
        }

        $uModel = new User();
        $targetRole = $uModel->findRoleById($roleId);
        if (!$targetRole) {
            $this->flash('error', t($this->lang(), 'الدور الوظيفي المحدد غير صالح.', 'Selected role is invalid.'));
            $this->redirect('/admin/users');
        }

        if (($currentUser['role_slug'] ?? '') !== 'super_admin' && $targetRole['slug'] === 'super_admin') {
            $this->flash('error', t($this->lang(), 'غير مصرح بإنشاء حساب مدير عام.', 'Not authorized to create a Super Admin account.'));
            $this->redirect('/admin/users');
        }

        if ($guardianId !== null && $targetRole['slug'] !== 'guardian') {
            $this->flash('error', t($this->lang(), 'لا يمكن ربط ملف وصي إلا بحساب يحمل دور ولي أمر (Guardian).', 'A guardian record can only be linked to a user with the Guardian role.'));
            $this->redirect('/admin/users');
        }

        $campIds = $uModel->filterExistingCampIds((array) ($_POST['camp_ids'] ?? []));
        $initIds = $uModel->filterExistingInitiativeIds((array) ($_POST['initiative_ids'] ?? []));

        if (($currentUser['role_slug'] ?? '') !== 'super_admin') {
            $allowedCamps = PermissionService::assignedCampIds((int) $currentUser['id']);
            $allowedInits = PermissionService::assignedInitiativeIds((int) $currentUser['id']);
            if (!empty(array_diff($campIds, $allowedCamps)) || !empty(array_diff($initIds, $allowedInits))) {
                $this->flash('error', t($this->lang(), 'لا يمكنك تخصيص مخيمات أو مبادرات خارج نطاق صلاحياتك.', 'Cannot assign camps or initiatives outside your permitted scope.'));
                $this->redirect('/admin/users');
            }
        }

        try {
            $newId = $uModel->createUser([
                'role_id' => $roleId,
                'guardian_id' => $guardianId,
                'full_name' => $name,
                'email' => $email,
                'phone' => $phone,
                'password' => $password,
                'status' => $status,
                'preferred_lang' => $preferredLang,
                'camp_ids' => $campIds,
                'initiative_ids' => $initIds,
            ]);
            AuditService::log($currentUser, 'USER_CREATED', 'user', $newId, "Created {$email} with role={$targetRole['slug']}");
            $this->flash('success', t($this->lang(), 'تم إنشاء حساب المستخدم بنجاح.', 'User account created successfully.'));
        } catch (\DomainException $e) {
            $this->flash('error', $this->translateUserDomainError($e->getMessage()));
        } catch (\Throwable) {
            $this->flash('error', t($this->lang(), 'البريد الإلكتروني مستخدم مسبقًا أو بيانات الربط غير صالحة.', 'Email already exists or invalid assignment values.'));
        }
        $this->redirect('/admin/users');
    }

    public function update(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $currentUser = AuthService::currentUser();
        if (!PermissionService::can($currentUser, 'users:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل المستخدمين.', 'Not authorized to update users.'));
            $this->redirect('/admin/users');
        }

        $uModel = new User();
        $existing = $uModel->findWithRole($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'المستخدم غير موجود.', 'User not found.'));
            $this->redirect('/admin/users');
        }

        $actorIsSuperAdmin = (($currentUser['role_slug'] ?? '') === 'super_admin');
        if (!$actorIsSuperAdmin && ($existing['role_slug'] ?? '') === 'super_admin') {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل حساب المدير العام.', 'Not authorized to modify a Super Admin account.'));
            $this->redirect('/admin/users');
        }

        $status = Validator::inEnum((string) ($_POST['status'] ?? $existing['status']), ['active', 'inactive', 'suspended'], (string) $existing['status']);
        $roleId = isset($_POST['role_id']) ? (int) $_POST['role_id'] : (int) $existing['role_id'];
        $targetRole = $uModel->findRoleById($roleId);
        if (!$targetRole) {
            $this->flash('error', t($this->lang(), 'الدور الوظيفي المحدد غير صالح.', 'Selected role is invalid.'));
            $this->redirect('/admin/users');
        }

        if (!$actorIsSuperAdmin && $targetRole['slug'] === 'super_admin') {
            $this->flash('error', t($this->lang(), 'غير مصرح بترقية أي مستخدم إلى دور المدير العام.', 'Not authorized to assign the Super Admin role.'));
            $this->redirect('/admin/users');
        }

        // Protect currently signed-in administrator from self-lockout or self-demotion
        if ($id === (int) $currentUser['id']) {
            if ($status !== 'active') {
                $this->flash('error', t($this->lang(), 'لا يمكن تعطيل حسابك الحالي أثناء تسجيل الدخول.', 'Cannot deactivate your own signed-in account.'));
                $this->redirect('/admin/users');
            }
            if (($existing['role_slug'] ?? '') === 'super_admin' && $targetRole['slug'] !== 'super_admin') {
                $this->flash('error', t($this->lang(), 'لا يمكنك خفض دور حساب المدير العام الخاص بك أثناء تسجيل الدخول.', 'Cannot demote your own Super Admin account while signed in.'));
                $this->redirect('/admin/users');
            }
        }

        $fullName = array_key_exists('full_name', $_POST)
            ? Validator::cleanString((string) $_POST['full_name'], 160)
            : (string) $existing['full_name'];
        if ($fullName === '') {
            $this->flash('error', t($this->lang(), 'الاسم الكامل مطلوب.', 'Full name is required.'));
            $this->redirect('/admin/users');
        }

        $email = (string) $existing['email'];
        if (array_key_exists('email', $_POST)) {
            $submittedEmail = Validator::cleanString((string) $_POST['email'], 180);
            if (!Validator::validEmail($submittedEmail)) {
                $this->flash('error', t($this->lang(), 'صيغة البريد الإلكتروني غير صحيحة.', 'Invalid email address format.'));
                $this->redirect('/admin/users');
            }
            $email = strtolower($submittedEmail);
        }

        $phone = array_key_exists('phone', $_POST)
            ? Validator::cleanString((string) $_POST['phone'], 40)
            : (string) $existing['phone'];

        $preferredLang = array_key_exists('preferred_lang', $_POST)
            ? Validator::inEnum((string) $_POST['preferred_lang'], ['ar', 'en'], (string) $existing['preferred_lang'])
            : (string) $existing['preferred_lang'];

        $newPassword = (string) ($_POST['new_password'] ?? '');
        if ($newPassword !== '' && strlen($newPassword) < 8) {
            $this->flash('error', t($this->lang(), 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.', 'New password must be at least 8 characters.'));
            $this->redirect('/admin/users');
        }

        $syncCamps = !empty($_POST['sync_camps']);
        $syncInitiatives = !empty($_POST['sync_initiatives']);
        $syncGuardian = !empty($_POST['sync_guardian']);

        $campIds = $syncCamps ? $uModel->filterExistingCampIds((array) ($_POST['camp_ids'] ?? [])) : [];
        $initIds = $syncInitiatives ? $uModel->filterExistingInitiativeIds((array) ($_POST['initiative_ids'] ?? [])) : [];

        if (!$actorIsSuperAdmin) {
            if ($syncCamps) {
                $allowedCamps = PermissionService::assignedCampIds((int) $currentUser['id']);
                if (!empty(array_diff($campIds, $allowedCamps))) {
                    $this->flash('error', t($this->lang(), 'لا يمكنك تخصيص مخيمات خارج نطاق صلاحياتك.', 'Cannot assign camps outside your permitted scope.'));
                    $this->redirect('/admin/users');
                }
            }
            if ($syncInitiatives) {
                $allowedInits = PermissionService::assignedInitiativeIds((int) $currentUser['id']);
                if (!empty(array_diff($initIds, $allowedInits))) {
                    $this->flash('error', t($this->lang(), 'لا يمكنك تخصيص مبادرات خارج نطاق صلاحياتك.', 'Cannot assign initiatives outside your permitted scope.'));
                    $this->redirect('/admin/users');
                }
            }
        }

        $oldGuardianId = !empty($existing['guardian_id']) ? (int) $existing['guardian_id'] : null;
        $guardianId = $syncGuardian && !empty($_POST['guardian_id']) ? (int) $_POST['guardian_id'] : null;

        if ($syncGuardian && $guardianId !== null && $targetRole['slug'] !== 'guardian') {
            if (($existing['role_slug'] ?? '') === 'guardian' && $oldGuardianId !== null && $guardianId === $oldGuardianId) {
                $guardianId = null;
            } else {
                $this->flash('error', t($this->lang(), 'لا يمكن ربط ملف وصي إلا بحساب يحمل دور ولي أمر (Guardian).', 'A guardian record can only be linked to a user with the Guardian role.'));
                $this->redirect('/admin/users');
            }
        }

        try {
            $res = $uModel->updateUser($id, [
                'role_id' => $roleId,
                'guardian_id' => $guardianId,
                'sync_guardian' => $syncGuardian,
                'full_name' => $fullName,
                'email' => $email,
                'phone' => $phone,
                'status' => $status,
                'preferred_lang' => $preferredLang,
                'new_password' => $newPassword,
                'sync_camps' => $syncCamps,
                'sync_initiatives' => $syncInitiatives,
                'camp_ids' => $campIds,
                'initiative_ids' => $initIds,
            ]);

            if ($id === (int) $currentUser['id'] && !empty($res['token_version_bumped'])) {
                $_SESSION['token_version'] = (int) $res['new_token_version'];
            }

            $summary = "role={$targetRole['slug']}, status={$status}"
                . ($syncCamps ? ', camps_synced' : ', camps_preserved')
                . ($syncInitiatives ? ', initiatives_synced' : ', initiatives_preserved')
                . ($syncGuardian ? ', guardian_synced' : ', guardian_preserved');
            AuditService::log($currentUser, 'USER_UPDATED', 'user', $id, $summary);
            $this->flash('success', t($this->lang(), 'تم تحديث بيانات وصلاحيات المستخدم بنجاح.', 'User permissions and profile updated successfully.'));
        } catch (\DomainException $e) {
            $this->flash('error', $this->translateUserDomainError($e->getMessage()));
        } catch (\Throwable) {
            $this->flash('error', t($this->lang(), 'تعذر تحديث بيانات المستخدم. تحقق من البريد الإلكتروني وبيانات الربط.', 'Unable to update user. Verify email uniqueness and link details.'));
        }
        $this->redirect('/admin/users');
    }

    private function translateUserDomainError(string $code): string
    {
        return match ($code) {
            'guardian_already_linked' => t(
                $this->lang(),
                'ملف الوصي المختار مرتبط بالفعل بحساب مستخدم آخر (يُسمح بربط حساب واحد فقط لكل وصي).',
                'Selected guardian is already linked to another user account (strict 1-to-1 binding).'
            ),
            'guardian_not_found' => t(
                $this->lang(),
                'ملف الوصي المحدد غير موجود.',
                'Selected guardian record was not found.'
            ),
            'guardian_role_required' => t(
                $this->lang(),
                'لا يمكن ربط ملف وصي إلا بحساب يحمل دور ولي أمر (Guardian).',
                'A guardian record can only be linked to a user with the Guardian role.'
            ),
            'email_exists' => t(
                $this->lang(),
                'البريد الإلكتروني مستخدم مسبقًا لحساب آخر.',
                'Email address is already in use by another account.'
            ),
            'invalid_role' => t(
                $this->lang(),
                'الدور الوظيفي المحدد غير صالح.',
                'Selected role is invalid.'
            ),
            default => t(
                $this->lang(),
                'حدث خطأ في التحقق من بيانات المستخدم.',
                'User validation failed.'
            ),
        };
    }

    public function camps(): void
    {
        $user = AuthService::currentUser();
        $campScope = ($user['role_slug'] === 'camp_manager') ? PermissionService::assignedCampIds((int) $user['id']) : null;
        $cModel = new Camp();
        $camps = $cModel->allScoped($campScope);
        $activities = $cModel->activities($campScope);
        $managers = array_filter((new User())->allWithRoles(), static fn ($u) => $u['role_slug'] === 'camp_manager');

        $this->view('admin/camps', compact('camps', 'activities', 'managers'), 'dashboard');
    }

    public function storeCamp(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'camps:write') || ($user['role_slug'] ?? '') !== 'super_admin') {
            $this->flash('error', t($this->lang(), 'إنشاء المخيمات مقتصر على المدير العام فقط.', 'Creating camps is restricted to Super Administrator only.'));
            $this->redirect('/admin/camps');
        }
        $nameAr = Validator::cleanString($_POST['name_ar'] ?? '', 160);
        $nameEn = Validator::cleanString($_POST['name_en'] ?? '', 160);
        if ($nameAr === '' || $nameEn === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال اسم المخيم بالعربية والإنجليزية.', 'Provide Arabic and English camp names.'));
            $this->redirect('/admin/camps');
        }
        $cid = (new Camp())->create([
            'camp_code' => Validator::cleanString($_POST['camp_code'] ?? '', 32),
            'name_ar' => $nameAr,
            'name_en' => $nameEn,
            'location_ar' => Validator::cleanString($_POST['location_ar'] ?? 'غزة', 120),
            'location_en' => Validator::cleanString($_POST['location_en'] ?? 'Gaza', 120),
            'manager_user_id' => !empty($_POST['manager_user_id']) ? (int) $_POST['manager_user_id'] : null,
            'capacity' => (int) ($_POST['capacity'] ?? 150),
            'status' => Validator::inEnum((string) ($_POST['status'] ?? 'active'), ['active', 'inactive', 'archived'], 'active'),
            'notes' => Validator::cleanString($_POST['notes'] ?? '', 1000),
        ]);
        AuditService::log($user, 'CAMP_CREATED', 'camp', $cid, $nameEn);
        $this->flash('success', t($this->lang(), 'تمت إضافة المخيم بنجاح.', 'Camp added successfully.'));
        $this->redirect('/admin/camps');
    }

    public function storeCampActivity(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        $campId = (int) ($_POST['camp_id'] ?? 0);
        if (!PermissionService::can($user, 'camp_activities:write')
            || (!PermissionService::canAccessCamp($user, $campId) && ($user['role_slug'] ?? '') !== 'super_admin')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإضافة أنشطة لهذا المخيم.', 'Not authorized for this camp.'));
            $this->redirect('/admin/camps');
        }
        $aid = (new Camp())->addActivity([
            'camp_id' => $campId,
            'title_ar' => Validator::cleanString($_POST['title_ar'] ?? '', 200),
            'title_en' => Validator::cleanString($_POST['title_en'] ?? '', 200),
            'category' => Validator::cleanString($_POST['category'] ?? 'relief', 64),
            'activity_date' => Validator::validDate((string) ($_POST['activity_date'] ?? '')) ? $_POST['activity_date'] : date('Y-m-d'),
            'participants_count' => (int) ($_POST['participants_count'] ?? 0),
            'status' => Validator::inEnum((string) ($_POST['status'] ?? 'planned'), ['planned', 'completed'], 'planned'),
            'notes' => Validator::cleanString($_POST['notes'] ?? '', 800),
        ]);
        AuditService::log($user, 'CAMP_ACTIVITY_CREATED', 'camp_activity', $aid, 'Camp #' . $campId);
        $this->flash('success', t($this->lang(), 'تم تسجيل النشاط الميداني بنجاح.', 'Camp activity recorded.'));
        $this->redirect('/admin/camps');
    }
}
