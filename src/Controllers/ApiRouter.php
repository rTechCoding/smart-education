<?php
declare(strict_types=1);

namespace SmartEdu\Controllers;

use SmartEdu\Core\Database;
use SmartEdu\Core\Response;
use SmartEdu\Core\Security;
use SmartEdu\Core\Validator;
use SmartEdu\Services\AdminService;
use SmartEdu\Services\AiTranslatorService;
use SmartEdu\Services\AuthService;
use SmartEdu\Services\CatalogService;
use SmartEdu\Services\ExamService;

class ApiRouter
{
    public static function dispatch(string $method, string $path): never
    {
        Security::startSession();
        Security::checkRateLimit('api');

        $method = strtoupper($method);
        $user = AuthService::currentUser();

        // Normalize /api/...
        $route = preg_replace('#^/api#', '', $path) ?: '/';
        $route = rtrim($route, '/') ?: '/';

        try {
            // CSRF protection for mutating requests
            if (in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
                Security::requireCsrf();
            }

            // Bootstrap / Health
            if ($method === 'GET' && $route === '/bootstrap') {
                Response::json([
                    'user' => $user,
                    'csrf_token' => Security::csrfToken(),
                    'languages' => SUPPORTED_LANGUAGES,
                    'site_name' => Validator::getSetting('site_name', 'SmartEdu'),
                    'site_tagline' => Validator::getSetting('site_tagline', 'All-in-One Education & Exam Preparation Platform'),
                ]);
            }

            // Auth & Email OTP Verification
            if ($method === 'POST' && $route === '/auth/send-otp') {
                Response::json(AuthService::sendRegisterOtp(Response::requestJson()), 200, 'Verification OTP sent.');
            }
            if ($method === 'POST' && $route === '/auth/resend-otp') {
                $body = Response::requestJson();
                Response::json(AuthService::resendRegisterOtp((string) ($body['email'] ?? '')), 200, 'A fresh OTP has been sent.');
            }
            if ($method === 'POST' && $route === '/auth/verify-otp') {
                $body = Response::requestJson();
                $newUser = AuthService::verifyRegisterOtp((string) ($body['email'] ?? ''), (string) ($body['otp'] ?? ''));
                Response::json(['user' => $newUser, 'csrf_token' => Security::csrfToken()], 201, 'Email verified! Account created.');
            }
            if ($method === 'POST' && $route === '/auth/forgot-otp') {
                $body = Response::requestJson();
                Response::json(AuthService::sendResetOtp((string) ($body['email'] ?? '')), 200, 'Reset OTP sent.');
            }
            if ($method === 'POST' && $route === '/auth/reset-password') {
                $body = Response::requestJson();
                AuthService::resetPasswordWithOtp((string) ($body['email'] ?? ''), (string) ($body['otp'] ?? ''), (string) ($body['new_password'] ?? ''));
                Response::json(['reset' => true], 200, 'Password reset successfully! Please sign in.');
            }
            if ($method === 'POST' && $route === '/auth/register') {
                $newUser = AuthService::register(Response::requestJson());
                Response::json(['user' => $newUser, 'csrf_token' => Security::csrfToken()], 201, 'Account created successfully.');
            }
            if ($method === 'POST' && $route === '/auth/login') {
                $logged = AuthService::login(Response::requestJson());
                Response::json(['user' => $logged, 'csrf_token' => Security::csrfToken()], 200, 'Signed in successfully.');
            }
            if ($method === 'POST' && $route === '/auth/logout') {
                $freshCsrf = AuthService::logout();
                Response::json(['logged_out' => true, 'csrf_token' => $freshCsrf], 200, 'Signed out.');
            }
            if ($method === 'GET' && $route === '/auth/me') {
                Response::json(['user' => $user]);
            }
            if ($method === 'PUT' && $route === '/auth/profile') {
                $me = AuthService::requireAuth();
                $updated = AuthService::updateProfile($me, Response::requestJson());
                Response::json(['user' => $updated], 200, 'Profile updated.');
            }

            // Public Catalog & Dashboard
            if ($method === 'GET' && $route === '/dashboard') {
                Response::json(CatalogService::dashboard($user));
            }
            if ($method === 'GET' && $route === '/categories') {
                Response::json(CatalogService::categories());
            }
            if ($method === 'GET' && preg_match('#^/categories/([a-z0-9\-]+)$#', $route, $m)) {
                $cat = CatalogService::categoryDetail($m[1]);
                if (!$cat) {
                    Response::error('Category not found.', 404);
                }
                Response::json($cat);
            }
            if ($method === 'GET' && preg_match('#^/programs/([a-z0-9\-]+)$#', $route, $m)) {
                $prog = CatalogService::programDetail($m[1], $user);
                if (!$prog) {
                    Response::error('Course/Program not found.', 404);
                }
                Response::json($prog);
            }
            if ($method === 'GET' && preg_match('#^/subjects/(\d+)$#', $route, $m)) {
                $subj = CatalogService::subjectDetail((int) $m[1]);
                if (!$subj) {
                    Response::error('Subject not found.', 404);
                }
                Response::json($subj);
            }
            if ($method === 'GET' && preg_match('#^/chapters/(\d+)$#', $route, $m)) {
                $ch = CatalogService::chapterDetail((int) $m[1], $user);
                if (!$ch) {
                    Response::error('Chapter not found.', 404);
                }
                Response::json($ch);
            }
            if ($method === 'GET' && $route === '/search') {
                Response::json(CatalogService::search((string) ($_GET['q'] ?? '')));
            }
            if ($method === 'GET' && $route === '/papers') {
                Response::json(CatalogService::papers($_GET));
            }
            if ($method === 'POST' && preg_match('#^/papers/(\d+)/download$#', $route, $m)) {
                $pid = (int) $m[1];
                Database::pdo()->prepare('UPDATE previous_papers SET download_count = download_count + 1 WHERE id = ?')->execute([$pid]);
                Response::json(['counted' => true]);
            }

            // Practice Questions
            if ($method === 'GET' && $route === '/questions') {
                Response::json(ExamService::listQuestions($_GET, $user));
            }
            if ($method === 'POST' && $route === '/questions/answer') {
                $body = Response::requestJson();
                $qid = Validator::int($body['question_id'] ?? 0, 0, 1);
                $opt = Validator::str($body, 'selected_option', 5, true);
                Response::json(ExamService::recordAnswer($user, $qid, $opt));
            }
            if ($method === 'POST' && $route === '/questions/report') {
                ExamService::reportQuestion($user, Response::requestJson());
                Response::json(['reported' => true], 201, 'Thank you! Our team will review this question.');
            }

            // Mock Tests & Exam Engine
            if ($method === 'GET' && $route === '/mock-tests') {
                Response::json(ExamService::listMockTests($_GET));
            }
            if ($method === 'POST' && preg_match('#^/mock-tests/(\d+)/start$#', $route, $m)) {
                Response::json(ExamService::startMockTest((int) $m[1], $user), 201);
            }
            if ($method === 'POST' && preg_match('#^/attempts/(\d+)/save$#', $route, $m)) {
                $body = Response::requestJson();
                ExamService::saveAttemptProgress((int) $m[1], is_array($body['answers'] ?? null) ? $body['answers'] : []);
                Response::json(['saved' => true]);
            }
            if ($method === 'POST' && preg_match('#^/attempts/(\d+)/submit$#', $route, $m)) {
                $body = Response::requestJson();
                $answers = is_array($body['answers'] ?? null) ? $body['answers'] : [];
                $timeTaken = Validator::int($body['time_taken_seconds'] ?? 60, 60, 1);
                Response::json(ExamService::submitMockTest((int) $m[1], $answers, $timeTaken, $user));
            }

            // Student Dashboard & Progress
            if ($method === 'GET' && $route === '/student/overview') {
                $me = AuthService::requireAuth();
                Response::json(ExamService::studentOverview((int) $me['id']));
            }
            if ($method === 'POST' && $route === '/student/bookmarks/toggle') {
                $me = AuthService::requireAuth();
                $body = Response::requestJson();
                $type = Validator::enum((string) ($body['item_type'] ?? 'question'), ['question', 'chapter', 'note', 'paper', 'lesson'], 'question');
                $itemId = Validator::int($body['item_id'] ?? 0, 0, 1);
                $saved = ExamService::toggleBookmark((int) $me['id'], $type, $itemId);
                Response::json(['bookmarked' => $saved]);
            }
            if ($method === 'POST' && $route === '/student/lessons/complete') {
                $me = AuthService::requireAuth();
                $body = Response::requestJson();
                $lessonId = Validator::int($body['lesson_id'] ?? 0, 0, 1);
                $done = ExamService::toggleLessonComplete((int) $me['id'], $lessonId);
                Response::json(['completed' => $done]);
            }

            // Multilingual Translator & Smart AI Assistant
            if ($method === 'POST' && $route === '/translate/question') {
                $body = Response::requestJson();
                $qid = Validator::int($body['question_id'] ?? 0, 0, 1);
                $lang = Validator::str($body, 'lang', 10, true);
                Response::json(AiTranslatorService::translateQuestion($qid, $lang));
            }
            if ($method === 'POST' && $route === '/translate/batch') {
                $body = Response::requestJson();
                $texts = is_array($body['texts'] ?? null) ? $body['texts'] : [];
                $lang = Validator::str($body, 'lang', 10, true);
                Response::json(AiTranslatorService::translateBatch($texts, $lang));
            }
            if ($method === 'POST' && $route === '/translate/text') {
                $body = Response::requestJson();
                $type = Validator::enum((string) ($body['entity_type'] ?? 'chapter'), ['question', 'chapter', 'lesson', 'term', 'ui'], 'chapter');
                $eid = Validator::int($body['entity_id'] ?? 0, 0);
                $lang = Validator::str($body, 'lang', 10, true);
                $fields = is_array($body['fields'] ?? null) ? $body['fields'] : [];
                Response::json(AiTranslatorService::translateEntity($type, $eid, $lang, $fields));
            }
            if ($method === 'POST' && $route === '/ai/ask') {
                $body = Response::requestJson();
                $prompt = Validator::str($body, 'prompt', 2000, true);
                $lang = Validator::str($body, 'lang', 10) ?: 'en';
                $mode = Validator::str($body, 'mode', 30) ?: 'general';
                $sessKey = session_id() ?: 'anon';
                Response::json(AiTranslatorService::askAssistant($user, $prompt, $sessKey, $lang, $mode));
            }
            if ($method === 'GET' && $route === '/ai/history') {
                $sessKey = session_id() ?: 'anon';
                $stmt = Database::pdo()->prepare('SELECT role, message, source_label, created_at FROM ai_conversations WHERE session_key = ? ORDER BY id ASC LIMIT 50');
                $stmt->execute([$sessKey]);
                Response::json($stmt->fetchAll());
            }

            // ============ ADMIN & TEACHER API ============
            if (str_starts_with($route, '/admin')) {
                $staff = AuthService::requireRole(['admin', 'teacher']);
                $isAdmin = ($staff['role'] === 'admin');
                $pdo = Database::pdo();

                if ($method === 'GET' && $route === '/admin/overview') {
                    Response::json(AdminService::overview());
                }
                if ($method === 'GET' && $route === '/admin/catalog') {
                    Response::json([
                        'categories' => $pdo->query('SELECT * FROM categories ORDER BY sort_order ASC')->fetchAll(),
                        'programs' => $pdo->query('SELECT p.*, c.name AS category_name FROM programs p JOIN categories c ON c.id = p.category_id ORDER BY p.id DESC')->fetchAll(),
                        'subjects' => $pdo->query('SELECT s.*, p.title AS program_title FROM subjects s JOIN programs p ON p.id = s.program_id ORDER BY s.id DESC')->fetchAll(),
                        'chapters' => $pdo->query('SELECT ch.*, s.name AS subject_name, p.title AS program_title FROM chapters ch JOIN subjects s ON s.id = ch.subject_id JOIN programs p ON p.id = s.program_id ORDER BY ch.id DESC LIMIT 200')->fetchAll(),
                    ]);
                }
                if ($method === 'POST' && $route === '/admin/programs') {
                    Response::json(AdminService::saveProgram($staff, Response::requestJson()), 201, 'Program saved.');
                }
                if ($method === 'POST' && $route === '/admin/subjects') {
                    Response::json(AdminService::saveSubject($staff, Response::requestJson()), 201, 'Subject saved.');
                }
                if ($method === 'POST' && $route === '/admin/chapters') {
                    Response::json(AdminService::saveChapter($staff, Response::requestJson()), 201, 'Chapter saved.');
                }
                if ($method === 'GET' && $route === '/admin/questions') {
                    $rows = $pdo->query(
                        'SELECT q.*, s.name AS subject_name, p.short_name AS program_name FROM questions q LEFT JOIN subjects s ON s.id = q.subject_id LEFT JOIN programs p ON p.id = q.program_id ORDER BY q.id DESC LIMIT 250'
                    )->fetchAll();
                    Response::json($rows);
                }
                if ($method === 'POST' && $route === '/admin/questions') {
                    Response::json(AdminService::saveQuestion($staff, Response::requestJson()), 201, 'Question saved.');
                }
                if ($method === 'POST' && $route === '/admin/questions/bulk-import') {
                    $body = Response::requestJson();
                    $items = is_array($body['questions'] ?? null) ? $body['questions'] : [];
                    Response::json(AdminService::bulkImportQuestions($staff, $items), 201, 'Bulk import processed.');
                }
                if ($method === 'GET' && $route === '/admin/papers') {
                    Response::json($pdo->query('SELECT pp.*, p.short_name AS program_name FROM previous_papers pp LEFT JOIN programs p ON p.id = pp.program_id ORDER BY pp.year DESC, pp.id DESC')->fetchAll());
                }
                if ($method === 'POST' && $route === '/admin/papers') {
                    Response::json(AdminService::savePaper($staff, Response::requestJson()), 201, 'Paper saved.');
                }
                if ($method === 'GET' && $route === '/admin/mock-tests') {
                    Response::json($pdo->query('SELECT m.*, p.short_name AS program_name, (SELECT COUNT(*) FROM mock_test_questions mq WHERE mq.mock_test_id = m.id) AS question_count FROM mock_tests m LEFT JOIN programs p ON p.id = m.program_id ORDER BY m.id DESC')->fetchAll());
                }
                if ($method === 'POST' && $route === '/admin/mock-tests') {
                    Response::json(AdminService::saveMockTest($staff, Response::requestJson()), 201, 'Mock test saved.');
                }
                if ($method === 'GET' && $route === '/admin/translations') {
                    Response::json($pdo->query('SELECT * FROM translations ORDER BY updated_at DESC LIMIT 200')->fetchAll());
                }
                if ($method === 'POST' && $route === '/admin/translations') {
                    Response::json(AdminService::saveTranslation($staff, Response::requestJson()), 201, 'Translation saved.');
                }
                if ($method === 'POST' && $route === '/admin/upload/pdf') {
                    Response::json(AdminService::handleUpload($staff, 'pdf'), 201, 'PDF uploaded.');
                }
                if ($method === 'POST' && $route === '/admin/upload/video') {
                    Response::json(AdminService::handleUpload($staff, 'video'), 201, 'Video uploaded.');
                }
                if ($method === 'GET' && $route === '/admin/reports') {
                    Response::json($pdo->query('SELECT r.*, q.question_text, u.username FROM reported_questions r JOIN questions q ON q.id = r.question_id LEFT JOIN users u ON u.id = r.user_id ORDER BY r.id DESC')->fetchAll());
                }
                if ($method === 'POST' && preg_match('#^/admin/reports/(\d+)$#', $route, $m)) {
                    $body = Response::requestJson();
                    $status = Validator::enum((string) ($body['status'] ?? 'resolved'), ['open', 'reviewed', 'resolved', 'dismissed'], 'resolved');
                    $note = Validator::str($body, 'admin_note', 500);
                    $pdo->prepare('UPDATE reported_questions SET status = ?, admin_note = ? WHERE id = ?')->execute([$status, $note, (int) $m[1]]);
                    Response::json(['updated' => true]);
                }
                if ($method === 'POST' && preg_match('#^/admin/questions/(\d+)/review$#', $route, $m)) {
                    $body = Response::requestJson();
                    $st = Validator::enum((string) ($body['ai_review_status'] ?? 'approved'), ['approved', 'pending', 'rejected'], 'approved');
                    $pdo->prepare('UPDATE questions SET ai_review_status = ? WHERE id = ?')->execute([$st, (int) $m[1]]);
                    Response::json(['updated' => true]);
                }
                if ($method === 'DELETE' && preg_match('#^/admin/entity/([a-z_]+)/(\d+)$#', $route, $m)) {
                    if (!$isAdmin && in_array($m[1], ['announcements'], true)) {
                        Response::error('Admin role required.', 403);
                    }
                    AdminService::deleteEntity($staff, $m[1], (int) $m[2]);
                    Response::json(['deleted' => true]);
                }

                // Admin-Only Endpoints
                if ($method === 'GET' && $route === '/admin/users') {
                    AuthService::requireRole(['admin']);
                    Response::json($pdo->query('SELECT id, full_name, username, email, role, status, target_exam, streak_days, created_at FROM users ORDER BY id DESC')->fetchAll());
                }
                if ($method === 'POST' && preg_match('#^/admin/users/(\d+)$#', $route, $m)) {
                    AuthService::requireRole(['admin']);
                    $uid = (int) $m[1];
                    $body = Response::requestJson();
                    $role = Validator::enum((string) ($body['role'] ?? 'student'), ['student', 'teacher', 'admin'], 'student');
                    $status = Validator::enum((string) ($body['status'] ?? 'active'), ['active', 'suspended', 'banned'], 'active');
                    if ($uid === (int) $staff['id'] && ($role !== 'admin' || $status !== 'active')) {
                        Response::error('You cannot demote or suspend your own admin account.', 422);
                    }
                    $pdo->prepare('UPDATE users SET role = ?, status = ? WHERE id = ?')->execute([$role, $status, $uid]);
                    Security::audit((int) $staff['id'], 'update_user', 'user', $uid, "role={$role}, status={$status}");
                    Response::json(['updated' => true]);
                }
                if ($method === 'GET' && $route === '/admin/announcements') {
                    Response::json($pdo->query('SELECT * FROM announcements ORDER BY id DESC')->fetchAll());
                }
                if ($method === 'POST' && $route === '/admin/announcements') {
                    AuthService::requireRole(['admin']);
                    $b = Response::requestJson();
                    $title = Validator::str($b, 'title', 200, true);
                    $bodyText = Validator::str($b, 'body', 2000, true);
                    $badge = Validator::str($b, 'badge_type', 30) ?: 'info';
                    $examDate = Validator::str($b, 'exam_date', 20) ?: null;
                    $pinned = !empty($b['is_pinned']) ? 1 : 0;
                    $pdo->prepare('INSERT INTO announcements (title, body, badge_type, exam_date, is_pinned, is_active, created_by) VALUES (?, ?, ?, ?, ?, 1, ?)')
                        ->execute([$title, $bodyText, $badge, $examDate, $pinned, (int) $staff['id']]);
                    Response::json(['created' => true], 201, 'Announcement published.');
                }
                if ($method === 'GET' && $route === '/admin/subscriptions') {
                    AuthService::requireRole(['admin']);
                    Response::json($pdo->query('SELECT sub.*, u.full_name, u.email FROM subscriptions sub JOIN users u ON u.id = sub.user_id ORDER BY sub.id DESC')->fetchAll());
                }
                if ($method === 'POST' && $route === '/admin/subscriptions') {
                    AuthService::requireRole(['admin']);
                    $b = Response::requestJson();
                    $uid = Validator::int($b['user_id'] ?? 0, 0, 1);
                    $plan = Validator::str($b, 'plan_name', 100, true);
                    $amt = max(0, (float) ($b['amount_inr'] ?? 0));
                    $st = Validator::enum((string) ($b['payment_status'] ?? 'active'), ['active', 'pending', 'expired', 'cancelled'], 'active');
                    $ref = Validator::str($b, 'payment_ref', 120) ?: 'MANUAL-' . strtoupper(bin2hex(random_bytes(3)));
                    $pdo->prepare('INSERT INTO subscriptions (user_id, plan_name, amount_inr, payment_status, payment_ref, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
                        ->execute([$uid, $plan, $amt, $st, $ref, date('Y-m-d H:i:s', strtotime('+1 year'))]);
                    Response::json(['created' => true], 201, 'Subscription recorded.');
                }
                if ($method === 'GET' && $route === '/admin/settings') {
                    AuthService::requireRole(['admin']);
                    Response::json(AdminService::getSettingsMasked());
                }
                if ($method === 'POST' && $route === '/admin/settings') {
                    AuthService::requireRole(['admin']);
                    AdminService::saveSettings($staff, Response::requestJson());
                    Response::json(['saved' => true], 200, 'Settings saved securely.');
                }
                if ($method === 'GET' && $route === '/admin/audit-logs') {
                    AuthService::requireRole(['admin']);
                    Response::json($pdo->query('SELECT a.*, u.username FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 100')->fetchAll());
                }
            }

            Response::error("API endpoint not found: {$method} {$route}", 404);
        } catch (\Throwable $e) {
            Response::error(APP_DEBUG ? $e->getMessage() : 'An internal server error occurred.', 500);
        }
    }
}
