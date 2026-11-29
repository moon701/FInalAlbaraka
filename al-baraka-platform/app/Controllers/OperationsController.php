<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Database;
use App\Core\Validator;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\Donation;
use App\Models\News;
use App\Models\Volunteer;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\PaymentVerificationService;
use App\Services\PermissionService;

final class OperationsController extends Controller
{
    public function news(): void
    {
        $articles = (new News())->allAdmin();
        $this->view('admin/news', compact('articles'), 'dashboard');
    }

    public function storeNews(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        $tar = Validator::cleanString($_POST['title_ar'] ?? '', 220);
        $ten = Validator::cleanString($_POST['title_en'] ?? '', 220);
        if ($tar === '' || $ten === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال عنوان الخبر بالعربية والإنجليزية.', 'Arabic and English titles required.'));
            $this->redirect('/admin/news');
        }
        $id = (new News())->create([
            'category_ar' => Validator::cleanString($_POST['category_ar'] ?? 'أخبار المؤسسة', 100),
            'category_en' => Validator::cleanString($_POST['category_en'] ?? 'Organization News', 100),
            'title_ar' => $tar,
            'title_en' => $ten,
            'excerpt_ar' => Validator::cleanString($_POST['excerpt_ar'] ?? $tar, 500),
            'excerpt_en' => Validator::cleanString($_POST['excerpt_en'] ?? $ten, 500),
            'content_ar' => Validator::cleanString($_POST['content_ar'] ?? $tar, 6000),
            'content_en' => Validator::cleanString($_POST['content_en'] ?? $ten, 6000),
            'cover_image' => Validator::cleanString($_POST['cover_image'] ?? '', 255),
            'is_featured' => !empty($_POST['is_featured']),
            'status' => Validator::inEnum((string) ($_POST['status'] ?? 'published'), ['published', 'draft', 'archived'], 'published'),
        ], (int) $user['id']);
        AuditService::log($user, 'NEWS_CREATED', 'news', $id, $ten);
        $this->flash('success', t($this->lang(), 'تم نشر الخبر بنجاح.', 'News article published.'));
        $this->redirect('/admin/news');
    }

    public function volunteers(): void
    {
        $vol = new Volunteer();
        $applications = $vol->applications();
        $activities = $vol->activities();
        $this->view('admin/volunteers', compact('applications', 'activities'), 'dashboard');
    }

    public function updateVolunteerStatus(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $status = Validator::inEnum((string) ($_POST['status'] ?? 'pending'), ['pending', 'approved', 'rejected', 'waitlisted'], 'pending');
        $user = AuthService::currentUser();
        (new Volunteer())->updateApplicationStatus($id, $status, (int) $user['id']);
        AuditService::log($user, 'VOLUNTEER_STATUS_UPDATED', 'volunteer_application', $id, $status);
        $this->flash('success', t($this->lang(), 'تم تحديث حالة طلب التطوع.', 'Volunteer application status updated.'));
        $this->redirect('/admin/volunteers');
    }

    public function contacts(): void
    {
        $messages = (new ContactMessage())->allMessages();
        $this->view('admin/contacts', compact('messages'), 'dashboard');
    }

    public function replyContact(array $params): void
    {
        $this->requireCsrf();
        $id = (int) ($params['id'] ?? 0);
        $status = Validator::inEnum((string) ($_POST['status'] ?? 'in_progress'), ['new', 'in_progress', 'resolved'], 'in_progress');
        $reply = Validator::cleanString($_POST['admin_reply'] ?? '', 2000);
        (new ContactMessage())->reply($id, $status, $reply);
        AuditService::log(AuthService::currentUser(), 'CONTACT_REPLIED', 'contact_message', $id, $status);
        $this->flash('success', t($this->lang(), 'تم حفظ الرد وتحديث الحالة.', 'Reply saved and status updated.'));
        $this->redirect('/admin/contacts');
    }

    public function audit(): void
    {
        $logs = (new AuditLog())->recent(150);
        $this->view('admin/audit', compact('logs'), 'dashboard');
    }

    public function settings(): void
    {
        $pdo = Database::getConnection();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM system_settings')->fetchAll();
        $settings = [];
        foreach ($rows as $r) {
            $settings[$r['setting_key']] = $r['setting_value'];
        }
        $paymentMethods = (new Donation())->paymentMethods(false);
        $this->view('admin/settings', compact('settings', 'paymentMethods'), 'dashboard');
    }

