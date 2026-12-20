<?php
declare(strict_types=1);

require_once __DIR__ . '/env.php';

define('APP_ROOT', dirname(__DIR__));
loadEnv(APP_ROOT . '/.env');

define('APP_NAME', (string) envValue('APP_NAME', 'SmartEdu'));
define('APP_ENV', (string) envValue('APP_ENV', 'local'));
define('APP_DEBUG', filter_var(envValue('APP_DEBUG', 'false'), FILTER_VALIDATE_BOOLEAN));
ini_set('display_errors', APP_DEBUG ? '1' : '0');
error_reporting(E_ALL);
define('APP_URL', rtrim((string) envValue('APP_URL', 'http://127.0.0.1:8090'), '/'));
define('APP_KEY', (string) envValue('APP_KEY', 'smartedu-default-dev-key-change-me'));

define('DB_DRIVER', strtolower((string) envValue('DB_DRIVER', 'sqlite')));
define('DB_HOST', (string) envValue('DB_HOST', '127.0.0.1'));
define('DB_PORT', (string) envValue('DB_PORT', '3306'));
define('DB_NAME', (string) envValue('DB_NAME', 'smartedu_db'));
define('DB_USER', (string) envValue('DB_USER', 'root'));
define('DB_PASS', (string) envValue('DB_PASS', ''));
define('DB_SQLITE_PATH', APP_ROOT . '/' . ltrim((string) envValue('DB_SQLITE_PATH', 'storage/database/smartedu.sqlite'), '/'));

define('AI_PROVIDER', strtolower((string) envValue('AI_PROVIDER', 'local')));
define('OPENAI_API_KEY', (string) envValue('OPENAI_API_KEY', ''));
define('OPENAI_MODEL', (string) envValue('OPENAI_MODEL', 'gpt-4o-mini'));
define('GEMINI_API_KEY', (string) envValue('GEMINI_API_KEY', ''));
define('GEMINI_MODEL', (string) envValue('GEMINI_MODEL', 'gemini-2.0-flash'));
define('TRANSLATE_API_URL', (string) envValue('TRANSLATE_API_URL', ''));
define('TRANSLATE_API_KEY', (string) envValue('TRANSLATE_API_KEY', ''));

define('SESSION_LIFETIME', max(1800, (int) envValue('SESSION_LIFETIME', 604800)));
define('RATE_LIMIT_MAX', max(30, (int) envValue('RATE_LIMIT_MAX', 240)));
define('RATE_LIMIT_WINDOW', max(10, (int) envValue('RATE_LIMIT_WINDOW', 60)));
define('MAX_UPLOAD_PDF_MB', max(1, (int) envValue('MAX_UPLOAD_PDF_MB', 20)));
define('MAX_UPLOAD_VIDEO_MB', max(1, (int) envValue('MAX_UPLOAD_VIDEO_MB', 100)));

define('STORAGE_PATH', APP_ROOT . '/storage');
define('CACHE_PATH', STORAGE_PATH . '/cache');
define('LOG_PATH', STORAGE_PATH . '/logs');
define('UPLOAD_PATH', APP_ROOT . '/public/uploads');
define('UPLOAD_PDF_PATH', UPLOAD_PATH . '/pdfs');
define('UPLOAD_VIDEO_PATH', UPLOAD_PATH . '/videos');

// Simple PSR-4-like autoloader for SmartEdu\*
spl_autoload_register(static function (string $class): void {
    $prefix = 'SmartEdu\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = str_replace('\\', '/', substr($class, strlen($prefix)));
    $file = APP_ROOT . '/src/' . $relative . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

// Supported 11 languages
const SUPPORTED_LANGUAGES = [
    'en' => ['name' => 'English', 'native' => 'English', 'dir' => 'ltr'],
    'hi' => ['name' => 'Hindi', 'native' => 'हिन्दी', 'dir' => 'ltr'],
    'ur' => ['name' => 'Urdu', 'native' => 'اردو', 'dir' => 'rtl'],
    'bn' => ['name' => 'Bengali', 'native' => 'বাংলা', 'dir' => 'ltr'],
    'mr' => ['name' => 'Marathi', 'native' => 'मराठी', 'dir' => 'ltr'],
    'ta' => ['name' => 'Tamil', 'native' => 'தமிழ்', 'dir' => 'ltr'],
    'te' => ['name' => 'Telugu', 'native' => 'తెలుగు', 'dir' => 'ltr'],
    'gu' => ['name' => 'Gujarati', 'native' => 'ગુજરાતી', 'dir' => 'ltr'],
    'pa' => ['name' => 'Punjabi', 'native' => 'ਪੰਜਾਬੀ', 'dir' => 'ltr'],
    'kn' => ['name' => 'Kannada', 'native' => 'ಕನ್ನಡ', 'dir' => 'ltr'],
    'ml' => ['name' => 'Malayalam', 'native' => 'മലയാളം', 'dir' => 'ltr'],
];
