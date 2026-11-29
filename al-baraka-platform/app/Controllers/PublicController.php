<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\Database;
use App\Core\Logger;
use App\Core\RateLimiter;
use App\Core\Validator;
use App\Models\ContactMessage;
use App\Models\Initiative;
use App\Models\News;
use App\Models\Sponsorship;
use App\Models\Volunteer;
use App\Services\AuditService;
use App\Services\AuthService;
use App\Services\NotificationService;
use App\Services\SmartAssistantService;

final class PublicController extends Controller
{
    public function home(): void
    {
        $initModel = new Initiative();
        $newsModel = new News();
        $spModel = new Sponsorship();

        $initiatives = $initModel->allPublic();
        $news = array_slice($newsModel->published(), 0, 3);
        $sponsorships = array_slice(
            array_filter($spModel->allPublic(), static fn ($s) => $s['status'] === 'available'),
            0,
            3
        );

        $pdo = Database::getConnection();
        $stats = [
            'beneficiaries' => (int) $pdo->query("SELECT COUNT(*) FROM beneficiaries WHERE status != 'archived'")->fetchColumn(),
            'families' => (int) $pdo->query("SELECT COUNT(*) FROM families WHERE archived = 0")->fetchColumn(),
            'initiatives_active' => (int) $pdo->query("SELECT COUNT(*) FROM initiatives WHERE status = 'active'")->fetchColumn(),
            'camps_active' => (int) $pdo->query("SELECT COUNT(*) FROM camps WHERE status = 'active'")->fetchColumn(),
        ];

        $this->view('public/home', compact('initiatives', 'news', 'sponsorships', 'stats'), 'public');
    }

    public function about(): void
    {
        $this->view('public/about', [], 'public');
    }

    public function initiatives(): void
    {
        $cat = (string) ($_GET['category'] ?? 'all');
        $status = (string) ($_GET['status'] ?? 'all');
        $initModel = new Initiative();
        $categories = $initModel->categories();
        $initiatives = $initModel->allPublic($cat, $status);

        $this->view('public/initiatives', compact('categories', 'initiatives', 'cat', 'status'), 'public');
    }

    public function sponsorship(): void
    {
        $spModel = new Sponsorship();
        $cases = $spModel->allPublic();
        $this->view('public/sponsorship', compact('cases'), 'public');
    }

    public function programs(): void
    {
        $this->view('public/programs', [], 'public');
    }

    public function news(): void
    {
        $newsModel = new News();
        $articles = $newsModel->published();
        $this->view('public/news', compact('articles'), 'public');
    }

    public function volunteer(): void
    {
        $volModel = new Volunteer();
        $activities = $volModel->activities();
        $lookupQuery = trim((string) ($_GET['lookup'] ?? ''));
        $lookupResults = $lookupQuery !== '' ? $volModel->lookupByCodeOrEmail($lookupQuery) : [];

        $this->view('public/volunteer', compact('activities', 'lookupQuery', 'lookupResults'), 'public');
    }

    public function submitVolunteer(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('vol_' . $ip, 10, 300)) {
            $this->flash('error', t($this->lang(), 'عدد طلبات مرتفع جدًا، يرجى الانتظار قليلًا.', 'Too many submissions. Please try again shortly.'));
            $this->redirect('/volunteer');
        }

        $name = Validator::cleanString($_POST['full_name'] ?? '', 160);
        $phone = Validator::cleanString($_POST['phone'] ?? '', 40);
        $email = Validator::cleanString($_POST['email'] ?? '', 180);
        $age = (int) ($_POST['age'] ?? 0);
        $location = Validator::cleanString($_POST['general_location'] ?? '', 120);
        $skills = Validator::cleanString($_POST['skills'] ?? '', 255);
        $area = Validator::cleanString($_POST['areas_of_interest'] ?? '', 255);
        $exp = Validator::cleanString($_POST['previous_experience'] ?? '', 800);
        $avail = Validator::cleanString($_POST['availability'] ?? '', 120);
        $notes = Validator::cleanString($_POST['notes'] ?? '', 800);

        if ($name === '' || !Validator::validEmail($email) || $phone === '' || $age < 16 || $skills === '' || $area === '') {
            $this->flash('error', t($this->lang(), 'يرجى تعبئة جميع الحقول المطلوبة بشكل صحيح (العمر 16 عامًا فأكثر).', 'Please complete all required volunteer fields accurately (age 16+).'));
            $this->redirect('/volunteer');
        }

        $user = AuthService::currentUser();
        $volModel = new Volunteer();
        $res = $volModel->createApplication([
            'full_name' => $name,
            'phone' => $phone,
            'email' => $email,
            'age' => $age,
            'general_location' => $location ?: 'Gaza',
            'skills' => $skills,
            'areas_of_interest' => $area,
            'previous_experience' => $exp,
            'availability' => $avail ?: 'Flexible',
            'notes' => $notes,
        ], $user ? (int) $user['id'] : null);

        (new NotificationService())->notifyRole(
            'initiative_manager',
            'طلب تطوع جديد: ' . $res['application_code'],
            'New Volunteer Application: ' . $res['application_code'],
            'تقدم ' . $name . ' بطلب تطوع في مجال ' . $area,
            $name . ' submitted a volunteer application for ' . $area,
            'volunteer_application',
            $res['id']
        );
        AuditService::log($user, 'VOLUNTEER_APPLIED', 'volunteer_application', $res['id'], 'Code: ' . $res['application_code']);

