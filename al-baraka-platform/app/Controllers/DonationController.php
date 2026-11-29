<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\RateLimiter;
use App\Core\Validator;
use App\Models\Donation;
use App\Models\Initiative;
use App\Models\Sponsorship;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\FileUploadService;
use App\Services\NotificationService;
use App\Services\PermissionService;

final class DonationController extends Controller
{
    public function showCheckout(): void
    {
        $donModel = new Donation();
        $initModel = new Initiative();
        $spModel = new Sponsorship();

        $methods = $donModel->paymentMethods(true);
        $initiatives = $initModel->allPublic();
        $sponsorships = array_filter($spModel->allPublic(), static fn ($s) => $s['status'] === 'available');

        $selectedInitiativeId = (int) ($_GET['initiative'] ?? 0);
        $selectedSponsorshipId = (int) ($_GET['sponsorship'] ?? 0);
        $user = AuthService::currentUser();

        $this->view('public/donate', compact('methods', 'initiatives', 'sponsorships', 'selectedInitiativeId', 'selectedSponsorshipId', 'user'), 'public');
    }

    public function submitCheckout(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('donate_' . $ip, 12, 300)) {
            $this->flash('error', t($this->lang(), 'تم إرسال عدة طلبات متتالية، يرجى الانتظار قليلًا.', 'Too many submissions. Please try again shortly.'));
            $this->redirect('/donate');
        }

        $donorName = Validator::cleanString($_POST['donor_name'] ?? '', 160);
        $donorEmail = Validator::cleanString($_POST['donor_email'] ?? '', 180);
        $donorPhone = Validator::cleanString($_POST['donor_phone'] ?? '', 40);
        $donationType = Validator::inEnum((string) ($_POST['donation_type'] ?? 'one_time'), ['one_time', 'sponsorship', 'in_kind', 'zakat'], 'one_time');
        $amount = Validator::positiveFloat($_POST['amount'] ?? 0);
        $currency = Validator::inEnum((string) ($_POST['currency'] ?? 'USD'), ['USD', 'ILS', 'JOD', 'EUR'], 'USD');
        $paymentMethod = Validator::cleanString($_POST['payment_method'] ?? '', 160);
        $txRef = Validator::cleanString($_POST['transaction_reference'] ?? '', 120);
        $payDate = Validator::cleanString($_POST['payment_date'] ?? '', 20);
        $initiativeId = (int) ($_POST['initiative_id'] ?? 0);
        $sponsorshipId = (int) ($_POST['sponsorship_case_id'] ?? 0);

        if ($donorName === '' || !Validator::validEmail($donorEmail) || $amount === null || $paymentMethod === '' || $txRef === '' || !Validator::validDate($payDate)) {
            $this->flash('error', t($this->lang(), 'يرجى تعبئة كافة بيانات التبرع والمبلغ والرقم المرجعي بشكل صحيح.', 'Please complete all donation, amount, and transaction reference fields accurately.'));
            $this->redirect('/donate');
        }

        $spRow = null;
        if ($sponsorshipId > 0) {
            $spRow = (new Sponsorship())->find($sponsorshipId);
            if (!$spRow || (string) $spRow['status'] !== 'available') {
                $this->flash('error', t($this->lang(), 'عذرًا، هذه الكفالة لم تعد متاحة للحجز حاليًا. يرجى اختيار حالة كفالة أخرى متاحة.', 'Sorry, this sponsorship case is no longer available. Please choose another available case.'));
                $this->redirect('/donate');
            }
            $initiativeId = 0;
        }

        if (!isset($_FILES['receipt_file'])) {
            $this->flash('error', t($this->lang(), 'إرفاق إيصال الدفع إلزامي لإتمام التبرع.', 'Uploading a payment receipt file is mandatory.'));
            $this->redirect('/donate');
        }

        $uploader = new FileUploadService();
        $uploadRes = $uploader->storeReceipt($_FILES['receipt_file']);
        if (!$uploadRes['ok']) {
            $msg = match ($uploadRes['error']) {
                'file_too_large' => t($this->lang(), 'حجم الإيصال يتجاوز الحد المسموح (8 ميجابايت).', 'Receipt exceeds the 8 MB size limit.'),
                'invalid_extension', 'invalid_mime' => t($this->lang(), 'صيغة الملف غير مدعومة. المسموح: JPG, PNG, PDF فقط.', 'Unsupported file format. Only JPG, PNG, and PDF are allowed.'),
                'mime_extension_mismatch' => t($this->lang(), 'امتداد ملف الإيصال لا يتوافق مع نوع محتواه الفعلي. يرجى رفع ملف JPG أو PNG أو PDF سليم.', 'Receipt file extension does not match its actual content type. Please upload a valid JPG, PNG, or PDF file.'),
                default => t($this->lang(), 'تعذر حفظ ملف الإيصال المرفق، يرجى المحاولة مجددًا.', 'Could not store uploaded receipt file. Please retry.'),
            };
            $this->flash('error', $msg);
            $this->redirect('/donate');
        }

