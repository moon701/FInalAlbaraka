<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Validator;
use App\Models\PaymentVerification;
use App\Services\AuthService;
use App\Services\FileUploadService;
use App\Services\PaymentVerificationService;
use App\Services\PermissionService;

final class PaymentController extends Controller
{
    public function index(): void
    {
        $statusFilter = (string) ($_GET['status'] ?? 'all');
        $verifications = (new PaymentVerification())->allWithDetails($statusFilter);
        $this->view('admin/verifications', compact('verifications', 'statusFilter'), 'dashboard');
    }

    public function decide(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $status = (string) ($_POST['status'] ?? '');
        $notes = Validator::cleanString($_POST['reviewer_notes'] ?? '', 1000);
        $user = AuthService::currentUser();

        $service = new PaymentVerificationService();
        $res = $service->applyFinanceDecision($id, $status, $notes, $user);

        if (!$res['ok']) {
            $err = match ($res['error']) {
                'self_approval_forbidden' => t($this->lang(), 'لا يُسمح باعتماد تبرعك الشخصي (تضارب مصالح).', 'Self-approval of your own donation is prohibited.'),
                'not_found' => t($this->lang(), 'سجل التحقق غير موجود.', 'Verification record not found.'),
                'sponsorship_already_approved' => t($this->lang(), 'لا يمكن اعتماد هذا التبرع لأن حالة الكفالة مفعلة أو معتمدة مسبقًا لصالح تبرع آخر.', 'Cannot approve: this sponsorship case is already active or approved under another donation.'),
                'duplicate_transaction_reference' => t($this->lang(), 'لا يمكن اعتماد هذا التبرع لأن رقم المرجع البنكي معتمد بالفعل لتبرع آخر.', 'Cannot approve: this transaction reference is already approved under another donation.'),
                'lock_timeout', 'concurrent_state_changed' => t($this->lang(), 'حدث تزامن مع عملية أخرى على السجل نفسه، يرجى إعادة المحاولة.', 'Concurrent update detected on this record. Please retry.'),
                default => t($this->lang(), 'تعذر تحديث قرار التحقق المالي.', 'Could not update verification decision.'),
            };
            $this->flash('error', $err);
        } elseif (!empty($res['unchanged'])) {
            $this->flash('success', t($this->lang(), 'تم حفظ ملاحظات التدقيق دون تغيير الحالة المالية الحالية.', 'Audit notes saved; financial verification status remains unchanged.'));
        } else {
            $this->flash('success', t($this->lang(), 'تم حفظ القرار المالي وتحديث المبالغ وحالة الكفالة بنجاح.', 'Financial verification decision saved and totals/sponsorship state updated.'));
        }
        $this->redirect('/admin/verifications');
    }

    public function reprocess(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $user = AuthService::currentUser();

        $service = new PaymentVerificationService();
        $res = $service->reprocessVerification($id, $user);

        if (!$res['ok']) {
            $err = match ($res['error']) {
                'not_found' => t($this->lang(), 'السجل غير موجود.', 'Record not found.'),
                'finalized_cannot_reprocess' => t($this->lang(), 'لا يمكن إعادة الفحص الآلي لسجل معتمد أو مرفوض نهائيًا.', 'Cannot reprocess an Approved or Rejected verification record.'),
                'sponsorship_already_approved' => t($this->lang(), 'تعذر الاعتماد التلقائي لأن الكفالة معتمدة بالفعل لتبرع آخر.', 'Auto-approval blocked: sponsorship case is already approved for another donation.'),
                'duplicate_transaction_reference' => t($this->lang(), 'تعذر الاعتماد التلقائي لأن رقم المرجع البنكي معتمد بالفعل لتبرع آخر.', 'Auto-approval blocked: transaction reference is already approved under another donation.'),
                'lock_timeout', 'concurrent_state_changed' => t($this->lang(), 'حدث تزامن مع عملية أخرى على السجل نفسه، يرجى إعادة المحاولة.', 'Concurrent update detected on this record. Please retry.'),
                default => t($this->lang(), 'تعذر إعادة تشغيل التحقق الذكي.', 'Could not reprocess smart verification.'),
            };
            $this->flash('error', $err);
        } else {
            $this->flash('success', t($this->lang(), 'تمت إعادة تشغيل التحقق الذكي ومزامنة الحالة بنجاح.', 'Smart verification reprocessed and state synchronized cleanly.'));
        }
        $this->redirect('/admin/verifications');
    }

    public function downloadReceipt(array $params): void
    {
        $user = AuthService::currentUser();
        if (!$user) {
            http_response_code(401);
            exit('Authentication required.');
        }

        $docId = (int) ($params['documentId'] ?? 0);
        $doc = (new PaymentVerification())->findDocumentForDownload($docId);
        if (!$doc) {
            http_response_code(404);
            exit('Receipt document not found.');
        }

        $isAuditor = PermissionService::can($user, 'verifications:read') || PermissionService::can($user, 'donations:read');
        $isOwner = (int) ($doc['donor_user_id'] ?? 0) === (int) $user['id'] && PermissionService::can($user, 'portal:receipts_own');

        if (!$isAuditor && !$isOwner) {
            http_response_code(403);
            exit('Forbidden: you do not have permission to view this receipt.');
        }

        $uploader = new FileUploadService();
        $path = $uploader->resolveSafeReceiptPath((string) $doc['storage_key']);
        if ($path === null) {
            http_response_code(404);
            exit('Stored receipt file missing.');
        }

        $inline = !empty($_GET['inline']);
        $disposition = $inline ? 'inline' : 'attachment';
        $safeFilename = preg_replace('/[^a-zA-Z0-9._-]/', '_', (string) $doc['original_filename']);

        header('Content-Type: ' . $doc['mime_type']);
        header('Content-Length: ' . filesize($path));
        header('Content-Disposition: ' . $disposition . '; filename="' . $safeFilename . '"');
        header('X-Content-Type-Options: nosniff');
        readfile($path);
        exit;
    }
}
