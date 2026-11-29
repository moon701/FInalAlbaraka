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

final class FamilyController extends Controller
{
    public function families(): void
    {
        $user = AuthService::currentUser();
        $campScope = ($user['role_slug'] === 'camp_manager') ? PermissionService::assignedCampIds((int) $user['id']) : null;

        $q = Validator::cleanString($_GET['q'] ?? '', 120);
        $campId = !empty($_GET['camp_id']) ? (int) $_GET['camp_id'] : 0;
        $archived = Validator::inEnum((string) ($_GET['archived'] ?? 'all'), ['all', '0', '1'], 'all');
        $humanitarianStatus = Validator::inEnum(
            (string) ($_GET['humanitarian_status'] ?? 'all'),
            ['all', 'critical', 'high_need', 'stable', 'supported'],
            'all'
        );

        $families = (new Family())->allScoped($campScope, null, [
            'q' => $q !== '' ? $q : null,
            'camp_id' => $campId > 0 ? $campId : null,
            'archived' => $archived,
            'humanitarian_status' => $humanitarianStatus,
        ]);
        $guardians = (new Guardian())->allScoped($campScope);
        $camps = (new Camp())->allScoped($campScope);
        $beneficiaries = (new Beneficiary())->search(null, $campScope);
        $documentsByFamily = (new Document())->forOwnersMap(
            'family_doc',
            array_map(static fn (array $row): int => (int) $row['id'], $families)
        );

        $this->view(
            'admin/families',
            compact(
                'families',
                'guardians',
                'camps',
                'beneficiaries',
                'documentsByFamily',
                'q',
                'campId',
                'archived',
                'humanitarianStatus'
            ),
            'dashboard'
        );
    }

