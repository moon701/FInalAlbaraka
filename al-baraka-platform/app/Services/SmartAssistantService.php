<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Database;
use App\Core\Logger;
use PDO;

/**
 * Smart Humanitarian Assistant Service (Pure PHP 8+ OOP).
 *
 * - Supports optional external Gemini API via native PHP cURL when GEMINI_API_KEY is configured on server.
 * - Automatically runs in Grounded Local Fallback Mode when no external API key is configured,
 *   cURL is unavailable, or external requests fail — without exposing keys or technical errors.
 * - Strictly prevents hallucination of bank account numbers, payment URLs, or private beneficiary PII.
 */
final class SmartAssistantService
{
    private array $config;

    public function __construct(array $appConfig)
    {
        $this->config = $appConfig;
    }

    public function reply(string $message, string $uiLang = 'ar'): array
    {
        $trimmed = trim($message);
        $lang = $this->detectLanguage($trimmed, $uiLang);
        $dir = $lang === 'ar' ? 'rtl' : 'ltr';

        $context = $this->loadPublicDbContext();
        $intent = $this->detectIntent($trimmed);
        $suggestedRoute = $this->routeForIntent($intent);

        $assistantCfg = $this->config['assistant'] ?? [];
        $apiKey = trim((string) ($assistantCfg['api_key'] ?? ''));

        if ($apiKey !== '' && $apiKey !== 'MY_GEMINI_API_KEY' && function_exists('curl_init')) {
            $aiText = $this->tryExternalGemini($trimmed, $lang, $context, $apiKey, $assistantCfg);
            if ($aiText !== null) {
                return [
                    'ok' => true,
                    'reply' => $aiText,
                    'lang' => $lang,
                    'dir' => $dir,
                    'mode' => 'ai_grounded',
                    'suggested_route' => $suggestedRoute,
                ];
            }
        }

        return [
            'ok' => true,
            'reply' => $this->buildFallbackReply($intent, $lang, $context),
            'lang' => $lang,
            'dir' => $dir,
            'mode' => 'local_fallback',
            'suggested_route' => $suggestedRoute,
        ];
    }

    private function detectLanguage(string $text, string $fallbackLang): string
    {
        if (preg_match('/\p{Arabic}/u', $text) === 1) {
            return 'ar';
        }
        if (preg_match('/[a-zA-Z]{2,}/', $text) === 1) {
            return 'en';
        }
        return $fallbackLang === 'en' ? 'en' : 'ar';
    }

