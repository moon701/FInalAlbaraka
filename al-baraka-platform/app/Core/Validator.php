<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Server-side input validation helpers.
 */
final class Validator
{
    public static function cleanString(?string $value, int $maxLength = 500): string
    {
        $trimmed = trim((string) $value);
        if (mb_strlen($trimmed, 'UTF-8') > $maxLength) {
            return mb_substr($trimmed, 0, $maxLength, 'UTF-8');
        }
        return $trimmed;
    }

    public static function validEmail(string $email): bool
    {
        return filter_var(trim($email), FILTER_VALIDATE_EMAIL) !== false;
    }

    public static function validDate(string $date): bool
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            return false;
        }
        [$y, $m, $d] = array_map('intval', explode('-', $date));
        return checkdate($m, $d, $y);
    }

    public static function positiveFloat(mixed $val): ?float
    {
        if (!is_numeric($val)) {
            return null;
        }
        $num = (float) $val;
        return ($num > 0 && is_finite($num)) ? round($num, 2) : null;
    }

    public static function inEnum(string $value, array $allowed, string $default): string
    {
        return in_array($value, $allowed, true) ? $value : $default;
    }
}
