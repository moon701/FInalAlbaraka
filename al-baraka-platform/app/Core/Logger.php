<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Server-side Technical Logger writing sanitized diagnostics to /storage/logs/app.log.
 * Masks API keys and secrets so they are never persisted or leaked to users.
 */
final class Logger
{
    public static function error(string $channel, string $message, array $context = []): void
    {
        self::write('ERROR', $channel, $message, $context);
    }

    public static function info(string $channel, string $message, array $context = []): void
    {
        self::write('INFO', $channel, $message, $context);
    }

    private static function write(string $level, string $channel, string $message, array $context): void
    {
        try {
            $rootDir = dirname(__DIR__, 2);
            $logDir = (string) ($GLOBALS['appConfig']['paths']['logs'] ?? ($rootDir . '/storage/logs'));
            if (!is_dir($logDir)) {
                @mkdir($logDir, 0750, true);
            }

            $sanitizedMsg = self::maskSecrets($message);
            $ctxStr = '';
            if (!empty($context)) {
                $encoded = json_encode($context, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if (is_string($encoded)) {
                    $ctxStr = ' ' . self::maskSecrets($encoded);
                }
            }

            $uri = (string) ($_SERVER['REQUEST_URI'] ?? 'CLI');
            $line = sprintf("[%s] [%s] [%s] (%s) %s%s\n", date('c'), $level, $channel, $uri, $sanitizedMsg, $ctxStr);
            @file_put_contents($logDir . '/app.log', $line, FILE_APPEND | LOCK_EX);
        } catch (\Throwable) {
            // Never throw from logger
        }
    }

    private static function maskSecrets(string $text): string
    {
        // Mask common Google/Gemini or Bearer token patterns
        $masked = preg_replace('/AIza[0-9A-Za-z\-_]{20,}/', '[REDACTED_API_KEY]', $text) ?? $text;
        return preg_replace('/Bearer\s+[A-Za-z0-9\-._~+\/=]+/i', 'Bearer [REDACTED]', $masked) ?? $masked;
    }
}
