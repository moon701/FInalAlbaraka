<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Clean HTTP Router supporting Apache XAMPP subdirectory base paths and path parameters.
 */
final class Router
{
    /** @var array<int, array{method: string, pattern: string, regex: string, params: string[], handler: array|callable, middlewares: array}> */
    private array $routes = [];

    public function get(string $pattern, array|callable $handler, array $middlewares = []): void
    {
        $this->add('GET', $pattern, $handler, $middlewares);
    }

    public function post(string $pattern, array|callable $handler, array $middlewares = []): void
    {
        $this->add('POST', $pattern, $handler, $middlewares);
    }

    public function put(string $pattern, array|callable $handler, array $middlewares = []): void
    {
        $this->add('PUT', $pattern, $handler, $middlewares);
    }

    public function patch(string $pattern, array|callable $handler, array $middlewares = []): void
    {
        $this->add('PATCH', $pattern, $handler, $middlewares);
    }

    public function delete(string $pattern, array|callable $handler, array $middlewares = []): void
    {
        $this->add('DELETE', $pattern, $handler, $middlewares);
    }

    private function add(string $method, string $pattern, array|callable $handler, array $middlewares): void
    {
        $normalized = '/' . trim($pattern, '/');
        if ($normalized !== '/') {
            $normalized = rtrim($normalized, '/');
        }

        $params = [];
        $regex = preg_replace_callback('/\{([a-zA-Z0-9_]+)\}/', static function (array $m) use (&$params): string {
            $params[] = $m[1];
            return '([^/]+)';
        }, $normalized);

        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => $normalized,
            'regex' => '#^' . $regex . '$#',
            'params' => $params,
            'handler' => $handler,
            'middlewares' => $middlewares,
        ];
    }

    public function dispatch(string $requestUri, string $requestMethod, string $basePath): void
    {
        $path = parse_url($requestUri, PHP_URL_PATH) ?: '/';
        $normalizedBase = rtrim(str_replace('\\', '/', $basePath), '/');
        $parentBase = str_ends_with($normalizedBase, '/public')
            ? rtrim(substr($normalizedBase, 0, -strlen('/public')), '/')
            : $normalizedBase;

        if ($normalizedBase !== '' && str_starts_with($path, $normalizedBase)) {
            $path = substr($path, strlen($normalizedBase)) ?: '/';
        } elseif ($parentBase !== '' && str_starts_with($path, $parentBase)) {
            $path = substr($path, strlen($parentBase)) ?: '/';
        }
        $path = '/' . trim($path, '/');
        if ($path !== '/') {
            $path = rtrim($path, '/');
        }

        $method = strtoupper($requestMethod);
        // Support HTML form _method spoofing (PUT/PATCH/DELETE)
        if ($method === 'POST' && isset($_POST['_method'])) {
            $spoof = strtoupper(trim((string) $_POST['_method']));
            if (in_array($spoof, ['PUT', 'PATCH', 'DELETE'], true)) {
                $method = $spoof;
            }
        }

        foreach ($this->routes as $route) {
            if ($route['method'] !== $method) {
                continue;
            }
            if (preg_match($route['regex'], $path, $matches)) {
                array_shift($matches);
                $params = [];
                foreach ($route['params'] as $i => $name) {
                    $params[$name] = urldecode($matches[$i] ?? '');
                }

                foreach ($route['middlewares'] as $mw) {
                    if (is_callable($mw)) {
                        $mw();
                    }
                }

                $handler = $route['handler'];
                if (is_array($handler)) {
                    [$class, $action] = $handler;
                    $instance = new $class();
                    $instance->{$action}($params);
                    return;
                }
                $handler($params);
                return;
            }
        }

        http_response_code(404);
        if (str_starts_with($path, '/api/')) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['error' => 'Endpoint not found'], JSON_UNESCAPED_UNICODE);
            return;
        }
        $viewFile = dirname(__DIR__, 2) . '/resources/views/errors/404.php';
        if (is_file($viewFile)) {
            $lang = ($_SESSION['lang'] ?? 'ar') === 'en' ? 'en' : 'ar';
            require $viewFile;
            return;
        }
        echo '404 Not Found';
    }
}
