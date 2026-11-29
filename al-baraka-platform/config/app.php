<?php
declare(strict_types=1);

/**
 * Application Configuration — Al-Baraka Humanitarian Platform
 * Pure PHP 8+ OOP configuration designed for Windows XAMPP & Apache.
 */

$basePath = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
if ($basePath === '/' || $basePath === '.') {
    $basePath = '';
}

return [
    'app_name_ar' => 'مدينة البركة لرعاية الأيتام',
    'app_name_en' => 'Al-Baraka Orphan Care City',
    'base_path' => $basePath, // Automatically resolves e.g. /al-baraka-platform/public
    'timezone' => 'Asia/Gaza',
    'default_lang' => 'ar',
    'demo_mode' => true,

    // Bootstrap passcode for claiming initial Super Admin when users table is empty.
    // Reads from Apache SetEnv / OS env var if configured; falls back to interactive claim form.
    'bootstrap_passcode' => getenv('ADMIN_BOOTSTRAP_PASSCODE') ?: '',

    // Session & Security Settings
    'session' => [
        'name' => 'ALBARAKA_SESSID',
        'lifetime_seconds' => 43200, // 12 hours
        'inactivity_timeout' => 3600, // 1 hour idle timeout
        'same_site' => 'Lax',
    ],

    // Private Storage Paths (outside public/ so receipts are never exposed directly)
    'paths' => [
        'root' => dirname(__DIR__),
        'views' => dirname(__DIR__) . '/resources/views',
        'receipts' => dirname(__DIR__) . '/storage/receipts',
        'documents' => dirname(__DIR__) . '/storage/documents',
        'logs' => dirname(__DIR__) . '/storage/logs',
        'cache' => dirname(__DIR__) . '/storage/cache',
    ],

    // Upload Constraints
    'uploads' => [
        'max_bytes' => 8 * 1024 * 1024, // 8 MB
        'allowed_extensions' => ['jpg', 'jpeg', 'png', 'pdf'],
        'allowed_mimes' => ['image/jpeg', 'image/png', 'application/pdf'],
    ],

    // Optional Smart Assistant AI Configuration (falls back to grounded local PHP mode if unset)
    'assistant' => [
        'api_key' => getenv('GEMINI_API_KEY') ?: '',
        'model' => getenv('GEMINI_MODEL') ?: 'gemini-2.5-flash',
        'timeout_seconds' => 8,
        'rate_limit_max' => 30,
        'rate_limit_window' => 300,
    ],

    // Optional Future AWS Production Settings (NOT required in Demo Mode)
    'aws_optional' => [
        'region' => getenv('AWS_REGION') ?: '',
        's3_bucket' => getenv('AWS_S3_BUCKET') ?: '',
        'lambda_function' => getenv('AWS_LAMBDA_FUNCTION') ?: '',
        'api_gateway_url' => getenv('AWS_API_GATEWAY_URL') ?: '',
        'ses_sender' => getenv('AWS_SES_SENDER') ?: '',
    ],
];
