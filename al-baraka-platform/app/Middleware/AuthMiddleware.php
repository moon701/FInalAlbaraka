<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Services\AuthService;

/**
 * Enforces an authenticated, active session before accessing protected portals or APIs.
 */
final class AuthMiddleware
{
    public static function requireAuth(): callable
    {
        return static function (): void {
            $user = AuthService::currentUser();
            if ($user !== null) {
                return;
            }
            $base = rtrim((string) ($GLOBALS['appConfig']['base_path'] ?? ''), '/');
            $uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
            $accept = (string) ($_SERVER['HTTP_ACCEPT'] ?? '');
            if (str_contains($accept, 'application/json') || str_starts_with($uri, $base . '/api/')) {
                http_response_code(401);
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode(['error' => 'Authentication required.'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $_SESSION['flash'] = [
                'type' => 'warning',
                'message' => (($_SESSION['lang'] ?? 'ar') === 'en')
                    ? 'Please sign in to access this page.'
                    : 'يرجى تسجيل الدخول للوصول إلى هذه الصفحة.',
            ];
            header('Location: ' . $base . '/login');
            exit;
        };
    }
}
