<?php
declare(strict_types=1);

/**
 * MySQL 8+ PDO Database Configuration
 * Single editable file for XAMPP MySQL/MariaDB setups (supports custom ports e.g. 3306 or 3307).
 */

return [
    'driver' => 'mysql',
    'host' => getenv('DB_HOST') ?: '127.0.0.1',
    'port' => (int) (getenv('DB_PORT') ?: 3306),
    'database' => getenv('DB_NAME') ?: 'albaraka_humanitarian',
    'username' => getenv('DB_USER') ?: 'root',
    'password' => getenv('DB_PASS') !== false ? (string) getenv('DB_PASS') : '',
    'charset' => 'utf8mb4',
    'collation' => 'utf8mb4_unicode_ci',
];
