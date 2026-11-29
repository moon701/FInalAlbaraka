<?php
declare(strict_types=1);

namespace App\Core;

/**
 * File-backed sliding-window rate limiter for authentication & public submissions.
 */
final class RateLimiter
{
    public static function attempt(string $bucket, int $maxAttempts = 15, int $windowSeconds = 300): bool
    {
        $cacheDir = (string) ($GLOBALS['appConfig']['paths']['cache'] ?? sys_get_temp_dir());
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0750, true);
        }

        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        $key = hash('sha256', $bucket . '|' . $ip);
        $file = $cacheDir . '/rl_' . $key . '.json';
        $now = time();

        $fp = @fopen($file, 'c+');
        if ($fp === false) {
            return true;
        }

        $locked = false;
        try {
            $locked = flock($fp, LOCK_EX);
            if (!$locked) {
                return true;
            }

            rewind($fp);
            $raw = stream_get_contents($fp);
            $timestamps = [];
            if (is_string($raw) && trim($raw) !== '') {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    $timestamps = array_values(array_filter(
                        $decoded,
                        static fn ($ts): bool => is_int($ts) && ($now - $ts) < $windowSeconds
                    ));
                }
            }

            if (count($timestamps) >= $maxAttempts) {
                return false;
            }

            $timestamps[] = $now;
            $encoded = json_encode($timestamps);
            if ($encoded !== false) {
                ftruncate($fp, 0);
                rewind($fp);
                fwrite($fp, $encoded);
                fflush($fp);
            }
            return true;
        } finally {
            if ($locked) {
                flock($fp, LOCK_UN);
            }
            fclose($fp);
        }
    }
}
