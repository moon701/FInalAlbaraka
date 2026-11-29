<?php
declare(strict_types=1);

/**
 * Al-Baraka Humanitarian Platform — Front Controller (Pure PHP 8+ OOP MVC)
 * Target Runtime: Apache + PHP 8+ + MySQL 8+ (Windows XAMPP)
 */

use App\Core\Autoloader;
use App\Core\Database;
use App\Core\Logger;
use App\Core\Router;
use App\Core\SecurityHeaders;

ini_set('display_errors', '0');

$rootDir = dirname(__DIR__);

require_once $rootDir . '/app/Core/Autoloader.php';
Autoloader::register($rootDir . '/app');

$appConfig = require $rootDir . '/config/app.php';
$GLOBALS['appConfig'] = $appConfig;

date_default_timezone_set((string) ($appConfig['timezone'] ?? 'Asia/Gaza'));

SecurityHeaders::apply($appConfig);
require_once $rootDir . '/app/Core/helpers.php';

$requestUri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
$requestMethod = (string) ($_SERVER['REQUEST_METHOD'] ?? 'GET');
$acceptHeader = (string) ($_SERVER['HTTP_ACCEPT'] ?? '');
$isApiRequest = str_contains($requestUri, '/api/') || str_contains($acceptHeader, 'application/json');
$isAssistantApi = str_contains($requestUri, '/api/public/assistant');

try {
    $dbConfig = require $rootDir . '/config/database.php';

    try {
        Database::connect($dbConfig);
    } catch (\Throwable $dbError) {
        Logger::error('db_bootstrap', $dbError->getMessage());
        if (!$isAssistantApi) {
            if ($isApiRequest) {
                http_response_code(503);
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode([
                    'ok' => false,
                    'error' => 'تعذر الاتصال بقاعدة البيانات حاليًا. يرجى التأكد من تشغيل خدمة MySQL.',
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }
            throw $dbError;
        }
    }

    $router = new Router();
    $registerRoutes = require $rootDir . '/routes/web.php';
    $registerRoutes($router);

    $router->dispatch(
        $requestUri,
        $requestMethod,
        (string) ($appConfig['base_path'] ?? '')
    );
} catch (\Throwable $e) {
    Logger::error('front_controller', $e->getMessage() . ' in ' . basename($e->getFile()) . ':' . $e->getLine());

    if ($isApiRequest) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'ok' => false,
            'error' => 'حدث خطأ داخلي في الخادم، يرجى المحاولة مرة أخرى.',
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(500);
    echo '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Al-Baraka Platform Error</title></head>';
    echo '<body style="font-family:sans-serif;padding:2rem;background:#f5f7fa;color:#1a2332;max-width:640px;margin:2rem auto;">';
    echo '<h2 style="color:#1a4f7a;">تنبيه النظام — Al-Baraka Platform</h2>';
    echo '<p>تعذر إتمام الطلب أو الاتصال بقاعدة البيانات MySQL. يرجى التأكد من تشغيل خدمة MySQL واستيراد ملفات <code>database/schema.sql</code> و <code>database/seeders.sql</code> ومراجعة <code>config/database.php</code>.</p>';
    echo '</body></html>';
}
