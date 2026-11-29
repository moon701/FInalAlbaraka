<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Models\Beneficiary;
use App\Models\Document;
use App\Models\Family;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\FileUploadService;
use App\Services\PermissionService;

/**
 * Handles private document upload and authorized download for families and beneficiaries.
 */
final class DocumentController extends Controller
{
    public function upload(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!$user) {
            $this->redirect('/login');
        }

        $ownerType = (string) ($_POST['owner_type'] ?? '');
        $ownerId = (int) ($_POST['owner_id'] ?? 0);
        $redirectPath = $ownerType === 'family_doc' ? '/admin/families' : '/admin/beneficiaries';

        if (!in_array($ownerType, Document::ALLOWED_ADMIN_OWNER_TYPES, true) || $ownerId <= 0) {
            $this->flash('error', t($this->lang(), 'نوع أو معرف السجل المرتبط بالوثيقة غير صالح.', 'Invalid document owner type or identifier.'));
            $this->redirect($redirectPath);
        }

        $requiredPerm = $ownerType === 'family_doc' ? 'families:write' : 'beneficiaries:write';
        if (!PermissionService::can($user, $requiredPerm)) {
            $this->flash('error', t($this->lang(), 'غير مصرح برفع وثائق لهذا القسم.', 'Not authorized to upload documents in this section.'));
            $this->redirect($redirectPath);
        }

        $owner = $ownerType === 'family_doc'
            ? (new Family())->find($ownerId)
            : (new Beneficiary())->find($ownerId);

        if (!$owner) {
            $this->flash('error', t($this->lang(), 'السجل المرتبط غير موجود.', 'Owner record not found.'));
            $this->redirect($redirectPath);
        }

        $ownerCampId = !empty($owner['camp_id']) ? (int) $owner['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $ownerCampId)) {
            $this->flash('error', t($this->lang(), 'لا تملك صلاحية رفع وثيقة لسجل خارج نطاق مخيمك المصرح.', 'Not authorized to upload documents outside your authorized camp scope.'));
            $this->redirect($redirectPath);
        }

        $uploader = new FileUploadService();
        $uploadRes = $uploader->storePrivateDocument($_FILES['document_file'] ?? []);
        if (empty($uploadRes['ok'])) {
            $errMsg = match ((string) ($uploadRes['error'] ?? '')) {
                'file_too_large' => t($this->lang(), 'حجم الملف يتجاوز الحد الأقصى المسموح (8 ميجابايت).', 'File size exceeds the 8 MB limit.'),
                'invalid_extension' => t($this->lang(), 'الامتداد غير مدعوم. يُسمح فقط بـ PDF / JPG / PNG.', 'Unsupported file extension. Only PDF, JPG, and PNG are allowed.'),
                'invalid_mime', 'mime_extension_mismatch' => t($this->lang(), 'نوع الملف الفعلي غير مطابق أو غير مسموح به أمنيًا.', 'Actual file MIME type is invalid or mismatched with extension.'),
                'missing_or_upload_error', 'invalid_upload_source' => t($this->lang(), 'يرجى اختيار ملف صالح للرفع.', 'Please choose a valid file to upload.'),
                default => t($this->lang(), 'تعذر حفظ الوثيقة في التخزين الخاص.', 'Could not store document in private storage.'),
            };
            $this->flash('error', $errMsg);
            $this->redirect($redirectPath);
        }

        $docModel = new Document();
        try {
            $docId = $docModel->createDocument([
                'owner_type' => $ownerType,
                'owner_id' => $ownerId,
                'original_filename' => $uploadRes['original_filename'],
                'mime_type' => $uploadRes['mime_type'],
                'file_size_bytes' => $uploadRes['file_size_bytes'],
                'storage_provider' => $uploadRes['storage_provider'],
                'storage_key' => $uploadRes['storage_key'],
                'checksum_sha256' => $uploadRes['checksum_sha256'],
                'uploaded_by_user_id' => (int) $user['id'],
            ]);
        } catch (\Throwable $e) {
            $uploader->deleteStoredFile((string) $uploadRes['storage_key'], 'documents');
            throw $e;
        }

        AuditService::log($user, 'DOCUMENT_UPLOADED', $ownerType, $ownerId, 'doc#' . $docId . ' ' . $uploadRes['original_filename']);
        $this->flash('success', t($this->lang(), 'تم رفع وحفظ الوثيقة في التخزين الخاص بنجاح.', 'Document uploaded and saved securely in private storage.'));
        $this->redirect($redirectPath);
    }

    public function download(array $params): void
    {
        $user = AuthService::currentUser();
        if (!$user) {
            http_response_code(401);
            exit('Authentication required.');
        }

        $docId = (int) ($params['id'] ?? 0);
        $doc = (new Document())->findAdminDocument($docId);
        if (!$doc) {
            http_response_code(404);
            exit('Document not found.');
        }

        $ownerType = (string) $doc['owner_type'];
        $ownerId = (int) $doc['owner_id'];
        $requiredPerm = $ownerType === 'family_doc' ? 'families:read' : 'beneficiaries:read';

        if (!PermissionService::can($user, $requiredPerm)) {
            http_response_code(403);
            exit('Forbidden: insufficient permissions.');
        }

        $owner = $ownerType === 'family_doc'
            ? (new Family())->find($ownerId)
            : (new Beneficiary())->find($ownerId);

        if (!$owner) {
            http_response_code(404);
            exit('Document owner not found.');
        }

        $ownerCampId = !empty($owner['camp_id']) ? (int) $owner['camp_id'] : null;
        if (($user['role_slug'] ?? '') === 'camp_manager' && !PermissionService::canAccessCamp($user, $ownerCampId)) {
            http_response_code(403);
            exit('Forbidden: document belongs to a camp outside your authorized scope.');
        }

        $uploader = new FileUploadService();
        $path = $uploader->resolveSafeDocumentPath((string) $doc['storage_key']);
        if ($path === null) {
            http_response_code(404);
            exit('Stored document file missing.');
        }

        $allowedMimes = ['image/jpeg', 'image/png', 'application/pdf'];
        $mime = in_array((string) $doc['mime_type'], $allowedMimes, true)
            ? (string) $doc['mime_type']
            : 'application/octet-stream';
        $inline = !empty($_GET['inline']) && in_array($mime, $allowedMimes, true);
        $disposition = $inline ? 'inline' : 'attachment';
        $safeFilename = preg_replace('/[^a-zA-Z0-9._-]/', '_', (string) $doc['original_filename']) ?: ('document_' . $docId);

        header('Content-Type: ' . $mime);
        header('Content-Length: ' . filesize($path));
        header('Content-Disposition: ' . $disposition . '; filename="' . $safeFilename . '"');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store, max-age=0');
        readfile($path);
        exit;
    }
}