        $this->flash('success', t($this->lang(), 'تم استلام طلب التطوع بنجاح! رقم المتابعة: ', 'Volunteer application received! Tracking code: ') . $res['application_code']);
        $this->redirect('/volunteer?lookup=' . urlencode($res['application_code']));
    }

    public function contact(): void
    {
        $this->view('public/contact', [], 'public');
    }

    public function submitContact(): void
    {
        $this->requireCsrf();
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        if (!RateLimiter::attempt('contact_' . $ip, 10, 300)) {
            $this->flash('error', t($this->lang(), 'يرجى الانتظار قبل إرسال رسالة أخرى.', 'Please wait before sending another message.'));
            $this->redirect('/contact');
        }

        $category = Validator::inEnum((string) ($_POST['category'] ?? 'general'), ['general', 'complaint', 'suggestion', 'partnership', 'volunteer', 'other'], 'general');
        $name = Validator::cleanString($_POST['sender_name'] ?? '', 160);
        $email = Validator::cleanString($_POST['sender_email'] ?? '', 180);
        $phone = Validator::cleanString($_POST['sender_phone'] ?? '', 40);
        $msg = Validator::cleanString($_POST['message'] ?? '', 2000);

        if ($name === '' || !Validator::validEmail($email) || $msg === '') {
            $this->flash('error', t($this->lang(), 'يرجى إدخال الاسم والبريد الإلكتروني الصحيح ونص الرسالة.', 'Please provide your name, a valid email, and message.'));
            $this->redirect('/contact');
        }

        $id = (new ContactMessage())->create([
            'category' => $category,
            'sender_name' => $name,
            'sender_email' => $email,
            'sender_phone' => $phone,
            'message' => $msg,
        ]);
        AuditService::log(AuthService::currentUser(), 'CONTACT_SUBMITTED', 'contact_message', $id, 'Category: ' . $category);
        $this->flash('success', t($this->lang(), 'تم إرسال رسالتك بنجاح وسيتواصل معك فريقنا قريبًا.', 'Your message has been sent. Our team will respond shortly.'));
        $this->redirect('/contact');
    }

    public function switchLang(array $params): void
    {
        $lang = ($params['lang'] ?? 'ar') === 'en' ? 'en' : 'ar';
        $_SESSION['lang'] = $lang;
        $user = AuthService::currentUser();
        if ($user) {
            Database::getConnection()->prepare('UPDATE users SET preferred_lang = :l WHERE id = :id')
                ->execute([':l' => $lang, ':id' => (int) $user['id']]);
        }
        $ref = (string) ($_SERVER['HTTP_REFERER'] ?? '');
        $path = $ref ? (parse_url($ref, PHP_URL_PATH) ?: '/') : '/';
        $base = rtrim((string) ($this->config['base_path'] ?? ''), '/');
        if ($base !== '' && str_starts_with($path, $base)) {
            $path = substr($path, strlen($base)) ?: '/';
        }
        $this->redirect($path);
    }

    public function smartAssistant(): void
    {
        $rawBody = file_get_contents('php://input');
        $body = $_POST;

        if ($rawBody !== false && trim($rawBody) !== '') {
            $decoded = json_decode($rawBody, true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
                $lang = $this->lang();
                $this->json([
                    'ok' => false,
                    'error' => $lang === 'en'
                        ? 'Invalid JSON request payload.'
                        : 'صيغة الطلب (JSON) غير صالحة.',
                ], 400);
            }
            $body = $decoded;
        }

        $uiLang = (($body['lang'] ?? $this->lang()) === 'en') ? 'en' : 'ar';
        $message = Validator::cleanString($body['message'] ?? '', 600);

        if ($message === '') {
            $this->json([
                'ok' => false,
                'error' => $uiLang === 'en'
                    ? 'Please type your question before sending.'
                    : 'يرجى كتابة سؤالك قبل الإرسال.',
            ], 400);
        }

        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
        $assistantCfg = $this->config['assistant'] ?? [];
        $maxReq = (int) ($assistantCfg['rate_limit_max'] ?? 30);
        $window = (int) ($assistantCfg['rate_limit_window'] ?? 300);

        if (!RateLimiter::attempt('assistant_' . $ip, $maxReq, $window)) {
            $this->json([
                'ok' => false,
                'error' => $uiLang === 'en'
                    ? 'Too many assistant requests. Please wait a moment and try again.'
                    : 'تم إرسال عدد كبير من الأسئلة، يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.',
            ], 429);
        }

        try {
            $service = new SmartAssistantService($this->config);
            $result = $service->reply($message, $uiLang);

            $this->json([
                'ok' => true,
                'reply' => $result['reply'],
                'lang' => $result['lang'],
                'dir' => $result['dir'],
                'mode' => $result['mode'],
                'suggested_url' => $this->baseUrl((string) ($result['suggested_route'] ?? '/initiatives')),
            ]);
        } catch (\Throwable $e) {
            Logger::error('smart_assistant', 'SmartAssistantService failed: ' . $e->getMessage());
            $this->json([
                'ok' => false,
                'error' => $uiLang === 'en'
                    ? 'Unable to process your question right now. Please try again shortly.'
                    : 'تعذر معالجة سؤالك حاليًا، يرجى المحاولة مرة أخرى بعد قليل.',
            ], 500);
        }
    }
}
