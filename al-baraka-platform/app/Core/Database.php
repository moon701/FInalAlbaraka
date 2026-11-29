<?php
declare(strict_types=1);

namespace App\Core;

use PDO;
use PDOException;
use RuntimeException;

/**
 * PDO MySQL 8+ Database Wrapper using strict prepared statements and UTF-8MB4.
 */
final class Database
{
    private static ?PDO $pdo = null;

    public static function connect(array $config): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $config['host'] ?? '127.0.0.1',
            (int) ($config['port'] ?? 3306),
            $config['database'] ?? 'albaraka_humanitarian',
            $config['charset'] ?? 'utf8mb4'
        );

        try {
            self::$pdo = new PDO(
                $dsn,
                (string) ($config['username'] ?? 'root'),
                (string) ($config['password'] ?? ''),
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false,
                ]
            );
            self::applyTimezone(self::$pdo, (string) ($config['timezone'] ?? ($GLOBALS['appConfig']['timezone'] ?? 'Asia/Gaza')));
            return self::$pdo;
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed. Please verify MySQL 8+ and config/database.php.', 500, $e);
        }
    }

    private static function applyTimezone(PDO $pdo, string $timezone): void
    {
        $tzName = $timezone !== '' ? $timezone : 'Asia/Gaza';
        try {
            $pdo->exec('SET time_zone = ' . $pdo->quote($tzName));
            return;
        } catch (\Throwable) {
            // Windows XAMPP / MariaDB often lack populated mysql.time_zone_name tables;
            // fall back safely to the exact numeric UTC offset for Asia/Gaza.
        }

        try {
            $dt = new \DateTimeImmutable('now', new \DateTimeZone($tzName));
            $offset = $dt->format('P');
            $pdo->exec('SET time_zone = ' . $pdo->quote($offset));
        } catch (\Throwable) {
            // Preserve connection if server disallows SET time_zone
        }
    }

    public static function pdo(): PDO
    {
        if (!(self::$pdo instanceof PDO)) {
            throw new RuntimeException('Database connection has not been initialized.');
        }
        return self::$pdo;
    }

    public static function getConnection(): PDO
    {
        return self::pdo();
    }

    public static function isConnected(): bool
    {
        return self::$pdo instanceof PDO;
    }
}
