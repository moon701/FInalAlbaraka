<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Services\AuthService;
use App\Services\PermissionService;

/**
 * Enforces strict server-side Role-Based Access Control (RBAC) across all 9 roles.
 */
final class RoleMiddleware
{
    public static function requirePermission(string $permission): callable
    {
        return static function () use ($permission): void {
            $user = AuthService::currentUser();
            if ($user === null) {
                (AuthMiddleware::requireAuth())();
                return;
            }

            if (PermissionService::can($user, $permission)) {
                return;
            }

            self::denyAccess();
        };
    }

    public static function requireAnyPermission(array $permissions): callable
    {
        return static function () use ($permissions): void {
            $user = AuthService::currentUser();
            if ($user === null) {
                (AuthMiddleware::requireAuth())();
                return;
            }

            foreach ($permissions as $perm) {
                if (PermissionService::can($user, (string) $perm)) {
                    return;
                }
            }

            self::denyAccess();
        };
    }

    private static function denyAccess(): never
    {
        $base = rtrim((string) ($GLOBALS['appConfig']['base_path'] ?? ''), '/');
        $uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
        $accept = (string) ($_SERVER['HTTP_ACCEPT'] ?? '');
        http_response_code(403);
        if (str_contains($accept, 'application/json') || str_starts_with($uri, $base . '/api/')) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['error' => 'Forbidden: insufficient permissions.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $lang = ($_SESSION['lang'] ?? 'ar') === 'en' ? 'en' : 'ar';
        $viewFile = dirname(__DIR__, 2) . '/resources/views/errors/403.php';
        if (is_file($viewFile)) {
            require $viewFile;
            exit;
        }
        echo '403 Forbidden';
        exit;
    }
}
