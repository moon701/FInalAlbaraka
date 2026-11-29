<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Per-session CSRF token manager using cryptographically secure random bytes.
 */
final class Csrf
{
    public static function token(): string
    {
        if (empty($_SESSION['_csrf_token']) || !is_string($_SESSION['_csrf_token'])) {
            $_SESSION['_csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['_csrf_token'];
    }

    public static function verify(string $submitted): bool
    {
        $stored = $_SESSION['_csrf_token'] ?? '';
        if (!is_string($stored) || $stored === '' || $submitted === '') {
            return false;
        }
        return hash_equals($stored, $submitted);
    }

    public static function field(): string
    {
        return '<input type="hidden" name="_csrf" value="' . htmlspecialchars(self::token(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '">';
    }
}
