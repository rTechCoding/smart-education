<?php
declare(strict_types=1);

namespace SmartEdu\Services;

use SmartEdu\Core\Database;
use SmartEdu\Core\Response;
use SmartEdu\Core\Security;
use SmartEdu\Core\Validator;

class AuthService
{
    public static function currentUser(): ?array
    {
        Security::startSession();
        $userId = (int) ($_SESSION['user_id'] ?? 0);
        if ($userId <= 0) {
            return null;
        }
        $stmt = Database::pdo()->prepare(
            'SELECT id, full_name, username, email, role, status, target_category, target_exam, preferred_lang, daily_goal_minutes, streak_days, last_active_date, bio, created_at FROM users WHERE id = ?'
        );
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        if (!$user || $user['status'] !== 'active') {
            unset($_SESSION['user_id']);
            return null;
        }
        return $user;
    }

    public static function requireAuth(): array
    {
        $user = self::currentUser();
        if (!$user) {
            Response::error('Authentication required. Please sign in.', 401);
        }
        return $user;
    }

    public static function requireRole(array $roles): array
    {
        $user = self::requireAuth();
        if (!in_array($user['role'], $roles, true)) {
            Response::error('You do not have permission to perform this action.', 403);
        }
        return $user;
    }

    public static function sendRegisterOtp(array $data): array
    {
        $pdo = Database::pdo();
        $fullName = Validator::str($data, 'full_name', 140, true);
        $username = preg_replace('/[^a-zA-Z0-9_]/', '', Validator::str($data, 'username', 60, true)) ?? '';
        $email = Validator::email((string) ($data['email'] ?? ''));
        $password = (string) ($data['password'] ?? '');
        $targetCat = Validator::str($data, 'target_category', 100) ?: 'school-primary-secondary';
        $targetExam = Validator::str($data, 'target_exam', 120) ?: 'Class 10th Board';
        $preferredLang = Validator::enum((string) ($data['preferred_lang'] ?? 'en'), array_keys(SUPPORTED_LANGUAGES), 'en');

        if (strlen($username) < 3) {
            Response::error('Username must be at least 3 characters (letters, numbers, underscore).', 422);
        }
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters long.', 422);
        }

        $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?');
        $check->execute([$email, strtolower($username)]);
        if ($check->fetch()) {
            Response::error('An account with that email or username already exists.', 409);
        }

        // Enforce 25-second resend cooldown
        $cool = $pdo->prepare("SELECT created_at, expires_at FROM email_otps WHERE LOWER(email) = ? AND purpose = 'register' AND consumed = 0 ORDER BY id DESC LIMIT 1");
        $cool->execute([$email]);
        $prev = $cool->fetch();
        if ($prev && ((int) $prev['expires_at'] - 600 + 25) > time()) {
            Response::error('Please wait a few seconds before requesting another OTP.', 429);
        }

        $payload = [
            'full_name' => $fullName,
            'username' => $username,
            'email' => $email,
            'password_hash' => Security::hashPassword($password),
            'target_category' => $targetCat,
            'target_exam' => $targetExam,
            'preferred_lang' => $preferredLang,
        ];