    public function storeFamily(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإدارة الأسر.', 'Not authorized to manage families.'));
            $this->redirect('/admin/families');
        }
        $campId = !empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'يجب تحديد مخيم ضمن نطاق صلاحيتك.', 'Must assign an authorized camp.'));
            $this->redirect('/admin/families');
        }

        $guardianId = !empty($_POST['guardian_id']) ? (int) $_POST['guardian_id'] : null;
        if ($guardianId !== null) {
            $grd = (new Guardian())->find($guardianId);
            if (!$grd || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($grd['camp_id']) ? (int) $grd['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'الوصي المحدد غير متاح أو يقع خارج نطاق مخيمك المصرح.', 'Selected guardian is invalid or outside your authorized camp scope.'));
                $this->redirect('/admin/families');
            }
        }

        $headName = Validator::cleanString($_POST['head_name'] ?? '', 160);
        if ($headName === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال اسم رب الأسرة.', 'Family head name is required.'));
            $this->redirect('/admin/families');
        }

        $fid = (new Family())->create([
            'guardian_id' => $guardianId,
            'camp_id' => $campId,
            'head_name' => $headName,
            'family_size' => max(1, (int) ($_POST['family_size'] ?? 1)),
            'children_count' => max(0, (int) ($_POST['children_count'] ?? 0)),
            'general_location' => Validator::cleanString($_POST['general_location'] ?? 'غزة', 120) ?: 'غزة',
            'humanitarian_status' => Validator::inEnum((string) ($_POST['humanitarian_status'] ?? 'high_need'), ['critical', 'high_need', 'stable', 'supported'], 'high_need'),
            'housing_condition' => Validator::cleanString($_POST['housing_condition'] ?? '', 200),
            'assistance_history' => Validator::cleanString($_POST['assistance_history'] ?? '', 255),
            'notes' => Validator::cleanString($_POST['notes'] ?? '', 1000),
        ]);
        AuditService::log($user, 'FAMILY_CREATED', 'family', $fid, $headName);
        $this->flash('success', t($this->lang(), 'تم تسجيل ملف الأسرة بنجاح.', 'Family record registered.'));
        $this->redirect('/admin/families');
    }

    public function updateFamily(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل الأسر.', 'Not authorized to update families.'));
            $this->redirect('/admin/families');
        }

        $model = new Family();
        $existing = $model->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'ملف الأسرة غير موجود.', 'Family record not found.'));
            $this->redirect('/admin/families');
        }

        $existingCampId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        $campId = array_key_exists('camp_id', $_POST)
            ? (!empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null)
            : $existingCampId;

        if (($user['role_slug'] ?? '') === 'camp_manager') {
            if (!PermissionService::canAccessCamp($user, $existingCampId) || !PermissionService::canAccessCamp($user, $campId)) {
                $this->flash('error', t($this->lang(), 'لا تملك صلاحية تعديل هذه الأسرة أو نقلها خارج مخيمك المصرح.', 'Cannot update family or move it outside your authorized camp scope.'));
                $this->redirect('/admin/families');
            }
        }

        $guardianId = array_key_exists('guardian_id', $_POST)
            ? (!empty($_POST['guardian_id']) ? (int) $_POST['guardian_id'] : null)
            : (!empty($existing['guardian_id']) ? (int) $existing['guardian_id'] : null);

        if ($guardianId !== null) {
            $grd = (new Guardian())->find($guardianId);
            if (!$grd || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($grd['camp_id']) ? (int) $grd['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'الوصي المحدد غير متاح أو يقع خارج نطاق مخيمك المصرح.', 'Selected guardian is invalid or outside your authorized camp scope.'));
                $this->redirect('/admin/families');
            }
        }

        $headName = Validator::cleanString($_POST['head_name'] ?? $existing['head_name'], 160);
        if ($headName === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال اسم رب الأسرة.', 'Family head name is required.'));
            $this->redirect('/admin/families');
        }

        $loc = Validator::cleanString($_POST['general_location'] ?? $existing['general_location'], 120);

        $model->updateFamily($id, [
            'guardian_id' => $guardianId,
            'camp_id' => $campId,
            'head_name' => $headName,
            'family_size' => max(1, (int) ($_POST['family_size'] ?? $existing['family_size'])),
            'children_count' => max(0, (int) ($_POST['children_count'] ?? $existing['children_count'])),
            'general_location' => $loc !== '' ? $loc : (string) $existing['general_location'],
            'humanitarian_status' => Validator::inEnum((string) ($_POST['humanitarian_status'] ?? $existing['humanitarian_status']), ['critical', 'high_need', 'stable', 'supported'], (string) $existing['humanitarian_status']),
            'housing_condition' => Validator::cleanString($_POST['housing_condition'] ?? ($existing['housing_condition'] ?? ''), 200),
            'assistance_history' => Validator::cleanString($_POST['assistance_history'] ?? ($existing['assistance_history'] ?? ''), 255),
            'notes' => Validator::cleanString($_POST['notes'] ?? ($existing['notes'] ?? ''), 1000),
            'archived' => !empty($existing['archived']),
        ]);

        AuditService::log($user, 'FAMILY_UPDATED', 'family', $id, $headName);
        $this->flash('success', t($this->lang(), 'تم تحديث بيانات الأسرة بنجاح.', 'Family record updated successfully.'));
        $this->redirect('/admin/families');
    }

    public function archiveFamily(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بأرشفة الأسر.', 'Not authorized to archive families.'));
            $this->redirect('/admin/families');
        }

        $model = new Family();
        $existing = $model->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'ملف الأسرة غير موجود.', 'Family record not found.'));
            $this->redirect('/admin/families');
        }
        $campId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية أرشفة أسرة خارج مخيمك المصرح.', 'Not authorized to archive a family outside your assigned camp.'));
            $this->redirect('/admin/families');
        }

        $model->setArchived($id, true);
        AuditService::log($user, 'FAMILY_ARCHIVED', 'family', $id, (string) $existing['family_code']);
        $this->flash('success', t($this->lang(), 'تمت أرشفة ملف الأسرة مع صون سجلات الأيتام والأفراد والوثائق.', 'Family archived while preserving linked beneficiaries, members, and documents.'));
        $this->redirect('/admin/families');
    }

    public function restoreFamily(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح باستعادة الأسر.', 'Not authorized to restore families.'));
            $this->redirect('/admin/families');
        }

        $model = new Family();
        $existing = $model->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'ملف الأسرة غير موجود.', 'Family record not found.'));
            $this->redirect('/admin/families');
        }
        $campId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية استعادة أسرة خارج مخيمك المصرح.', 'Not authorized to restore a family outside your assigned camp.'));
            $this->redirect('/admin/families');
        }

        $model->setArchived($id, false);
        AuditService::log($user, 'FAMILY_RESTORED', 'family', $id, (string) $existing['family_code']);
        $this->flash('success', t($this->lang(), 'تمت استعادة ملف الأسرة بنجاح.', 'Family restored successfully.'));
        $this->redirect('/admin/families');
    }

    public function addMember(array $params): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإدارة أفراد الأسر.', 'Not authorized to manage family members.'));
            $this->redirect('/admin/families');
        }
        $fid = (int) ($params['id'] ?? 0);
        $model = new Family();
        $fam = $model->find($fid);
        if (!$fam || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($fam['camp_id']) ? (int) $fam['camp_id'] : null))) {
            $this->flash('error', t($this->lang(), 'الأسرة غير متاحة ضمن نطاقك.', 'Family not accessible in your scope.'));
            $this->redirect('/admin/families');
        }

        $beneficiaryId = !empty($_POST['beneficiary_id']) ? (int) $_POST['beneficiary_id'] : null;
        $memberName = Validator::cleanString($_POST['member_name'] ?? '', 160);
        $rel = Validator::cleanString($_POST['relationship'] ?? '', 64);
        $ageRaw = trim((string) ($_POST['age'] ?? ''));

        if ($beneficiaryId !== null) {
            $ben = (new Beneficiary())->find($beneficiaryId);
            if (!$ben || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($ben['camp_id']) ? (int) $ben['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'المستفيد المحدد غير متاح ضمن نطاقك المصرح.', 'Selected beneficiary is invalid or outside your authorized scope.'));
                $this->redirect('/admin/families');
            }
            if ($ben['family_id'] !== null && (int) $ben['family_id'] !== $fid) {
                $this->flash('error', $this->translateMemberDomainError('beneficiary_belongs_to_other_family'));
                $this->redirect('/admin/families');
            }
            if ($model->beneficiaryLinkedInFamily($fid, $beneficiaryId)) {
                $this->flash('error', $this->translateMemberDomainError('beneficiary_already_in_family'));
                $this->redirect('/admin/families');
            }
            if ($memberName === '') {
                $memberName = (string) $ben['full_name'];
            }
        }

        if ($memberName === '' || $rel === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال اسم الفرد وصلة القرابة.', 'Member name and relationship required.'));
            $this->redirect('/admin/families');
        }
        if ($ageRaw !== '' && (!is_numeric($ageRaw) || (int) $ageRaw < 0 || (int) $ageRaw > 120)) {
            $this->flash('error', t($this->lang(), 'قيمة العمر غير صالحة.', 'Invalid age value.'));
            $this->redirect('/admin/families');
        }
        if ($model->memberExistsInFamily($fid, $memberName, $rel)) {
            $this->flash('error', t($this->lang(), 'يوجد فرد مسجل بنفس الاسم وصلة القرابة داخل هذه الأسرة (منع التكرار).', 'A member with the same name and relationship already exists in this family (duplicate prevention).'));
            $this->redirect('/admin/families');
        }

        try {
            $model->addMember($fid, [
                'beneficiary_id' => $beneficiaryId,
                'member_name' => $memberName,
                'relationship' => $rel,
                'age' => $ageRaw !== '' ? (int) $ageRaw : null,
                'health_notes' => Validator::cleanString($_POST['health_notes'] ?? '', 255),
            ]);
        } catch (\DomainException $e) {
            $this->flash('error', $this->translateMemberDomainError($e->getMessage()));
            $this->redirect('/admin/families');
        }

        AuditService::log($user, 'FAMILY_MEMBER_ADDED', 'family', $fid, $memberName);
        $this->flash('success', t($this->lang(), 'تمت إضافة فرد الأسرة بنجاح.', 'Family member added.'));
        $this->redirect('/admin/families');
    }

    public function updateMember(array $params): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل أفراد الأسر.', 'Not authorized to update family members.'));
            $this->redirect('/admin/families');
        }
        $fid = (int) ($params['id'] ?? 0);
        $memberId = (int) ($params['memberId'] ?? 0);

        $model = new Family();
        $fam = $model->find($fid);
        if (!$fam || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($fam['camp_id']) ? (int) $fam['camp_id'] : null))) {
            $this->flash('error', t($this->lang(), 'الأسرة غير متاحة ضمن نطاقك.', 'Family not accessible in your scope.'));
            $this->redirect('/admin/families');
        }
        $existingMember = $model->findMember($memberId, $fid);
        if (!$existingMember) {
            $this->flash('error', t($this->lang(), 'سجل فرد الأسرة غير موجود.', 'Family member record not found.'));
            $this->redirect('/admin/families');
        }

        $beneficiaryId = array_key_exists('beneficiary_id', $_POST)
            ? (!empty($_POST['beneficiary_id']) ? (int) $_POST['beneficiary_id'] : null)
            : (!empty($existingMember['beneficiary_id']) ? (int) $existingMember['beneficiary_id'] : null);
        $memberName = Validator::cleanString($_POST['member_name'] ?? $existingMember['member_name'], 160);
        $rel = Validator::cleanString($_POST['relationship'] ?? $existingMember['relationship'], 64);
        $ageRaw = array_key_exists('age', $_POST) ? trim((string) $_POST['age']) : (string) ($existingMember['age'] ?? '');

        if ($beneficiaryId !== null) {
            $ben = (new Beneficiary())->find($beneficiaryId);
            if (!$ben || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($ben['camp_id']) ? (int) $ben['camp_id'] : null))) {
                $this->flash('error', t($this->lang(), 'المستفيد المحدد غير متاح ضمن نطاقك المصرح.', 'Selected beneficiary is invalid or outside your authorized scope.'));
                $this->redirect('/admin/families');
            }
            if ($ben['family_id'] !== null && (int) $ben['family_id'] !== $fid) {
                $this->flash('error', $this->translateMemberDomainError('beneficiary_belongs_to_other_family'));
                $this->redirect('/admin/families');
            }
            if ($model->beneficiaryLinkedInFamily($fid, $beneficiaryId, $memberId)) {
                $this->flash('error', t($this->lang(), 'هذا المستفيد مرتبط بفرد آخر في هذه الأسرة.', 'This beneficiary is already linked to another member row in this family.'));
                $this->redirect('/admin/families');
            }
        }

        if ($memberName === '' || $rel === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال اسم الفرد وصلة القرابة.', 'Member name and relationship required.'));
            $this->redirect('/admin/families');
        }
        if ($ageRaw !== '' && (!is_numeric($ageRaw) || (int) $ageRaw < 0 || (int) $ageRaw > 120)) {
            $this->flash('error', t($this->lang(), 'قيمة العمر غير صالحة.', 'Invalid age value.'));
            $this->redirect('/admin/families');
        }
        if ($model->memberExistsInFamily($fid, $memberName, $rel, $memberId)) {
            $this->flash('error', t($this->lang(), 'يوجد فرد آخر بنفس الاسم وصلة القرابة داخل هذه الأسرة.', 'Another member with the same name and relationship already exists in this family.'));
            $this->redirect('/admin/families');
        }

        try {
            $model->updateMember($memberId, $fid, [
                'beneficiary_id' => $beneficiaryId,
                'member_name' => $memberName,
                'relationship' => $rel,
                'age' => $ageRaw !== '' ? (int) $ageRaw : null,
                'health_notes' => Validator::cleanString($_POST['health_notes'] ?? ($existingMember['health_notes'] ?? ''), 255),
            ]);
        } catch (\DomainException $e) {
            $this->flash('error', $this->translateMemberDomainError($e->getMessage()));
            $this->redirect('/admin/families');
        }

        AuditService::log($user, 'FAMILY_MEMBER_UPDATED', 'family', $fid, $memberName);
        $this->flash('success', t($this->lang(), 'تم تحديث بيانات فرد الأسرة بنجاح.', 'Family member updated successfully.'));
        $this->redirect('/admin/families');
    }

    public function removeMember(array $params): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'families:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بفصل أفراد الأسر.', 'Not authorized to unlink family members.'));
            $this->redirect('/admin/families');
        }
        $fid = (int) ($params['id'] ?? 0);
        $memberId = (int) ($params['memberId'] ?? 0);

        $model = new Family();
        $fam = $model->find($fid);
        if (!$fam || (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($fam['camp_id']) ? (int) $fam['camp_id'] : null))) {
            $this->flash('error', t($this->lang(), 'الأسرة غير متاحة ضمن نطاقك.', 'Family not accessible in your scope.'));
            $this->redirect('/admin/families');
        }

        $res = $model->unlinkMemberFromFamily($memberId, $fid);
        if (!$res['unlinked']) {
            $this->flash('error', t($this->lang(), 'سجل فرد الأسرة غير موجود.', 'Family member record not found.'));
            $this->redirect('/admin/families');
        }

        AuditService::log(
            $user,
            'FAMILY_MEMBER_UNLINKED',
            'family',
            $fid,
            $res['member_name'] . ($res['beneficiary_id'] ? ' (beneficiary #' . $res['beneficiary_id'] . ' preserved)' : '')
        );
        $this->flash('success', t($this->lang(), 'تمت إزالة ارتباط الفرد بالأسرة مع بقاء كافة سجلات المستفيد والكفالات التاريخية سليمة.', 'Member unlinked from family cleanly while preserving all beneficiary and sponsorship history.'));
        $this->redirect('/admin/families');
    }

    public function guardians(): void
    {
        $user = AuthService::currentUser();
        $campScope = ($user['role_slug'] === 'camp_manager') ? PermissionService::assignedCampIds((int) $user['id']) : null;

        $q = Validator::cleanString($_GET['q'] ?? '', 120);
        $campId = !empty($_GET['camp_id']) ? (int) $_GET['camp_id'] : 0;
        $status = Validator::inEnum(
            (string) ($_GET['status'] ?? 'all'),
            ['all', 'active', 'pending_review', 'archived', 'non_archived'],
            'all'
        );

        $guardians = (new Guardian())->allScoped($campScope, [
            'q' => $q !== '' ? $q : null,
            'camp_id' => $campId > 0 ? $campId : null,
            'status' => $status,
        ]);
        $camps = (new Camp())->allScoped($campScope);

        $this->view('admin/guardians', compact('guardians', 'camps', 'q', 'campId', 'status'), 'dashboard');
    }

    public function storeGuardian(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'guardians:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بإدارة الأوصياء.', 'Not authorized to manage guardians.'));
            $this->redirect('/admin/guardians');
        }
        $campId = !empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'يجب ربط الوصي بمخيم مصرح لك.', 'Assign guardian to an authorized camp.'));
            $this->redirect('/admin/guardians');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $nid = Validator::cleanString($_POST['national_id'] ?? '', 32);
        $phone = Validator::cleanString($_POST['phone'] ?? '', 40);
        $rel = Validator::cleanString($_POST['relationship'] ?? '', 64);
        if ($name === '' || $nid === '' || $phone === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال الاسم ورقم الهوية والهاتف.', 'Full name, national ID, and phone are required.'));
            $this->redirect('/admin/guardians');
        }

        $gModel = new Guardian();
        if ($gModel->existsByNationalId($nid)) {
            $this->flash('error', t($this->lang(), 'رقم الهوية الوطنية مسجل لوصي آخر بالفعل.', 'National ID already exists for another guardian.'));
            $this->redirect('/admin/guardians');
        }

        try {
            $gid = $gModel->create([
                'camp_id' => $campId,
                'full_name' => $name,
                'national_id' => $nid,
                'phone' => $phone,
                'alt_phone' => Validator::cleanString($_POST['alt_phone'] ?? '', 40),
                'relationship' => $rel ?: 'الأم / Mother',
                'general_location' => Validator::cleanString($_POST['general_location'] ?? 'غزة', 120) ?: 'غزة',
                'status' => Validator::inEnum((string) ($_POST['status'] ?? 'active'), ['active', 'pending_review', 'archived'], 'active'),
            ]);
        } catch (\PDOException $e) {
            if ((string) $e->getCode() === '23000') {
                $this->flash('error', t($this->lang(), 'رقم الهوية الوطنية مسجل لوصي آخر بالفعل.', 'National ID already exists for another guardian.'));
                $this->redirect('/admin/guardians');
            }
            throw $e;
        }

        AuditService::log($user, 'GUARDIAN_CREATED', 'guardian', $gid, $name);
        $this->flash('success', t($this->lang(), 'تم تسجيل الوصي بنجاح.', 'Guardian registered successfully.'));
        $this->redirect('/admin/guardians');
    }

    public function updateGuardian(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'guardians:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل الأوصياء.', 'Not authorized to update guardians.'));
            $this->redirect('/admin/guardians');
        }

        $gModel = new Guardian();
        $existing = $gModel->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'سجل الوصي غير موجود.', 'Guardian record not found.'));
            $this->redirect('/admin/guardians');
        }

        $existingCampId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        $campId = array_key_exists('camp_id', $_POST)
            ? (!empty($_POST['camp_id']) ? (int) $_POST['camp_id'] : null)
            : $existingCampId;

        if (($user['role_slug'] ?? '') === 'camp_manager') {
            if (!PermissionService::canAccessCamp($user, $existingCampId) || !PermissionService::canAccessCamp($user, $campId)) {
                $this->flash('error', t($this->lang(), 'لا تملك صلاحية تعديل هذا الوصي أو نقله خارج مخيمك المصرح.', 'Cannot update guardian or move them outside your authorized camp scope.'));
                $this->redirect('/admin/guardians');
            }
        }

        $name = Validator::cleanString($_POST['full_name'] ?? $existing['full_name'], 160);
        $nid = Validator::cleanString($_POST['national_id'] ?? $existing['national_id'], 32);
        $phone = Validator::cleanString($_POST['phone'] ?? $existing['phone'], 40);
        $rel = Validator::cleanString($_POST['relationship'] ?? $existing['relationship'], 64);
        $loc = Validator::cleanString($_POST['general_location'] ?? $existing['general_location'], 120);

        if ($name === '' || $nid === '' || $phone === '' || $rel === '') {
            $this->flash('error', t($this->lang(), 'يرجى إكمال الاسم ورقم الهوية والهاتف وصلة القرابة.', 'Full name, national ID, phone, and relationship are required.'));
            $this->redirect('/admin/guardians');
        }

        if ($gModel->existsByNationalId($nid, $id)) {
            $this->flash('error', t($this->lang(), 'رقم الهوية الوطنية مسجل لوصي آخر.', 'National ID belongs to another guardian.'));
            $this->redirect('/admin/guardians');
        }

        $currentStatus = (string) ($existing['status'] ?? '');
        $requestedStatus = Validator::inEnum(
            (string) ($_POST['status'] ?? $currentStatus),
            ['active', 'pending_review', 'archived'],
            $currentStatus
        );
        if ($requestedStatus === 'archived' && !in_array($currentStatus, ['active', 'archived'], true)) {
            $this->flash('error', t(
                $this->lang(),
                'لا يمكن تحويل وصي بحالة قيد المراجعة إلى الأرشيف مباشرةً لأن الحالة السابقة لا يمكن استعادتها تلقائيًا دون تعديل قاعدة البيانات.',
                'Cannot archive a guardian in pending_review status because the prior status cannot be restored automatically without a schema change.'
            ));
            $this->redirect('/admin/guardians');
        }

        try {
            // Preserves 1:1 user_id <-> users.guardian_id link established in P0-1.
            $gModel->updateGuardian($id, [
                'camp_id' => $campId,
                'full_name' => $name,
                'national_id' => $nid,
                'phone' => $phone,
                'alt_phone' => Validator::cleanString($_POST['alt_phone'] ?? ($existing['alt_phone'] ?? ''), 40),
                'relationship' => $rel,
                'general_location' => $loc !== '' ? $loc : (string) $existing['general_location'],
                'status' => $requestedStatus,
            ]);
        } catch (\PDOException $e) {
            if ((string) $e->getCode() === '23000') {
                $this->flash('error', t($this->lang(), 'رقم الهوية الوطنية مسجل لوصي آخر.', 'National ID belongs to another guardian.'));
                $this->redirect('/admin/guardians');
            }
            throw $e;
        }

        AuditService::log($user, 'GUARDIAN_UPDATED', 'guardian', $id, $name);
        $this->flash('success', t($this->lang(), 'تم تحديث بيانات الوصي بنجاح مع الحفاظ على الربط المحاسبي والحساب المرتبط.', 'Guardian updated successfully while preserving linked records and account binding.'));
        $this->redirect('/admin/guardians');
    }

    public function archiveGuardian(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'guardians:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بأرشفة الأوصياء.', 'Not authorized to archive guardians.'));
            $this->redirect('/admin/guardians');
        }

        $gModel = new Guardian();
        $existing = $gModel->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'سجل الوصي غير موجود.', 'Guardian record not found.'));
            $this->redirect('/admin/guardians');
        }

        $campId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية أرشفة وصي خارج مخيمك المصرح.', 'Not authorized to archive a guardian outside your assigned camp.'));
            $this->redirect('/admin/guardians');
        }

        $res = $gModel->archiveGuardianSafely($id);
        if (!$res['ok']) {
            if (($res['error'] ?? '') === 'already_archived') {
                $this->flash('error', t($this->lang(), 'ملف الوصي مؤرشف بالفعل ولا يمكن تكرار أرشفته.', 'Guardian profile is already archived.'));
            } elseif (($res['error'] ?? '') === 'pending_review_cannot_archive') {
                $this->flash('error', t(
                    $this->lang(),
                    'لا يمكن أرشفة وصي بحالة قيد المراجعة لأن استعادته لاحقًا ستتعذر دون حفظ الحالة السابقة في قاعدة البيانات.',
                    'Cannot archive a guardian in pending_review status because the prior status cannot be restored safely without a schema change.'
                ));
            } else {
                $this->flash('error', t($this->lang(), 'سجل الوصي غير موجود.', 'Guardian record not found.'));
            }
            $this->redirect('/admin/guardians');
        }

        AuditService::log($user, 'GUARDIAN_ARCHIVED', 'guardian', $id, (string) ($res['row']['guardian_code'] ?? $existing['guardian_code']));
        $this->flash('success', t($this->lang(), 'تمت أرشفة ملف الوصي مع صون ارتباطاته التاريخية بالأسر والأيتام والحسابات.', 'Guardian archived while preserving linked families, children, requests, and user binding.'));
        $this->redirect('/admin/guardians');
    }

    public function restoreGuardian(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'guardians:write')) {
            $this->flash('error', t($this->lang(), 'غير مصرح باستعادة الأوصياء.', 'Not authorized to restore guardians.'));
            $this->redirect('/admin/guardians');
        }

        $gModel = new Guardian();
        $existing = $gModel->find($id);
        if (!$existing) {
            $this->flash('error', t($this->lang(), 'سجل الوصي غير موجود.', 'Guardian record not found.'));
            $this->redirect('/admin/guardians');
        }

        $campId = !empty($existing['camp_id']) ? (int) $existing['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $campId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية استعادة وصي خارج مخيمك المصرح.', 'Not authorized to restore a guardian outside your assigned camp.'));
            $this->redirect('/admin/guardians');
        }

        $res = $gModel->restoreGuardianSafely($id);
        if (!$res['ok']) {
            if (($res['error'] ?? '') === 'not_archived') {
                $this->flash('error', t($this->lang(), 'ملف الوصي ليس في حالة الأرشفة ولا يمكن استعادته.', 'Guardian profile is not archived and cannot be restored.'));
            } else {
                $this->flash('error', t($this->lang(), 'سجل الوصي غير موجود.', 'Guardian record not found.'));
            }
            $this->redirect('/admin/guardians');
        }

        AuditService::log($user, 'GUARDIAN_RESTORED', 'guardian', $id, (string) ($res['row']['guardian_code'] ?? $existing['guardian_code']));
        $this->flash('success', t($this->lang(), 'تمت استعادة ملف الوصي إلى الحالة النشطة.', 'Guardian restored to active status.'));
        $this->redirect('/admin/guardians');
    }

    public function guardianRequests(): void
    {
        $user = AuthService::currentUser();
        $campScope = ($user['role_slug'] === 'camp_manager') ? PermissionService::assignedCampIds((int) $user['id']) : null;
        $requests = (new Guardian())->requests(null, $campScope);
        $this->view('admin/guardian_requests', compact('requests'), 'dashboard');
    }

    public function reviewGuardianRequest(array $params): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'guardian_requests:manage')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بمراجعة طلبات الأوصياء.', 'Not authorized to review guardian requests.'));
            $this->redirect('/admin/guardian-requests');
        }

        $id = (int) ($params['id'] ?? 0);
        $guardianModel = new Guardian();
        $req = $guardianModel->findRequestWithCamp($id);
        if (!$req) {
            $this->flash('error', t($this->lang(), 'طلب الوصي غير موجود.', 'Guardian request not found.'));
            $this->redirect('/admin/guardian-requests');
        }

        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, !empty($req['camp_id']) ? (int) $req['camp_id'] : null)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية مراجعة طلب وصي خارج مخيمك المصرح.', 'Not authorized to review a guardian request outside your assigned camp.'));
            $this->redirect('/admin/guardian-requests');
        }

        $status = Validator::inEnum((string) ($_POST['status'] ?? 'in_review'), ['pending', 'in_review', 'approved', 'rejected'], 'in_review');
        $notes = Validator::cleanString($_POST['staff_notes'] ?? '', 1000);

        $guardianModel->reviewRequest($id, $status, $notes);
        AuditService::log($user, 'GUARDIAN_REQUEST_REVIEWED', 'guardian_request', $id, $status);
        $this->flash('success', t($this->lang(), 'تم تحديث حالة طلب الوصي.', 'Guardian request updated.'));
        $this->redirect('/admin/guardian-requests');
    }

    public function submitSelfGuardianRequest(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!$user || $user['role_slug'] !== 'guardian' || empty($user['guardian_id'])) {
            $this->flash('error', t($this->lang(), 'الحساب غير مرتبط بملف وصي مصرح.', 'Account not linked to a guardian profile.'));
            $this->redirect('/portal');
        }

        $gModel = new Guardian();
        $guardian = $gModel->find((int) $user['guardian_id']);
        if (!$guardian) {
            $this->flash('error', t($this->lang(), 'ملف الوصي المرتبط بالحساب غير موجود.', 'Linked guardian profile was not found.'));
            $this->redirect('/portal');
        }
        if ((string) ($guardian['status'] ?? '') === 'archived') {
            AuditService::log($user, 'GUARDIAN_SELF_REQUEST_BLOCKED', 'guardian', (int) $guardian['id'], 'archived_guardian_blocked');
            $this->flash('error', t(
                $this->lang(),
                'ملف الوصي مؤرشف حاليًا ولا يمكن تقديم طلبات دعم جديدة، بينما تبقى البيانات والطلبات السابقة متاحة للاطلاع فقط.',
                'Your guardian profile is archived and cannot submit new support requests; existing records remain read-only.'
            ));
            $this->redirect('/portal');
        }

        $subject = Validator::cleanString($_POST['subject'] ?? '', 200);
        $details = Validator::cleanString($_POST['details'] ?? '', 1500);
        $rtype = Validator::inEnum((string) ($_POST['request_type'] ?? 'assistance'), ['profile_update', 'assistance', 'school_support', 'medical_support', 'other'], 'assistance');

        if ($subject === '' || $details === '') {
            $this->flash('error', t($this->lang(), 'يرجى كتابة موضوع وتفاصيل الطلب.', 'Please provide request subject and details.'));
            $this->redirect('/portal');
        }
        $id = $gModel->createRequest((int) $user['guardian_id'], (int) $user['id'], [
            'request_type' => $rtype,
            'subject' => $subject,
            'details' => $details,
        ]);
        AuditService::log($user, 'GUARDIAN_SELF_REQUEST', 'guardian_request', $id, $subject);
        $this->flash('success', t($this->lang(), 'تم إرسال طلب الدعم إلى الفريق الاجتماعي بنجاح.', 'Your support request has been submitted cleanly.'));
        $this->redirect('/portal');
    }

    private function translateMemberDomainError(string $code): string
    {
        return match ($code) {
            'family_not_found' => t($this->lang(), 'ملف الأسرة غير موجود.', 'Family record not found.'),
            'member_not_found' => t($this->lang(), 'سجل فرد الأسرة غير موجود.', 'Family member record not found.'),
            'beneficiary_not_found' => t($this->lang(), 'المستفيد المحدد غير موجود.', 'Selected beneficiary was not found.'),
            'beneficiary_belongs_to_other_family' => t(
                $this->lang(),
                'لا يمكن ربط المستفيد بهذه الأسرة لأنه مرتبط بالفعل بأسرة أخرى.',
                'Cannot link beneficiary because they already belong to another family.'
            ),
            'beneficiary_already_in_family' => t(
                $this->lang(),
                'هذا المستفيد مرتبط مسبقًا ضمن أفراد هذه الأسرة (منع التكرار).',
                'This beneficiary is already listed in this family (duplicate prevention).'
            ),
            'duplicate_member_in_family' => t(
                $this->lang(),
                'يوجد فرد آخر بنفس الاسم وصلة القرابة داخل هذه الأسرة.',
                'Another member with the same name and relationship already exists in this family.'
            ),
            'missing_member_fields' => t(
                $this->lang(),
                'يرجى إدخال اسم الفرد وصلة القرابة.',
                'Member name and relationship required.'
            ),
            default => t(
                $this->lang(),
                'تعذر إتمام ربط أو تحديث فرد الأسرة بسبب تعارض في البيانات.',
                'Unable to link or update the family member due to a data conflict.'
            ),
        };
    }
}
