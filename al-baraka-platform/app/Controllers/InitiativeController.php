<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Database;
use App\Core\Validator;
use App\Models\Beneficiary;
use App\Models\Camp;
use App\Models\Employee;
use App\Models\Initiative;
use App\Models\Sponsorship;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\PermissionService;

final class InitiativeController extends Controller
{
    public function index(): void
    {
        $user = AuthService::currentUser();
        $initScope = ($user['role_slug'] === 'initiative_manager')
            ? PermissionService::assignedInitiativeIds((int) $user['id'])
            : null;
        $iModel = new Initiative();
        $initiatives = $iModel->allScoped($initScope);
        $categories = $iModel->categories();

        $this->view('admin/initiatives', compact('initiatives', 'categories'), 'dashboard');
    }

    public function store(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'initiatives:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإنشاء مبادرات.', 'Not authorized to create initiatives.'));
            $this->redirect('/admin/initiatives');
        }
        $tar = Validator::cleanString($_POST['title_ar'] ?? '', 200);
        $ten = Validator::cleanString($_POST['title_en'] ?? '', 200);
        $target = Validator::positiveFloat($_POST['target_amount'] ?? 0);
        if ($tar === '' || $ten === '' || $target === null) {
            $this->flash('error', t($this->lang(), 'يرجى إدخال عنوان المبادرة والمبلغ المستهدف.', 'Provide Arabic/English titles and valid target amount.'));
            $this->redirect('/admin/initiatives');
        }

        $id = (new Initiative())->create([
            'category_id' => (int) ($_POST['category_id'] ?? 1),
            'manager_user_id' => $user['role_slug'] === 'initiative_manager' ? (int) $user['id'] : null,
            'title_ar' => $tar,
            'title_en' => $ten,
            'description_ar' => Validator::cleanString($_POST['description_ar'] ?? $tar, 2000),
            'description_en' => Validator::cleanString($_POST['description_en'] ?? $ten, 2000),
            'cover_image' => Validator::cleanString($_POST['cover_image'] ?? '', 255),
            'target_amount' => $target,
            'budget_amount' => Validator::positiveFloat($_POST['budget_amount'] ?? $target) ?? $target,
            'beneficiaries_target' => (int) ($_POST['beneficiaries_target'] ?? 100),
            'beneficiaries_reached' => (int) ($_POST['beneficiaries_reached'] ?? 0),
            'location_ar' => Validator::cleanString($_POST['location_ar'] ?? 'غزة', 120),
            'location_en' => Validator::cleanString($_POST['location_en'] ?? 'Gaza', 120),
            'start_date' => Validator::validDate((string) ($_POST['start_date'] ?? '')) ? $_POST['start_date'] : date('Y-m-d'),
            'end_date' => Validator::validDate((string) ($_POST['end_date'] ?? '')) ? $_POST['end_date'] : date('Y-m-d', strtotime('+90 days')),
            'status' => Validator::inEnum((string) ($_POST['status'] ?? 'active'), ['active', 'completed', 'upcoming', 'paused', 'archived'], 'active'),
            'is_featured' => !empty($_POST['is_featured']),
        ]);

        if ($user['role_slug'] === 'initiative_manager') {
            Database::getConnection()->prepare('INSERT IGNORE INTO user_initiative_assignments (user_id, initiative_id) VALUES (:u, :i)')
                ->execute([':u' => (int) $user['id'], ':i' => $id]);
        }

        AuditService::log($user, 'INITIATIVE_CREATED', 'initiative', $id, $ten);
        $this->flash('success', t($this->lang(), 'تمت إضافة المبادرة الإنسانية بنجاح.', 'Humanitarian initiative created.'));
        $this->redirect('/admin/initiatives');
    }

    public function update(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::canManageInitiative($user, $id)) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل مبادرة غير مخصصة لك.', 'Not authorized to edit unassigned initiative.'));
            $this->redirect('/admin/initiatives');
        }
        $model = new Initiative();
        $existing = $model->find($id);
        if (!$existing) {
            $this->redirect('/admin/initiatives');
        }
        $model->updateInitiative($id, [
            'category_id' => (int) ($_POST['category_id'] ?? $existing['category_id']),
            'title_ar' => Validator::cleanString($_POST['title_ar'] ?? $existing['title_ar'], 200),
            'title_en' => Validator::cleanString($_POST['title_en'] ?? $existing['title_en'], 200),
            'description_ar' => Validator::cleanString($_POST['description_ar'] ?? $existing['description_ar'], 2000),
            'description_en' => Validator::cleanString($_POST['description_en'] ?? $existing['description_en'], 2000),
            'target_amount' => Validator::positiveFloat($_POST['target_amount'] ?? $existing['target_amount']) ?? (float) $existing['target_amount'],
            'budget_amount' => Validator::positiveFloat($_POST['budget_amount'] ?? $existing['budget_amount']) ?? (float) $existing['budget_amount'],
            'beneficiaries_target' => (int) ($_POST['beneficiaries_target'] ?? $existing['beneficiaries_target']),
            'beneficiaries_reached' => (int) ($_POST['beneficiaries_reached'] ?? $existing['beneficiaries_reached']),
            'location_ar' => Validator::cleanString($_POST['location_ar'] ?? $existing['location_ar'], 120),
            'location_en' => Validator::cleanString($_POST['location_en'] ?? $existing['location_en'], 120),
            'start_date' => $existing['start_date'],
            'end_date' => $existing['end_date'],
            'status' => Validator::inEnum((string) ($_POST['status'] ?? $existing['status']), ['active', 'completed', 'upcoming', 'paused', 'archived'], 'active'),
            'is_featured' => !empty($_POST['is_featured']),
        ]);
        AuditService::log($user, 'INITIATIVE_UPDATED', 'initiative', $id, 'Updated status/metrics');
        $this->flash('success', t($this->lang(), 'تم تحديث بيانات المبادرة بنجاح.', 'Initiative updated successfully.'));
        $this->redirect('/admin/initiatives');
    }

    public function sponsorships(): void
    {
        $sponsorships = (new Sponsorship())->allAdmin();
        $beneficiaries = (new Beneficiary())->search();
        $this->view('admin/sponsorships', compact('sponsorships', 'beneficiaries'), 'dashboard');
    }

    public function storeSponsorship(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'sponsorships:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإنشاء حالات الكفالة.', 'Not authorized to create sponsorships.'));
            $this->redirect('/admin/sponsorships');
        }
        $amt = Validator::positiveFloat($_POST['monthly_amount'] ?? 0);
        if ($amt === null) {
            $this->flash('error', t($this->lang(), 'يرجى إدخال قيمة كفالة شهرية صحيحة.', 'Valid monthly sponsorship amount required.'));
            $this->redirect('/admin/sponsorships');
        }
        $id = (new Sponsorship())->create([
            'beneficiary_id' => !empty($_POST['beneficiary_id']) ? (int) $_POST['beneficiary_id'] : null,
            'sponsorship_type' => Validator::inEnum((string) ($_POST['sponsorship_type'] ?? 'comprehensive'), ['comprehensive', 'educational', 'medical', 'nutritional'], 'comprehensive'),
            'age_range' => Validator::cleanString($_POST['age_range'] ?? '8–10', 32),
            'gender' => Validator::inEnum((string) ($_POST['gender'] ?? 'male'), ['male', 'female'], 'male'),
            'educational_level_ar' => Validator::cleanString($_POST['educational_level_ar'] ?? 'المرحلة الابتدائية', 100),
            'educational_level_en' => Validator::cleanString($_POST['educational_level_en'] ?? 'Primary School', 100),
            'general_location_ar' => Validator::cleanString($_POST['general_location_ar'] ?? 'غزة', 120),
            'general_location_en' => Validator::cleanString($_POST['general_location_en'] ?? 'Gaza', 120),
            'monthly_amount' => $amt,
            'currency' => Validator::inEnum((string) ($_POST['currency'] ?? 'USD'), ['USD', 'ILS', 'JOD', 'EUR'], 'USD'),
            'status' => 'available',
            'public_summary_ar' => Validator::cleanString($_POST['public_summary_ar'] ?? '', 1000),
            'public_summary_en' => Validator::cleanString($_POST['public_summary_en'] ?? '', 1000),
        ]);
        AuditService::log($user, 'SPONSORSHIP_CREATED', 'sponsorship', $id, 'Created public orphan case');
        $this->flash('success', t($this->lang(), 'تمت إضافة حالة الكفالة بنجاح.', 'Sponsorship case created.'));
        $this->redirect('/admin/sponsorships');
    }

    public function recordSponsorshipPayment(array $params): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'sponsorships:payments')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتسجيل دفعات الكفالة.', 'Not authorized to record sponsorship payments.'));
            $this->redirect('/admin/sponsorships');
        }
        $sid = (int) ($params['id'] ?? 0);
        $month = Validator::cleanString($_POST['billing_month'] ?? date('Y-m'), 7);
        $amt = Validator::positiveFloat($_POST['amount'] ?? 0) ?? 50.0;
        $status = Validator::inEnum((string) ($_POST['status'] ?? 'paid'), ['paid', 'pending', 'overdue'], 'paid');
        (new Sponsorship())->recordPayment($sid, $month, $amt, $status);
        AuditService::log($user, 'SPONSORSHIP_PAYMENT_LOGGED', 'sponsorship', $sid, "{$month} {$amt} ({$status})");
        $this->flash('success', t($this->lang(), 'تم تسجيل الدفعة الشهرية للكفالة.', 'Monthly sponsorship payment recorded.'));
        $this->redirect('/admin/sponsorships');
    }

    public function employees(): void
    {
        $user = AuthService::currentUser();
        $campScope = ($user['role_slug'] === 'camp_manager') ? PermissionService::assignedCampIds((int) $user['id']) : null;
        $employees = (new Employee())->allScoped($campScope);
        $camps = (new Camp())->allScoped($campScope);

        $this->view('admin/employees', compact('employees', 'camps'), 'dashboard');
    }

    public function storeEmployee(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        $campId = !empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null;
        if ($user['role_slug'] === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'يجب تعيين الموظف لمخيم ضمن صلاحيتك.', 'Must assign employee to your authorized camp.'));
            $this->redirect('/admin/employees');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        if ($name === '' || !Validator::validEmail($email)) {
            $this->flash('error', t($this->lang(), 'يرجى إدخال الاسم والبريد الوظيفي الصحيح.', 'Valid employee name and email required.'));
            $this->redirect('/admin/employees');
        }
        try {
            $id = (new Employee())->create([
                'camp_id' => $campId,
                'full_name' => $name,
                'job_title' => Validator::cleanString($_POST['job_title'] ?? 'موظف ميداني', 120),
                'department' => Validator::cleanString($_POST['department'] ?? 'العمليات', 120),
                'phone' => Validator::cleanString($_POST['phone'] ?? '', 40),
                'email' => $email,
                'employment_status' => Validator::inEnum((string) ($_POST['employment_status'] ?? 'active'), ['active', 'on_leave', 'terminated'], 'active'),
                'joining_date' => date('Y-m-d'),
                'assigned_role' => Validator::cleanString($_POST['assigned_role'] ?? 'data_entry', 64),
            ]);
            AuditService::log($user, 'EMPLOYEE_CREATED', 'employee', $id, $email);
            $this->flash('success', t($this->lang(), 'تم تسجيل الموظف بنجاح.', 'Employee added successfully.'));
        } catch (\Throwable) {
            $this->flash('error', t($this->lang(), 'البريد الوظيفي مسجل مسبقًا.', 'Employee email already exists.'));
        }
        $this->redirect('/admin/employees');
    }
}