        return self::issueOtp($email, 'register', $payload);
    }

    public static function resendRegisterOtp(string $emailRaw): array
    {
        $pdo = Database::pdo();
        $email = Validator::email($emailRaw);
        $stmt = $pdo->prepare("SELECT payload_json, expires_at FROM email_otps WHERE LOWER(email) = ? AND purpose = 'register' AND consumed = 0 ORDER BY id DESC LIMIT 1");
        $stmt->execute([$email]);
        $prev = $stmt->fetch();
        if (!$prev) {
            Response::error('No pending verification found for this email. Please submit the sign-up form again.', 404);
        }
        if (((int) $prev['expires_at'] - 600 + 25) > time()) {
            Response::error('Please wait 25 seconds before resending OTP.', 429);
        }
        $payload = json_decode((string) $prev['payload_json'], true) ?: [];
        return self::issueOtp($email, 'register', $payload);
    }

    public static function verifyRegisterOtp(string $emailRaw, string $otp): array
    {
        $pdo = Database::pdo();
        $email = Validator::email($emailRaw);
        $cleanOtp = preg_replace('/\D/', '', $otp) ?? '';
        if (strlen($cleanOtp) !== 6) {
            Response::error('Please enter the 6-digit verification code.', 422);
        }

        $stmt = $pdo->prepare("SELECT * FROM email_otps WHERE LOWER(email) = ? AND purpose = 'register' AND consumed = 0 ORDER BY id DESC LIMIT 1");
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Verification code not found or already used. Please request a new OTP.', 404);
        }
        if ((int) $row['expires_at'] < time()) {
            Response::error('This OTP has expired. Please click Resend OTP.', 410);
        }
        if ((int) $row['attempts'] >= 5) {
            Response::error('Too many incorrect attempts. Please request a new OTP.', 429);
        }

        if (!Security::verifyPassword($cleanOtp, (string) $row['otp_hash'])) {
            $pdo->prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?')->execute([(int) $row['id']]);
            $left = max(0, 4 - (int) $row['attempts']);
            Response::error("Incorrect OTP code. {$left} attempt(s) remaining.", 422);
        }

        $pdo->prepare('UPDATE email_otps SET consumed = 1 WHERE id = ?')->execute([(int) $row['id']]);
        $p = json_decode((string) $row['payload_json'], true) ?: [];

        $check = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?');
        $check->execute([$email, strtolower((string) ($p['username'] ?? ''))]);
        if ($check->fetch()) {
            Response::error('This account was already verified. Please sign in.', 409);
        }

        $today = date('Y-m-d');
        $pdo->prepare(
            'INSERT INTO users (full_name, username, email, password_hash, role, status, target_category, target_exam, preferred_lang, daily_goal_minutes, streak_days, last_active_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)'
        )->execute([
            $p['full_name'] ?? 'SmartEdu Student',
            $p['username'] ?? ('user_' . random_int(1000, 9999)),
            $email,
            $p['password_hash'] ?? '',
            'student',
            'active',
            $p['target_category'] ?? 'school-primary-secondary',
            $p['target_exam'] ?? 'Class 10th Board',
            $p['preferred_lang'] ?? 'en',
            60,
            $today,
        ]);
        $userId = (int) $pdo->lastInsertId();

        $pdo->prepare(
            Database::insertIgnoreClause() . ' INTO user_badges (user_id, badge_code, badge_name, badge_desc, badge_icon) VALUES (?, ?, ?, ?, ?)'
        )->execute([$userId, 'welcome_scholar', 'Verified Scholar', 'Verified your email via OTP and joined SmartEdu!', 'sparkles']);

        Security::startSession();
        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;
        Security::audit($userId, 'register_otp_verified', 'user', $userId, "Verified {$email} via OTP");

        return self::currentUser() ?? [];
    }

    public static function sendResetOtp(string $emailRaw): array
    {
        $pdo = Database::pdo();
        $email = Validator::email($emailRaw);
        $stmt = $pdo->prepare('SELECT id, full_name FROM users WHERE LOWER(email) = ? LIMIT 1');
        $stmt->execute([$email]);
        $u = $stmt->fetch();
        if (!$u) {
            Response::error('No account found with that email address.', 404);
        }
        return self::issueOtp($email, 'reset', ['user_id' => (int) $u['id'], 'full_name' => $u['full_name']]);
    }

    public static function resetPasswordWithOtp(string $emailRaw, string $otp, string $newPassword): void
    {
        $pdo = Database::pdo();
        $email = Validator::email($emailRaw);
        $cleanOtp = preg_replace('/\D/', '', $otp) ?? '';
        if (strlen($cleanOtp) !== 6) {
            Response::error('Please enter the 6-digit OTP code.', 422);
        }
        if (strlen($newPassword) < 8) {
            Response::error('New password must be at least 8 characters long.', 422);
        }

        $stmt = $pdo->prepare("SELECT * FROM email_otps WHERE LOWER(email) = ? AND purpose = 'reset' AND consumed = 0 ORDER BY id DESC LIMIT 1");
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if (!$row || (int) $row['expires_at'] < time()) {
            Response::error('Invalid or expired OTP code.', 410);
        }
        if ((int) $row['attempts'] >= 5) {
            Response::error('Too many incorrect attempts. Request a new OTP.', 429);
        }
        if (!Security::verifyPassword($cleanOtp, (string) $row['otp_hash'])) {
            $pdo->prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?')->execute([(int) $row['id']]);
            Response::error('Incorrect OTP code.', 422);
        }

        $pdo->prepare('UPDATE email_otps SET consumed = 1 WHERE id = ?')->execute([(int) $row['id']]);
        $pdo->prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE LOWER(email) = ?')
            ->execute([Security::hashPassword($newPassword), date('Y-m-d H:i:s'), $email]);
        Security::audit(null, 'password_reset_otp', 'user', null, "Reset password for {$email}");
    }

    private static function issueOtp(string $email, string $purpose, array $payload): array
    {
        $pdo = Database::pdo();
        $pdo->prepare('UPDATE email_otps SET consumed = 1 WHERE LOWER(email) = ? AND purpose = ? AND consumed = 0')
            ->execute([$email, $purpose]);

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expiresAt = time() + 600;
        $pdo->prepare('INSERT INTO email_otps (email, otp_hash, purpose, payload_json, attempts, expires_at, consumed) VALUES (?, ?, ?, ?, 0, ?, 0)')
            ->execute([$email, Security::hashPassword($otp), $purpose, json_encode($payload, JSON_UNESCAPED_UNICODE), $expiresAt]);

        $subject = $purpose === 'register' ? 'SmartEdu Email Verification OTP' : 'SmartEdu Password Reset OTP';
        $message = "Your SmartEdu verification code is: {$otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.";
        $headers = "From: no-reply@smartedu.app\r\nContent-Type: text/plain; charset=UTF-8\r\n";

        $mailSent = false;
        if (APP_ENV !== 'local' || ini_get('SMTP')) {
            $mailSent = @mail($email, $subject, $message, $headers);
        }

        $resp = [
            'sent' => true,
            'email' => $email,
            'purpose' => $purpose,
            'expires_in' => 600,
            'mail_dispatched' => $mailSent,
        ];
        // Transparent local-dev preview when no SMTP mail server is configured
        if (APP_ENV === 'local' && !$mailSent) {
            $resp['dev_otp_preview'] = $otp;
        }
        return $resp;
    }

    public static function register(array $data): array
    {
        $pdo = Database::pdo();
        $fullName = Validator::str($data, 'full_name', 140, true);
        $username = preg_replace('/[^a-zA-Z0-9_]/', '', Validator::str($data, 'username', 60, true)) ?? '';
        $email = Validator::email((string) ($data['email'] ?? ''));
        $password = (string) ($data['password'] ?? '');
        $targetCat = Validator::str($data, 'target_category', 100) ?: 'school-primary-secondary';
        $targetExam = Validator::str($data, 'target_exam', 120) ?: 'Class 10th Board';
        $preferredLang = Validator::enum((string) ($data['preferred_lang'] ?? 'en'), array_keys(SUPPORTED_LANGUAGES), 'en');

        if (strlen($username) < 3) {
            Response::error('Username must be at least 3 characters (letters, numbers, underscore).', 422);
        }
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters long.', 422);
        }

        $check = $pdo->prepare('SELECT id FROM users WHERE email = ? OR username = ?');
        $check->execute([$email, $username]);
        if ($check->fetch()) {
            Response::error('An account with that email or username already exists.', 409);
        }

        $hash = Security::hashPassword($password);
        $today = date('Y-m-d');
        $stmt = $pdo->prepare(
            'INSERT INTO users (full_name, username, email, password_hash, role, status, target_category, target_exam, preferred_lang, daily_goal_minutes, streak_days, last_active_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)'
        );
        $stmt->execute([$fullName, $username, $email, $hash, 'student', 'active', $targetCat, $targetExam, $preferredLang, 60, $today]);
        $userId = (int) $pdo->lastInsertId();

        // Welcome badge
        $pdo->prepare(
            Database::insertIgnoreClause() . ' INTO user_badges (user_id, badge_code, badge_name, badge_desc, badge_icon) VALUES (?, ?, ?, ?, ?)'
        )->execute([$userId, 'welcome_scholar', 'Welcome Scholar', 'Joined SmartEdu and started your learning journey.', 'sparkles']);

        Security::startSession();
        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;
        Security::audit($userId, 'register', 'user', $userId, "Registered {$email}");

        return self::currentUser() ?? [];
    }

    public static function login(array $data): array
    {
        $identifier = strtolower(trim((string) ($data['identifier'] ?? $data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        if ($identifier === '' || $password === '') {
            Response::error('Email/username and password are required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1');
        $stmt->execute([$identifier, $identifier]);
        $user = $stmt->fetch();

        if (!$user || !Security::verifyPassword($password, (string) $user['password_hash'])) {
            Response::error('Invalid credentials. Please check your email and password.', 401);
        }
        if ($user['status'] !== 'active') {
            Response::error('Your account is currently ' . $user['status'] . '. Contact the administrator.', 403);
        }

        // Update streak
        $today = date('Y-m-d');
        $yesterday = date('Y-m-d', strtotime('-1 day'));
        $streak = (int) $user['streak_days'];
        if ($user['last_active_date'] === $yesterday) {
            $streak++;
        } elseif ($user['last_active_date'] !== $today) {
            $streak = 1;
        }
        $pdo->prepare('UPDATE users SET streak_days = ?, last_active_date = ? WHERE id = ?')
            ->execute([$streak, $today, (int) $user['id']]);

        Security::startSession();
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $user['id'];
        Security::audit((int) $user['id'], 'login', 'user', (int) $user['id'], "Signed in as {$user['role']}");

        return self::currentUser() ?? [];
    }

    public static function logout(): string
    {
        Security::startSession();
        $uid = isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : null;
        if ($uid) {
            Security::audit($uid, 'logout', 'user', $uid);
        }
        unset($_SESSION['user_id']);
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        return (string) $_SESSION['csrf_token'];
    }

    public static function updateProfile(array $user, array $data): array
    {
        $pdo = Database::pdo();
        $fullName = Validator::str($data, 'full_name', 140) ?: $user['full_name'];
        $targetCat = Validator::str($data, 'target_category', 100) ?: $user['target_category'];
        $targetExam = Validator::str($data, 'target_exam', 120) ?: $user['target_exam'];
        $preferredLang = Validator::enum((string) ($data['preferred_lang'] ?? $user['preferred_lang']), array_keys(SUPPORTED_LANGUAGES), 'en');
        $goal = Validator::int($data['daily_goal_minutes'] ?? $user['daily_goal_minutes'], 60, 10, 720);
        $bio = Validator::str($data, 'bio', 600);

        $pdo->prepare(
            'UPDATE users SET full_name = ?, target_category = ?, target_exam = ?, preferred_lang = ?, daily_goal_minutes = ?, bio = ?, updated_at = ? WHERE id = ?'
        )->execute([$fullName, $targetCat, $targetExam, $preferredLang, $goal, $bio, date('Y-m-d H:i:s'), (int) $user['id']]);

        if (!empty($data['new_password'])) {
            $cur = (string) ($data['current_password'] ?? '');
            $new = (string) $data['new_password'];
            if (strlen($new) < 8) {
                Response::error('New password must be at least 8 characters.', 422);
            }
            $row = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
            $row->execute([(int) $user['id']]);
            $hash = (string) $row->fetchColumn();
            if (!Security::verifyPassword($cur, $hash)) {
                Response::error('Current password is incorrect.', 422);
            }
            $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                ->execute([Security::hashPassword($new), (int) $user['id']]);
        }

        return self::currentUser() ?? [];
    }
}
