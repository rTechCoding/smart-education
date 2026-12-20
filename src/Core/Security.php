<?php
declare(strict_types=1);

namespace SmartEdu\Core;

class Security
{
    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $sessDir = STORAGE_PATH . '/sessions';
        if (!is_dir($sessDir)) {
            @mkdir($sessDir, 0775, true);
        }
        if (is_dir($sessDir)) {
            ini_set('session.save_path', $sessDir);
            session_save_path($sessDir);
        }

        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
        session_name('SMARTEDU_SID');
        session_set_cookie_params([
            'lifetime' => SESSION_LIFETIME,
            'path' => '/',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        @session_start();
    }

    public static function csrfToken(): string
    {
        self::startSession();
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return (string) $_SESSION['csrf_token'];
    }

    public static function verifyCsrf(): bool
    {
        self::startSession();
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? '');
        $expected = (string) ($_SESSION['csrf_token'] ?? '');
        return $expected !== '' && is_string($sent) && hash_equals($expected, $sent);
    }

    public static function requireCsrf(): void
    {
        if (!self::verifyCsrf()) {
            Response::error('Invalid or missing CSRF token. Please refresh the page.', 419);
        }
    }

    public static function hashPassword(string $password): string
    {
        return password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]);
    }

    public static function verifyPassword(string $password, string $hash): bool
    {
        return password_verify($password, $hash);
    }

    public static function encrypt(string $plain): string
    {
        if ($plain === '') {
            return '';
        }
        $key = hash('sha256', APP_KEY, true);
        $iv = random_bytes(16);
        $cipher = openssl_encrypt($plain, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv);
        if ($cipher === false) {
            return '';
        }
        return base64_encode($iv . $cipher);
    }

    public static function decrypt(string $encoded): string
    {
        if ($encoded === '') {
            return '';
        }
        $raw = base64_decode($encoded, true);
        if ($raw === false || strlen($raw) < 17) {
            return '';
        }
        $key = hash('sha256', APP_KEY, true);
        $iv = substr($raw, 0, 16);
        $cipher = substr($raw, 16);
        $plain = openssl_decrypt($cipher, 'AES-256-CBC', $key, OPENSSL_RAW_DATA, $iv);
        return $plain === false ? '' : $plain;
    }

    public static function maskSecret(string $secret): string
    {
        $len = strlen($secret);
        if ($len === 0) {
            return '';
        }
        if ($len <= 8) {
            return str_repeat('•', $len);
        }
        return substr($secret, 0, 4) . str_repeat('•', max(4, $len - 8)) . substr($secret, -4);
    }

    public static function clientIp(): string
    {
        return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 64);
    }

    public static function checkRateLimit(string $scope = 'api'): void
    {
        $pdo = Database::pdo();
        $now = time();
        $bucket = $scope . ':' . hash('sha256', self::clientIp());

        $stmt = $pdo->prepare('SELECT hits, window_start FROM rate_limits WHERE bucket_key = ?');
        $stmt->execute([$bucket]);
        $row = $stmt->fetch();

        if (!$row || ($now - (int) $row['window_start']) >= RATE_LIMIT_WINDOW) {
            $sql = Database::driver() === 'mysql'
                ? 'REPLACE INTO rate_limits (bucket_key, hits, window_start) VALUES (?, 1, ?)'
                : 'INSERT OR REPLACE INTO rate_limits (bucket_key, hits, window_start) VALUES (?, 1, ?)';
            $pdo->prepare($sql)->execute([$bucket, $now]);
            return;
        }

        $hits = (int) $row['hits'] + 1;
        if ($hits > RATE_LIMIT_MAX) {
            Response::error('Too many requests. Please slow down and try again shortly.', 429);
        }
        $pdo->prepare('UPDATE rate_limits SET hits = ? WHERE bucket_key = ?')->execute([$hits, $bucket]);
    }

    public static function sanitizeFilename(string $ext): string
    {
        $cleanExt = preg_replace('/[^a-z0-9]/i', '', strtolower($ext));
        return date('Ymd_His') . '_' . bin2hex(random_bytes(8)) . ($cleanExt ? ".{$cleanExt}" : '');
    }

    public static function audit(?int $userId, string $action, string $entityType = '', ?int $entityId = null, string $details = ''): void
    {
        try {
            $pdo = Database::pdo();
            $pdo->prepare(
                'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)'
            )->execute([$userId, $action, $entityType, $entityId, substr($details, 0, 1000), self::clientIp()]);
        } catch (\Throwable) {
            // Do not break user request if audit insert fails
        }
    }
}
