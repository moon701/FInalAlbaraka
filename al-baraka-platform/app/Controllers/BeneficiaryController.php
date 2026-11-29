<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Validator;
use App\Models\Beneficiary;
use App\Models\Camp;
use App\Models\Document;
use App\Models\Family;
use App\Models\Guardian;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\PermissionService;

final class BeneficiaryController extends Controller
{
    public function index(): void
    {
        $user = AuthService::currentUser();
        $role = (string) ($user['role_slug'] ?? '');
        $campScope = $role === 'camp_manager' ? PermissionService::assignedCampIds((int) $user['id']) : null;

        $q = Validator::cleanString($_GET['q'] ?? '', 120);
        $familyId = !empty($_GET['family_id']) ? (int) $_GET['family_id'] : 0;
        $campId = !empty($_GET['camp_id']) ? (int) $_GET['camp_id'] : 0;
        $status = Validator::inEnum(
            (string) ($_GET['status'] ?? 'all'),
            ['all', 'active', 'sponsored', 'graduated', 'archived', 'non_archived'],
            'all'
        );

        $filters = [
            'family_id' => $familyId > 0 ? $familyId : null,
            'camp_id' => $campId > 0 ? $campId : null,
            'status' => $status,
        ];

        $beneficiaries = (new Beneficiary())->search($q !== '' ? $q : null, $campScope, null, $filters);
        $families = (new Family())->allScoped($campScope);
        $guardians = (new Guardian())->allScoped($campScope);
        $camps = (new Camp())->allScoped($campScope);
        $documentsByBeneficiary = (new Document())->forOwnersMap(
            'beneficiary_doc',
            array_map(static fn (array $row): int => (int) $row['id'], $beneficiaries)
        );

        $this->view(
            'admin/beneficiaries',
            compact(
                'beneficiaries',
                'families',
                'guardians',
                'camps',
                'q',
                'familyId',
                'campId',
                'status',
                'documentsByBeneficiary'
            ),
            'dashboard'
        );
    }