    private function loadPublicDbContext(): array
    {
        $context = [
            'db_available' => false,
            'active_initiatives' => [],
            'available_sponsorships' => null,
            'payment_method_names_ar' => [],
            'payment_method_names_en' => [],
        ];

        if (!Database::isConnected()) {
            return $context;
        }

        try {
            $pdo = Database::getConnection();
            $context['db_available'] = true;

            $initStmt = $pdo->query(
                'SELECT id, title_ar, title_en, target_amount, collected_amount, location_ar, location_en
                 FROM initiatives WHERE status = "active" ORDER BY is_featured DESC, id ASC LIMIT 5'
            );
            $context['active_initiatives'] = $initStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

            $spCount = $pdo->query('SELECT COUNT(*) FROM sponsorships WHERE status = "available"')->fetchColumn();
            $context['available_sponsorships'] = (int) $spCount;

            $pmRows = $pdo->query('SELECT name_ar, name_en FROM payment_methods WHERE enabled = 1 ORDER BY sort_order ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
            foreach ($pmRows as $pm) {
                $context['payment_method_names_ar'][] = (string) $pm['name_ar'];
                $context['payment_method_names_en'][] = (string) $pm['name_en'];
            }
        } catch (\Throwable $e) {
            Logger::error('assistant_db', 'Failed loading public assistant context from MySQL: ' . $e->getMessage());
        }

        return $context;
    }

    private function detectIntent(string $message): string
    {
        $q = mb_strtolower($message, 'UTF-8');

        if (preg_match('/(حالات|حالة|مراجعة|تدقيق|تحقق|معلق|مرفوض|معتمد|يدوي|ocr|status|verify|verification|pending|approved|rejected|manual review)/u', $q)) {
            if (!preg_match('/(كيف أتبرع|كيف اتبرع|how do i donate|how to donate)/u', $q)) {
                return 'verification_statuses';
            }
        }
        if (preg_match('/(كفالة|كفالات|يتيم|أيتام|ايتام|sponsor|orphan)/u', $q)) {
            return 'sponsorship';
        }
        if (preg_match('/(تبرع|أتبرع|اتبرع|دفع|إيصال|ايصال|إيصالات|ايصالات|رفع|تحويل|بنك|donate|donation|receipt|upload|payment|transfer)/u', $q)) {
            return 'donate_and_receipt';
        }
        if (preg_match('/(مبادرة|مبادرات|حملة|حملات|برامج|برنامج|تعليم|غذاء|صحة|شتاء|initiative|initiatives|program|campaign)/u', $q)) {
            return 'initiatives';
        }
        if (preg_match('/(تطوع|متطوع|متطوعين|volunteer|volunteering)/u', $q)) {
            return 'volunteer';
        }
        if (preg_match('/(تواصل|اتصال|هاتف|ايميل|بريد|عنوان|شكوى|مقترح|اقتراح|contact|email|phone|address|support|feedback)/u', $q)) {
            return 'contact';
        }

        return 'overview';
    }

    private function routeForIntent(string $intent): string
    {
        return match ($intent) {
            'donate_and_receipt' => '/donate',
            'verification_statuses' => '/donate',
            'sponsorship' => '/sponsorship',
            'initiatives' => '/initiatives',
            'volunteer' => '/volunteer',
            'contact' => '/contact',
            default => '/initiatives',
        };
    }

    private function buildFallbackReply(string $intent, string $lang, array $context): string
    {
        if ($lang === 'en') {
            return $this->buildEnglishFallback($intent, $context);
        }
        return $this->buildArabicFallback($intent, $context);
    }

    private function buildArabicFallback(string $intent, array $context): string
    {
        $methodsText = !empty($context['payment_method_names_ar'])
            ? implode('، ', $context['payment_method_names_ar'])
            : 'قنوات التحويل البنكي والمحفظة الإلكترونية المعتمدة في صفحة التبرع';

        $availCount = $context['available_sponsorships'];
        $availLine = $availCount !== null
            ? "يتوفر حاليًا {$availCount} حالات كفالة يتيم متاحة عبر المنصة."
            : 'تتوفر حالات كفالة يتيم محدثة في صفحة كفالة الأيتام.';

        switch ($intent) {
            case 'donate_and_receipt':
                return implode("\n", [
                    'للتبرع ورفع إيصال الدفع في منصة مدينة البركة، اتبع الخطوات التالية:',
                    '1. افتح صفحة «تبرع الآن» واختر المبادرة المستهدفة أو صندوق الرعاية العام أو حالة الكفالة.',
                    "2. حدد إحدى قنوات الدفع المعتمدة المعروضة داخل صفحة التبرع فقط ({$methodsText}).",
                    '3. أدخل بيانات المتبرع، المبلغ والعملة، رقم المرجع البنكي، وتاريخ التحويل.',
                    '4. أرفق ملف الإيصال (JPG أو PNG أو PDF بحد أقصى 8 ميجابايت) ثم أرسل الطلب.',
                    '5. سيظهر لك رقم مرجعي للتبرع (DON) ورمز إيصال (RCP) لمتابعة حالة المراجعة المالية.',
                    'تنبيه أمان: يتم عرض بيانات التحويل الرسمية فقط داخل صفحة التبرع المعتمدة ولا يتم إرسال أرقام حسابات عبر الدردشة.',
                ]);

            case 'verification_statuses':
                return implode("\n", [
                    'يمر كل إيصال تبرع مرفوع بالتحقق الذكي ومراجعة المحاسب المالي وفق أربع حالات معتمدة:',
                    '• قيد الانتظار (Pending): تم استلام الإيصال وحفظه بأمان وبانتظار إتمام المراجعة المالية.',
                    '• معتمد (Approved): تم التحقق من المبلغ والرقم المرجعي وتاريخ التحويل واعتماد المساهمة في رصيد المبادرة أو الكفالة.',
                    '• يتطلب مراجعة يدوية (Requires Manual Review): وجود تباين أو انخفاض في دقة القراءة يستلزم فحصًا يدويًا من المحاسب.',
                    '• مرفوض (Rejected): عدم تطابق الإيصال أو إلغاء الحوالة أو تكرار الرقم المرجعي مع بيان السبب.',
                ]);

            case 'sponsorship':
                return implode("\n", [
                    'برنامج كفالة الأيتام في مدينة البركة يحفظ خصوصية الأطفال وكرامتهم بالكامل:',
                    "• {$availLine}",
                    '• تعرض صفحة الكفالة رمز الحالة، الفئة العمرية، المرحلة الدراسية، والمبلغ الشهري دون نشر أي أسماء شخصية أو أرقام هوية.',
                    '• يمكنك اختيار أي حالة متاحة والبدء بدفعة الكفالة مع رفع إيصال التحويل، ومتابعة الدفعات والتقارير من بوابة العضو بعد تسجيل الدخول.',
                ]);

            case 'initiatives':
                if (!empty($context['active_initiatives'])) {
                    $lines = ['المبادرات الإنسانية النشطة حاليًا في مدينة البركة:'];
                    foreach ($context['active_initiatives'] as $init) {
                        $collected = number_format((float) $init['collected_amount'], 0);
                        $target = number_format((float) $init['target_amount'], 0);
                        $lines[] = "• {$init['title_ar']} ({$init['location_ar']}) — المحصّل: \${$collected} من \${$target}";
                    }
                    $lines[] = 'يمكنك تصفح التفاصيل الكاملة والتصفية حسب القطاع من صفحة المبادرات.';
                    return implode("\n", $lines);
                }
                return 'يمكنك استعراض جميع المبادرات الإنسانية النشطة والمكتملة ونسب الإنجاز الخاصة بها مباشرة عبر صفحة المبادرات في الموقع.';

            case 'volunteer':
                return implode("\n", [
                    'للانضمام إلى فرق التطوع الميداني في مدينة البركة:',
                    '1. افتح صفحة «التطوع» واملأ نموذج طلب التطوع (العمر 16 عامًا فأكثر، المهارات، مجال الاهتمام، والتفرغ).',
                    '2. بعد الإرسال تحصل على رمز متابعة (VOL) يمكنك استخدامه للاستعلام عن حالة الطلب في نفس الصفحة أو عبر حساب المتطوع.',
                ]);

            case 'contact':
                return implode("\n", [
                    'للتواصل مع إدارة مدينة البركة لرعاية الأيتام:',
                    '• استخدم صفحة «تواصل معنا» لإرسال استفسار عام، طلب شراكة مجتمعية، مقترح تطوير، أو شكوى رسمية.',
                    '• يمكنك متابعة تبرعاتك أو كفالاتك أو طلباتك عبر تسجيل الدخول إلى بوابتك الشخصية.',
                ]);

            default:
                return implode("\n", [
                    'مرحبًا بك في المساعد الذكي لمدينة البركة لرعاية الأيتام. يمكنني إرشادك حول:',
                    '• كيفية التبرع ورفع إيصال الدفع عبر القنوات المعتمدة.',
                    '• حالات مراجعة الإيصالات (Pending / Approved / Rejected / Requires Manual Review).',
                    "• برنامج كفالة الأيتام ({$availLine}).",
                    '• المبادرات الإنسانية النشطة، بوابة التطوع، وقنوات التواصل الرسمية.',
                ]);
        }
    }

    private function buildEnglishFallback(string $intent, array $context): string
    {
        $methodsText = !empty($context['payment_method_names_en'])
            ? implode(', ', $context['payment_method_names_en'])
            : 'approved bank transfer and e-wallet channels listed on the Donation page';

        $availCount = $context['available_sponsorships'];
        $availLine = $availCount !== null
            ? "There are currently {$availCount} orphan sponsorship cases available."
            : 'Available anonymized orphan sponsorship cases are listed on the Orphan Sponsorship page.';

        switch ($intent) {
            case 'donate_and_receipt':
                return implode("\n", [
                    'To donate and upload your payment receipt on Al-Baraka:',
                    '1. Open the "Donate" page and select an active initiative, general care fund, or sponsorship case.',
                    "2. Choose one of the approved payment channels displayed on the Donate page ({$methodsText}).",
                    '3. Enter donor details, amount, currency, bank transaction reference, and transfer date.',
                    '4. Attach your transfer receipt (JPG, PNG, or PDF up to 8 MB) and submit.',
                    '5. You will receive a Donation Reference (DON) and Receipt Code (RCP) for financial review tracking.',
                    'Security note: Official transfer details appear only inside the Donation Checkout page; this assistant never generates bank accounts or external payment links.',
                ]);

            case 'verification_statuses':
                return implode("\n", [
                    'Uploaded receipts go through Smart Verification and Accountant Review with four official statuses:',
                    '• Pending: Receipt stored privately and awaiting financial verification.',
                    '• Approved: Amount, reference, and date verified; contribution added to initiative/sponsorship totals.',
                    '• Requires Manual Review: Discrepancy or low extraction confidence flagged for human accountant review.',
                    '• Rejected: Mismatched, cancelled, or duplicate transaction reference with review notes.',
                ]);

            case 'sponsorship':
                return implode("\n", [
                    'Al-Baraka Orphan Sponsorship strictly protects child privacy:',
                    "• {$availLine}",
                    '• Public listings show only anonymized case codes, age range, education level, and monthly amount.',
                    '• Select any available case to initiate support with receipt upload, and track payments in your Member Portal.',
                ]);

            case 'initiatives':
                if (!empty($context['active_initiatives'])) {
                    $lines = ['Active Al-Baraka humanitarian initiatives:'];
                    foreach ($context['active_initiatives'] as $init) {
                        $collected = number_format((float) $init['collected_amount'], 0);
                        $target = number_format((float) $init['target_amount'], 0);
                        $lines[] = "• {$init['title_en']} ({$init['location_en']}) — Collected: \${$collected} / \${$target}";
                    }
                    $lines[] = 'Browse full details and category filters on the Initiatives page.';
                    return implode("\n", $lines);
                }
                return 'Please visit the Initiatives page to view all active humanitarian campaigns and live funding progress.';

            case 'volunteer':
                return implode("\n", [
                    'To join Al-Baraka field volunteer teams:',
                    '1. Visit the "Volunteer" page and submit the application form (age 16+, skills, interest area, and availability).',
                    '2. Use your VOL tracking code or email on the same page to check application status.',
                ]);

            case 'contact':
                return implode("\n", [
                    'To contact Al-Baraka administration:',
                    '• Submit inquiries, community partnership proposals, suggestions, or complaints via the "Contact" page.',
                    '• Sign in to your Member Portal to view your personal donations, sponsorships, or volunteer status.',
                ]);

            default:
                return implode("\n", [
                    'Welcome to the Al-Baraka Smart Assistant. Ask me about:',
                    '• How to donate and upload a payment receipt.',
                    '• Receipt verification statuses (Pending, Approved, Rejected, Requires Manual Review).',
                    "• Orphan sponsorship ({$availLine}).",
                    '• Active initiatives, volunteering, and official contact channels.',
                ]);
        }
    }

    private function tryExternalGemini(string $message, string $lang, array $context, string $apiKey, array $cfg): ?string
    {
        $model = preg_replace('/[^a-zA-Z0-9._-]/', '', (string) ($cfg['model'] ?? 'gemini-2.5-flash')) ?: 'gemini-2.5-flash';
        $timeout = max(3, min(15, (int) ($cfg['timeout_seconds'] ?? 8)));

        $initLines = [];
        foreach ($context['active_initiatives'] as $init) {
            $title = $lang === 'en' ? $init['title_en'] : $init['title_ar'];
            $loc = $lang === 'en' ? $init['location_en'] : $init['location_ar'];
            $initLines[] = "- {$title} ({$loc}, Target: \${$init['target_amount']}, Collected: \${$init['collected_amount']})";
        }
        $initBlock = !empty($initLines) ? implode("\n", $initLines) : 'See Initiatives page.';
        $availSp = $context['available_sponsorships'] ?? 'multiple';

        $systemPrompt = implode("\n", [
            'You are the official Smart Humanitarian Assistant for Al-Baraka Orphan Care City.',
            'Respond concisely in ' . ($lang === 'en' ? 'English' : 'Arabic') . '.',
            'STRICT SAFETY RULES:',
            '- NEVER invent bank account numbers, IBANs, external payment links, or unlisted initiatives.',
            '- NEVER reveal private beneficiary names, national IDs, addresses, or phone numbers.',
            '- Direct donors to the official /donate page for payment channels and receipt uploads (JPG/PNG/PDF, max 8 MB).',
            '- Receipt verification statuses are: Pending, Approved, Rejected, Requires Manual Review.',
            "Available anonymized sponsorship cases: {$availSp}.",
            "Active initiatives:\n{$initBlock}",
        ]);

        $payload = json_encode([
            'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
            'contents' => [['role' => 'user', 'parts' => [['text' => $message]]]],
        ], JSON_UNESCAPED_UNICODE);

        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
        $ch = curl_init($url);
        if ($ch === false) {
            return null;
        }

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $apiKey,
            ],
            CURLOPT_POSTFIELDS => $payload,
        ]);

        $raw = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($raw === false || $httpCode !== 200) {
            Logger::error('assistant_ai', "External AI call failed (HTTP {$httpCode}): {$curlErr}. Using local fallback mode.");
            return null;
        }

        $decoded = json_decode($raw, true);
        $text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if (!is_string($text) || trim($text) === '') {
            Logger::error('assistant_ai', 'External AI returned empty text payload. Using local fallback mode.');
            return null;
        }

        return trim($text);
    }
}