    public function updateSettings(): void
    {
        $this->requireCsrf();
        $user = AuthService::currentUser();
        if (!PermissionService::can($user, 'settings:manage')) {
            $this->flash('error', t($this->lang(), 'غير مصرح بتعديل إعدادات المنصة.', 'Not authorized to manage platform settings.'));
            $this->redirect('/admin/settings');
        }

        $pdo = Database::getConnection();
        $existingGatewayStmt = $pdo->prepare('SELECT setting_value FROM system_settings WHERE setting_key = :k LIMIT 1');
        $existingGatewayStmt->execute([':k' => 'aws_api_gateway_url']);
        $existingGatewayUrl = (string) ($existingGatewayStmt->fetchColumn() ?: '');

        $apiGatewayUrl = array_key_exists('aws_api_gateway_url', $_POST)
            ? Validator::cleanString((string) $_POST['aws_api_gateway_url'], 255)
            : $existingGatewayUrl;

        if ($apiGatewayUrl !== '' && filter_var($apiGatewayUrl, FILTER_VALIDATE_URL) === false) {
            $this->flash('error', t($this->lang(), 'رابط AWS API Gateway Webhook غير صالح.', 'Invalid AWS API Gateway Webhook URL.'));
            $this->redirect('/admin/settings');
        }

        $requestedMode = Validator::inEnum((string) ($_POST['execution_mode'] ?? 'simulation_mode'), ['simulation_mode', 'aws_textract_lambda'], 'simulation_mode');
        $awsRejected = false;
        if ($requestedMode === 'aws_textract_lambda' && !PaymentVerificationService::isAwsEngineImplemented()) {
            $requestedMode = 'simulation_mode';
            $awsRejected = true;
        }

        $pairs = [
            'min_ocr_confidence' => (string) max(50, min(99, (int) ($_POST['min_ocr_confidence'] ?? 85))),
            'date_tolerance_days' => (string) max(0, min(30, (int) ($_POST['date_tolerance_days'] ?? 3))),
            'auto_approve_exact_match' => !empty($_POST['auto_approve_exact_match']) ? '1' : '0',
            'execution_mode' => $requestedMode,
            'aws_region' => Validator::cleanString($_POST['aws_region'] ?? '', 80),
            'aws_s3_bucket' => Validator::cleanString($_POST['aws_s3_bucket'] ?? '', 120),
            'aws_lambda_function' => Validator::cleanString($_POST['aws_lambda_function'] ?? '', 120),
            'aws_api_gateway_url' => $apiGatewayUrl,
            'aws_ses_sender' => Validator::cleanString($_POST['aws_ses_sender'] ?? '', 180),
        ];

        $stmt = $pdo->prepare('INSERT INTO system_settings (setting_key, setting_value) VALUES (:k, :v) ON DUPLICATE KEY UPDATE setting_value = :v2');
        foreach ($pairs as $k => $v) {
            $stmt->execute([':k' => $k, ':v' => $v, ':v2' => $v]);
        }

        // Toggle payment methods
        $enabledMethods = (array) ($_POST['enabled_methods'] ?? []);
        $pdo->query('UPDATE payment_methods SET enabled = 0');
        $updPm = $pdo->prepare('UPDATE payment_methods SET enabled = 1 WHERE id = :id');
        foreach ($enabledMethods as $mid) {
            $updPm->execute([':id' => (string) $mid]);
        }

        AuditService::log($user, 'SETTINGS_UPDATED', 'system_settings', 'global', 'Updated verification & payment method config (mode=' . $requestedMode . ')');
        if ($awsRejected) {
            $this->flash('warning', t($this->lang(), 'تم حفظ الإعدادات، ولكن وضع AWS Textract / Lambda غير متاح حاليًا حتى اكتمال تكامل AWS الفعلي؛ لذا تم الإبقاء على المحرك المحلي التجريبي.', 'Settings saved, but AWS Textract / Lambda mode is unavailable until full AWS integration is completed; local simulation mode remains active.'));
        } else {
            $this->flash('success', t($this->lang(), 'تم حفظ إعدادات المنصة بنجاح.', 'Platform settings saved successfully.'));
        }
        $this->redirect('/admin/settings');
    }
}
