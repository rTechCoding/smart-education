<?php
declare(strict_types=1);

/**
 * Built-in PHP server router: php -S 127.0.0.1:8090 -t public public/router.php 
 */
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$publicFile = __DIR__ . $uri;

// Serve existing static assets (CSS, JS, images, uploads) directly
if ($uri !== '/' && is_file($publicFile)) {
    // Block executing PHP files inside uploads
    if (str_starts_with($uri, '/uploads/') && str_ends_with(strtolower($uri), '.php')) {
        http_response_code(403);
        exit('Forbidden');
    }
    return false;
}

// Separate Admin Panel routing
if ($uri === '/admin' || $uri === '/admin/' || str_starts_with($uri, '/admin/')) {
    require __DIR__ . '/admin/index.php';
    return true;
}

// Main SPA & API router
require __DIR__ . '/index.php';
return true;
