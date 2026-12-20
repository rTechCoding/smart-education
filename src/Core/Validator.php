<?php
declare(strict_types=1);

namespace SmartEdu\Core;

class Validator
{
    public static function str(array $data, string $key, int $max = 500, bool $required = false): string
    {
        $val = trim((string) ($data[$key] ?? ''));
        if ($required && $val === '') {
            Response::error("Field '{$key}' is required.", 422);
        }
        if (mb_strlen($val) > $max) {
            return mb_substr($val, 0, $max);
        }
        return $val;
    }

    public static function email(string $email): string
    {
        $email = strtolower(trim($email));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Please enter a valid email address.', 422);
        }
        return $email;
    }

    public static function slug(string $text): string
    {
        $slug = strtolower(trim($text));
        $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? '';
        return trim($slug, '-') ?: 'item-' . bin2hex(random_bytes(3));
    }

    public static function int(mixed $value, int $default = 0, int $min = 0, int $max = 10000000): int
    {
        if (!is_numeric($value)) {
            return $default;
        }
        $n = (int) $value;
        return max($min, min($max, $n));
    }

    public static function enum(string $value, array $allowed, string $default): string
    {
        return in_array($value, $allowed, true) ? $value : $default;
    }

    public static function getSetting(string $key, string $default = '', bool $decrypt = false): string
    {
        try {
            $stmt = Database::pdo()->prepare('SELECT setting_value, is_secret FROM site_settings WHERE setting_key = ?');
            $stmt->execute([$key]);
            $row = $stmt->fetch();
            if (!$row || $row['setting_value'] === null || $row['setting_value'] === '') {
                return $default;
            }
            $val = (string) $row['setting_value'];
            if ($decrypt || (int) $row['is_secret'] === 1) {
                $dec = Security::decrypt($val);
                return $dec !== '' ? $dec : $default;
            }
            return $val;
        } catch (\Throwable) {
            return $default;
        }
    }
}