        $titleAr = 'صندوق الرعاية العام - مدينة البركة';
        $titleEn = 'Al-Baraka General Care Fund';
        $progSlug = 'general';
        if ($spRow !== null) {
            $titleAr = 'كفالة يتيم - ' . $spRow['case_code'];
            $titleEn = 'Orphan Sponsorship - ' . $spRow['case_code'];
            $progSlug = 'sponsorship';
            $donationType = 'sponsorship';
        } elseif ($initiativeId > 0) {
            $initRow = (new Initiative())->find($initiativeId);
            if ($initRow) {
                $titleAr = $initRow['title_ar'];
                $titleEn = $initRow['title_en'];
                $progSlug = $initRow['slug'];
            } else {
                $initiativeId = 0;
            }
        }

        $user = AuthService::currentUser();
        $donModel = new Donation();
        try {
            $created = $donModel->createWithReceipt([
                'initiative_id' => $initiativeId ?: null,
                'initiative_title_ar' => $titleAr,
                'initiative_title_en' => $titleEn,
                'program_slug' => $progSlug,
                'sponsorship_case_id' => $sponsorshipId ?: null,
                'donor_name' => $donorName,
                'donor_email' => $donorEmail,
                'donor_phone' => $donorPhone,
                'donation_type' => $donationType,
                'amount' => $amount,
                'currency' => $currency,
                'payment_method' => $paymentMethod,
                'transaction_reference' => $txRef,
                'payment_date' => $payDate,
            ], $uploadRes, $user ? (int) $user['id'] : null);
        } catch (\DomainException $e) {
            $tempPath = $uploader->resolveSafeReceiptPath((string) ($uploadRes['storage_key'] ?? ''));
            if ($tempPath !== null) {
                @unlink($tempPath);
            }
            $msg = match ($e->getMessage()) {
                'sponsorship_unavailable' => t($this->lang(), 'عذرًا، تم حجز هذه الكفالة قبل إتمام طلبك بلحظات أو لم تعد متاحة. يرجى اختيار حالة كفالة أخرى متاحة.', 'Sorry, this sponsorship case was just reserved or is no longer available. Please select another available case.'),
                'duplicate_transaction_reference' => t($this->lang(), 'رقم المرجع البنكي للتحويل مستخدم بالفعل في تبرع قيد المراجعة أو معتمد. يرجى التحقق من الرقم وإعادة المحاولة.', 'This bank transaction reference is already used by an active or pending donation. Please verify your reference number.'),
                'lock_timeout' => t($this->lang(), 'النظام مشغول حاليًا بمعالجة عملية مطابقة، يرجى المحاولة بعد لحظات.', 'System is busy processing a matching request. Please retry shortly.'),
                'invalid_transaction_reference' => t($this->lang(), 'يرجى إدخال رقم مرجع بنكي صحيح.', 'Please enter a valid bank transaction reference.'),
                default => t($this->lang(), 'تعذر إتمام التبرع بناءً على الحالة الحالية. يرجى المحاولة مرة أخرى.', 'Could not complete donation submission due to current state. Please retry.'),
            };
            $this->flash('error', $msg);
            $this->redirect('/donate');
        } catch (\Throwable $e) {
            $tempPath = $uploader->resolveSafeReceiptPath((string) ($uploadRes['storage_key'] ?? ''));
            if ($tempPath !== null) {
                @unlink($tempPath);
            }
            $this->flash('error', t($this->lang(), 'حدث خطأ أثناء حفظ التبرع، يرجى المحاولة مجددًا.', 'An error occurred while saving your donation. Please retry.'));
            $this->redirect('/donate');
        }

        (new NotificationService())->notifyRole(
            'accountant',
            'تبرع وإيصال جديد للمراجعة: ' . $created['reference_number'],
            'New Donation & Receipt Pending Audit: ' . $created['reference_number'],
            "قدم {$donorName} تبرعًا بقيمة {$amount} {$currency} (الحالة المبدئية: {$created['verification_status']}).",
            "{$donorName} submitted {$amount} {$currency} (Initial status: {$created['verification_status']}).",
            'donation',
            $created['donation_id']
        );

        AuditService::log($user, 'DONATION_SUBMITTED', 'donation', $created['donation_id'], "Ref {$created['reference_number']}, Receipt {$created['receipt_code']}");

        $_SESSION['last_donation_ref'] = $created['reference_number'];
        $this->redirect('/donate/confirmation?ref=' . urlencode($created['reference_number']));
    }

    public function confirmation(): void
    {
        $ref = Validator::cleanString($_GET['ref'] ?? ($_SESSION['last_donation_ref'] ?? ''), 40);
        $donation = $ref !== '' ? (new Donation())->findByReference($ref) : null;
        $this->view('public/donate_confirmation', compact('donation', 'ref'), 'public');
    }

    public function adminIndex(): void
    {
        $user = AuthService::currentUser();
        $role = (string) ($user['role_slug'] ?? '');
        $statusFilter = (string) ($_GET['status'] ?? 'all');

        $allowedInitIds = null;
        if ($role === 'initiative_manager') {
            $allowedInitIds = PermissionService::assignedInitiativeIds((int) $user['id']);
        }

        $donations = (new Donation())->allScoped($allowedInitIds, $statusFilter);
        $initiatives = (new Initiative())->allScoped($allowedInitIds);
        $methods = (new Donation())->paymentMethods(false);

        $this->view('admin/donations', compact('donations', 'initiatives', 'methods', 'statusFilter'), 'dashboard');
    }
}
