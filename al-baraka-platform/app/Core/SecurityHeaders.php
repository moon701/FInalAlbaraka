<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Security Headers and hardened PHP Session initialization.
 */
final class SecurityHeaders
{
    public static function apply(array $config): void
    {
        self::applyAndStartSession($config);
    }

    public static function applyAndStartSession(array $config): void
    {
        $sessionCfg = isset($config['session']) && is_array($config['session'])
            ? $config['session']
            : $config;

        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('X-XSS-Protection: 1; mode=block');
        header(
            "Content-Security-Policy: default-src 'self'; " .
            "connect-src 'self'; " .
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " .
            "font-src 'self' https://fonts.gstatic.com; " .
            "img-src 'self' data: blob:; " .
            "script-src 'self';"
        );

        if (session_status() === PHP_SESSION_NONE) {
            $isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
            session_name((string) ($sessionCfg['name'] ?? 'ALBARAKA_SESSID'));
            session_set_cookie_params([
                'lifetime' => (int) ($sessionCfg['lifetime_seconds'] ?? 43200),
                'path' => '/',
                'secure' => $isHttps,
                'httponly' => true,
                'samesite' => (string) ($sessionCfg['same_site'] ?? 'Lax'),
            ]);
            session_start();
        }
    }
}
