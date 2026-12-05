<?php
// StudyScape app router for PHP's built-in server (LAN preview / small deployment).
// - Static files and api.php/upload.php are served normally.
// - /php/ is blocked (same intent as the production nginx rule).
// - /StudyScape/ SPA routes fall back to index.html.
$docroot = rtrim($_SERVER['DOCUMENT_ROOT'] ?? __DIR__, '/\\');
$uri = urldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

if ($uri === '/') {
    header('Location: /StudyScape/');
    exit;
}

if (str_starts_with($uri, '/php/') || str_starts_with($uri, '/vendor/')) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Not Found';
    exit;
}

$file = $docroot . str_replace('/', DIRECTORY_SEPARATOR, $uri);
if (is_file($file)) {
    return false;
}

if ($uri === '/StudyScape' || str_starts_with($uri, '/StudyScape/')) {
    $index = $docroot . DIRECTORY_SEPARATOR . 'StudyScape' . DIRECTORY_SEPARATOR . 'index.html';
    if (is_file($index)) {
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        readfile($index);
        exit;
    }
}

http_response_code(404);
header('Content-Type: text/plain; charset=utf-8');
echo 'Not Found';