    public function store(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'beneficiaries:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإدارة المستفيدين.', 'Not authorized to manage beneficiaries.'));
            $this->redirect('/admin/beneficiaries');
        }
        $campId = !empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null;

        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'يجب اختيار مخيم ضمن نطاق صلاحيتك.', 'Must assign a camp within your authorized scope.'));
            $this->redirect('/admin/beneficiaries');
        }

        $familyId = !empty($_POST['family_id']) ? (int) $_POST['family_id'] : null;
        $guardianId = !empty($_POST['guardian_id']) ? (int) $_POST['guardian_id'] : null;

        if ($familyId !== null) {
            $fam = (new Family())->find($familyId);
            if (!$fam || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($fam['camp_id']) ? (int) $fam['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'الأسرة المحددة غير متاحة أو تقع خارج نطاق مخيمك المصرح.', 'Selected family is invalid or outside your authorized camp scope.'));
                $this->redirect('/admin/beneficiaries');
            }
        }
        if ($guardianId !== null) {
            $grd = (new Guardian())->find($guardianId);
            if (!$grd || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($grd['camp_id']) ? (int) $grd['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'الوصي المحدد غير متاح أو يقع خارج نطاق مخيمك المصرح.', 'Selected guardian is invalid or outside your authorized camp scope.'));
                $this->redirect('/admin/beneficiaries');
            }
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $nid = Validator::cleanString($_POST['national_id'] ?? '', 32);
        $dob = Validator::cleanString($_POST['date_of_birth'] ?? '', 20);
        $edu = Validator::cleanString($_POST['educational_level'] ?? '', 100);
        $loc = Validator::cleanString($_POST['general_location'] ?? '', 120);

        if ($name === '' || $nid === '' || !Validator::validDate($dob) || $edu === '') {
            $this->flash('error', t($this->lang(), 'يرجى إكمال الحقول الإلزامية وتاريخ الميلاد الصحيح.', 'Complete all required fields and valid birth date.'));
            $this->redirect('/admin/beneficiaries');
        }

        $model = new Beneficiary();
        if ($model->existsByNationalId($nid)) {
            $this->flash('error', t($this->lang(), 'يوجد مستفيد مسجل مسبقًا بنفس رقم الهوية الوطنية (منع التكرار).', 'A beneficiary with this National ID already exists (duplicate prevention).'));
            $this->redirect('/admin/beneficiaries');
        }

        try {
            $id = $model->create([
                'full_name' => $name,
                'national_id' => $nid,
                'date_of_birth' => $dob,
                'gender' => Validator::inEnum((string) ($_POST['gender'] ?? 'male'), ['male', 'female'], 'male'),
                'educational_level' => $edu,
                'is_orphan' => !empty($_POST['is_orphan']),
                'family_id' => $familyId,
                'guardian_id' => $guardianId,
                'camp_id' => $campId,
                'general_location' => $loc !== '' ? $loc : 'Gaza',
                'status' => Validator::inEnum((string) ($_POST['status'] ?? 'active'), ['active', 'sponsored', 'graduated', 'archived'], 'active'),
                'registration_date' => date('Y-m-d'),
                'notes' => Validator::cleanString($_POST['notes'] ?? '', 1000),
            ]);
        } catch (\DomainException $e) {
            $this->flash('error', $this->translateFamilySyncError($e->getMessage()));
            $this->redirect('/admin/beneficiaries');
        } catch (\PDOException $e) {
            if ((string) $e->getCode() === '23000') {
                $this->flash('error', t($this->lang(), 'يوجد مستفيد مسجل مسبقًا بنفس رقم الهوية الوطنية (منع التكرار).', 'A beneficiary with this National ID already exists (duplicate prevention).'));
                $this->redirect('/admin/beneficiaries');
            }
            throw $e;
        }

        AuditService::log($user, 'BENEFICIARY_CREATED', 'beneficiary', $id, $name);
        $this->flash('success', t($this->lang(), 'تم تسجيل المستفيد بنجاح.', 'Beneficiary registered successfully.'));
        $this->redirect('/admin/beneficiaries');
    }

    public function update(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'beneficiaries:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل المستفيدين.', 'Not authorized to update beneficiaries.'));
            $this->redirect('/admin/beneficiaries');
        }

        $model = new Beneficiary();
        $existing = $model->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'السجل غير موجود.', 'Beneficiary not found.'));
            $this->redirect('/admin/beneficiaries');
        }

        $existingCampId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        $campId = array_key_exists('camp_id', $_POST)
            ? (!empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null)
            : $existingCampId;

        if (($user['role_slug'] ?? '') === 'camp_manager') {
            if (!PermissionService::canAccessCamp($user, $existingCampId) || !PermissionService::canAccessCamp($user, $campId)) {
                $this->flash('error', t($this->lang(), 'لا تملك صلاحية تعديل مستفيد أو نقله إلى مخيم خارج نطاقك المصرح.', 'Cannot edit beneficiary or assign them to a camp outside your authorized scope.'));
                $this->redirect('/admin/beneficiaries');
            }
        }

        $existingFamilyId = !empty($existing['family_id']) ? (int) $existing['family_id'] : null;
        $hasSubmittedFamily = array_key_exists('family_id', $_POST);
        $familyId = $hasSubmittedFamily
            ? (!empty($_POST['family_id']) ? (int) $_POST['family_id'] : null)
            : $existingFamilyId;
        $guardianId = array_key_exists('guardian_id', $_POST)
            ? (!empty($_POST['guardian_id']) ? (int) $_POST['guardian_id'] : null)
            : (!empty($existing['guardian_id']) ? (int) $existing['guardian_id'] : null);

        if (($user['role_slug'] ?? '') === 'camp_manager' && $existingFamilyId !== null && $familyId !== $existingFamilyId) {
            $oldFam = (new Family())->find($existingFamilyId);
            if ($oldFam && !PermissionService::canAccessCamp($user, !empty($oldFam['camp_id']) ? (int) $oldFam['camp_id'] : null)) {
                $this->flash('error', t($this->lang(), 'لا تملك صلاحية فك أو نقل مستفيد مرتبط بأسرة خارج نطاق مخيمك المصرح.', 'Cannot detach or transfer a beneficiary linked to a family outside your authorized camp scope.'));
                $this->redirect('/admin/beneficiaries');
            }
        }
        if ($familyId !== null) {
            $fam = (new Family())->find($familyId);
            if (!$fam || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($fam['camp_id']) ? (int) $fam['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'الأسرة المحددة غير متاحة أو تقع خارج نطاق مخيمك المصرح.', 'Selected family is invalid or outside your authorized camp scope.'));
                $this->redirect('/admin/beneficiaries');
            }
        }
        if ($guardianId !== null) {
            $grd = (new Guardian())->find($guardianId);
            if (!$grd || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($grd['camp_id']) ? (int) $grd['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'الوصي المحدد غير متاح أو يقع خارج نطاق مخيمك المصرح.', 'Selected guardian is invalid or outside your authorized camp scope.'));
                $this->redirect('/admin/beneficiaries');
            }
        }

        $fullName = Validator::cleanString($_POST['full_name'] ?? $existing['full_name'], 160);
        $nid = Validator::cleanString($_POST['national_id'] ?? $existing['national_id'], 32);
        $edu = Validator::cleanString($_POST['educational_level'] ?? $existing['educational_level'], 100);
        $loc = Validator::cleanString($_POST['general_location'] ?? $existing['general_location'], 120);
        $submittedDob = array_key_exists('date_of_birth', $_POST)
            ? Validator::cleanString((string) $_POST['date_of_birth'], 20)
            : (string) $existing['date_of_birth'];

        if ($fullName === '' || $nid === '' || $edu === '' || !Validator::validDate($submittedDob)) {
            $this->flash('error', t($this->lang(), 'يرجى التحقق من الاسم ورقم الهوية والمرحلة الدراسية وتاريخ الميلاد الصحيح.', 'Verify full name, national ID, educational level, and valid birth date.'));
            $this->redirect('/admin/beneficiaries');
        }

        if ($model->existsByNationalId($nid, $id)) {
            $this->flash('error', t($this->lang(), 'رقم الهوية الوطنية مسجل لمستفيد آخر.', 'National ID belongs to another beneficiary.'));
            $this->redirect('/admin/beneficiaries');
        }

        $requestedStatus = Validator::inEnum(
            (string) ($_POST['status'] ?? $existing['status']),
            ['active', 'sponsored', 'graduated', 'archived'],
            (string) $existing['status']
        );
        if ($requestedStatus === 'archived' && !in_array((string) $existing['status'], ['active', 'sponsored', 'archived'], true)) {
            $this->flash('error', t($this->lang(), 'لا يمكن أرشفة ملف مستفيد في حالة لا يمكن استعادة حالتها الأصلية تلقائيًا (مثل: متخرج).', 'Cannot archive a beneficiary whose previous status (e.g. graduated) cannot be restored automatically.'));
            $this->redirect('/admin/beneficiaries');
        }

        try {
            $updatePayload = [
                'full_name' => $fullName,
                'national_id' => $nid,
                'date_of_birth' => $submittedDob,
                'gender' => Validator::inEnum((string) ($_POST['gender'] ?? $existing['gender']), ['male', 'female'], 'male'),
                'educational_level' => $edu,
                'is_orphan' => !empty($_POST['is_orphan']),
                'guardian_id' => $guardianId,
                'camp_id' => $campId,
                'general_location' => $loc !== '' ? $loc : $existing['general_location'],
                'status' => $requestedStatus,
                'notes' => Validator::cleanString($_POST['notes'] ?? ($existing['notes'] ?? ''), 1000),
            ];
            if ($hasSubmittedFamily) {
                $updatePayload['family_id'] = $familyId;
                $updatePayload['expected_family_id'] = $existingFamilyId;
            }
            $syncRes = $model->updateBeneficiary($id, $updatePayload);
        } catch (\DomainException $e) {
            $this->flash('error', $this->translateFamilySyncError($e->getMessage()));
            $this->redirect('/admin/beneficiaries');
        } catch (\PDOException $e) {
            if ((string) $e->getCode() === '23000') {
                $this->flash('error', t($this->lang(), 'رقم الهوية الوطنية مسجل لمستفيد آخر.', 'National ID belongs to another beneficiary.'));
                $this->redirect('/admin/beneficiaries');
            }
            throw $e;
        }

        AuditService::log($user, 'BENEFICIARY_UPDATED', 'beneficiary', $id, $fullName);
        if (!empty($syncRes['mismatch_warning'])) {
            $this->flash('success', t(
                $this->lang(),
                'تم تحديث بيانات المستفيد، مع التنبيه بوجود ارتباط قديم غير متطابق في سجل أفراد الأسر لم يُحذف حفاظًا على التاريخ؛ يرجى مراجعته من صفحة الأسر.',
                'Beneficiary updated, with notice of an existing mismatched legacy link in family_members that was preserved; please reconcile it from the Families page.'
            ));
        } else {
            $this->flash('success', t($this->lang(), 'تم تحديث بيانات المستفيد بنجاح.', 'Beneficiary updated cleanly.'));
        }
        $this->redirect('/admin/beneficiaries');
    }

    public function archive(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'beneficiaries:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بأرشفة المستفيدين.', 'Not authorized to archive beneficiaries.'));
            $this->redirect('/admin/beneficiaries');
        }

        $model = new Beneficiary();
        $existing = $model->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'السجل غير موجود.', 'Beneficiary not found.'));
            $this->redirect('/admin/beneficiaries');
        }

        $campId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية أرشفة مستفيد خارج مخيمك المصرح.', 'Not authorized to archive a beneficiary outside your assigned camp.'));
            $this->redirect('/admin/beneficiaries');
        }

        $res = $model->archiveBeneficiary($id);
        if (!$res['ok']) {
            $err = match ($res['error'] ?? '') {
                'already_archived' => t($this->lang(), 'ملف المستفيد مؤرشف مسبقًا.', 'Beneficiary record is already archived.'),
                'unrestorable_status' => t($this->lang(), 'لا يُسمح بأرشفة المستفيد في حالته الحالية (مثل: متخرج) لأن استعادته ستفقد حالته الأصلية دون عمود حفظ مخصص في قاعدة البيانات.', 'Cannot archive a beneficiary in this status (e.g. graduated) because restoring would lose the original status.'),
                default => t($this->lang(), 'السجل غير موجود.', 'Beneficiary not found.'),
            };
            $this->flash('error', $err);
            $this->redirect('/admin/beneficiaries');
        }

        // Historical relationships (sponsorships, donations, family_id, guardian_id, family_members, documents) remain untouched.
        AuditService::log($user, 'BENEFICIARY_ARCHIVED', 'beneficiary', $id, (string) $existing['beneficiary_code'] . ' from=' . ($res['previous_status'] ?? ''));
        $this->flash('success', t($this->lang(), 'تمت أرشفة ملف المستفيد مع الحفاظ على كافة علاقاته وسجلاته التاريخية.', 'Beneficiary archived while preserving all historical relationships and records.'));
        $this->redirect('/admin/beneficiaries');
    }

    public function restore(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'beneficiaries:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح باستعادة المستفيدين.', 'Not authorized to restore beneficiaries.'));
            $this->redirect('/admin/beneficiaries');
        }

        $model = new Beneficiary();
        $existing = $model->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'السجل غير موجود.', 'Beneficiary not found.'));
            $this->redirect('/admin/beneficiaries');
        }

        $campId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية استعادة مستفيد خارج مخيمك المصرح.', 'Not authorized to restore a beneficiary outside your assigned camp.'));
            $this->redirect('/admin/beneficiaries');
        }

        $res = $model->restoreBeneficiary($id);
        if (!$res['ok']) {
            $err = match ($res['error'] ?? '') {
                'not_archived' => t($this->lang(), 'ملف المستفيد ليس مؤرشفًا حاليًا، لذا لم يتم تغيير حالته.', 'Beneficiary record is not archived; status left unchanged.'),
                default => t($this->lang(), 'السجل غير موجود.', 'Beneficiary not found.'),
            };
            $this->flash('error', $err);
            $this->redirect('/admin/beneficiaries');
        }

        $targetStatus = (string) ($res['status'] ?? 'active');
        AuditService::log($user, 'BENEFICIARY_RESTORED', 'beneficiary', $id, $targetStatus);
        $this->flash('success', t($this->lang(), 'تمت استعادة ملف المستفيد بنجاح.', 'Beneficiary restored successfully.'));
        $this->redirect('/admin/beneficiaries');
    }

    private function translateFamilySyncError(string $code): string
    {
        return match ($code) {
            'family_not_found' => t($this->lang(), 'الأسرة المحددة غير موجودة.', 'Selected family was not found.'),
            'beneficiary_not_found' => t($this->lang(), 'السجل غير موجود.', 'Beneficiary not found.'),
            'beneficiary_family_mismatch' => t(
                $this->lang(),
                'تعذر تغيير الأسرة لوجود ارتباط تاريخي غير متطابق في سجل أفراد الأسر؛ يرجى اختيار الأسرة المطابقة أو فصل الارتباط المتعارض من صفحة الأسر أولًا دون حذف البيانات.',
                'Cannot change family because a conflicting historical link exists in family_members; please select the matching family or unlink the conflicting member record from the Families page first.'
            ),
            'beneficiary_family_changed_concurrently' => t(
                $this->lang(),
                'تم تعديل ارتباط الأسرة لهذا المستفيد عبر طلب متزامن آخر. يرجى تحديث الصفحة والمحاولة مجددًا.',
                'The family link for this beneficiary was modified by a concurrent request. Please refresh and try again.'
            ),
            default => t($this->lang(), 'تعذر إتمام ربط المستفيد بالأسرة.', 'Unable to complete beneficiary family synchronization.'),
        };
    }
}
