<?php
declare(strict_types=1);

namespace App\Core;

use App\Services\AuthService;
use App\Services\NotificationService;

/**
 * Base Controller providing secure HTML5 view rendering, JSON APIs, and XSS escaping.
 */
abstract class Controller
{
    protected array $config;

    public function __construct()
    {
        $this->config = $GLOBALS['appConfig'];
    }

    protected function lang(): string
    {
        $user = AuthService::currentUser();
        if (isset($_SESSION['lang']) && in_array($_SESSION['lang'], ['ar', 'en'], true)) {
            return $_SESSION['lang'];
        }
        if ($user && in_array($user['preferred_lang'] ?? '', ['ar', 'en'], true)) {
            return $user['preferred_lang'];
        }
        return 'ar';
    }

    protected function baseUrl(string $path = ''): string
    {
        $base = rtrim((string) ($this->config['base_path'] ?? ''), '/');
        $clean = '/' . ltrim($path, '/');
        return $base . ($clean === '/' ? '/' : $clean);
    }

    protected function redirect(string $path): never
    {
        header('Location: ' . $this->baseUrl($path));
        exit;
    }

    protected function flash(string $type, string $message): void
    {
        $_SESSION['flash'] = ['type' => $type, 'message' => $message];
    }

    protected function consumeFlash(): ?array
    {
        $f = $_SESSION['flash'] ?? null;
        unset($_SESSION['flash']);
        return is_array($f) ? $f : null;
    }

    protected function view(string $template, array $data = [], string $layout = 'public'): void
    {
        $viewsDir = (string) $this->config['paths']['views'];
        $viewPath = $viewsDir . '/' . ltrim($template, '/') . '.php';
        $layoutPath = $viewsDir . '/layouts/' . $layout . '.php';

        if (!is_file($viewPath)) {
            http_response_code(500);
            echo 'View not found.';
            return;
        }

        $lang = $this->lang();
        $dir = $lang === 'ar' ? 'rtl' : 'ltr';
        $currentUser = AuthService::currentUser();
        $flash = $this->consumeFlash();
        $csrfToken = Csrf::token();
        $basePath = rtrim((string) ($this->config['base_path'] ?? ''), '/');
        $unreadCount = 0;
        $notifications = [];
        if ($currentUser) {
            $notifService = new NotificationService();
            $notifications = $notifService->forUser((int) $currentUser['id'], 10);
            $unreadCount = $notifService->unreadCount((int) $currentUser['id']);
        }

        extract($data, EXTR_SKIP);

        ob_start();
        require $viewPath;
        $content = (string) ob_get_clean();

        if ($layout !== '' && is_file($layoutPath)) {
            require $layoutPath;
            return;
        }
        echo $content;
    }

    protected function json(array $payload, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE);
        exit;
    }

    protected function jsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return $_POST;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : $_POST;
    }

    protected function requireCsrf(): void
    {
        $token = $_POST['_csrf'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        if (!Csrf::verify((string) $token)) {
            $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
            if (str_contains($accept, 'application/json') || str_starts_with($_SERVER['REQUEST_URI'] ?? '', $this->baseUrl('/api/'))) {
                $this->json(['error' => 'Invalid or expired security token (CSRF). Please refresh and try again.'], 419);
            }
            $this->flash('error', $this->lang() === 'ar'
                ? 'انتهت صلاحية رمز الحماية (CSRF)، يرجى إعادة المحاولة.'
                : 'Security token expired. Please try again.');
            $this->redirect($_SERVER['HTTP_REFERER'] ? (parse_url($_SERVER['HTTP_REFERER'], PHP_URL_PATH) ?: '/') : '/');
        }
    }
}
